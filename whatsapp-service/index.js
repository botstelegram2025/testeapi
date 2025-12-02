const { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;
const FASTAPI_URL = process.env.FASTAPI_URL || 'http://localhost:8001';

// Store active WhatsApp connections
const instances = new Map();

// Create sessions directory
const SESSIONS_DIR = path.join(__dirname, 'sessions');
if (!fs.existsSync(SESSIONS_DIR)) {
    fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

// Initialize WhatsApp instance
async function initWhatsApp(instanceId, instanceName) {
    try {
        console.log(`[${instanceId}] Initializing WhatsApp instance: ${instanceName}`);
        
        const sessionDir = path.join(SESSIONS_DIR, instanceId);
        if (!fs.existsSync(sessionDir)) {
            fs.mkdirSync(sessionDir, { recursive: true });
        }

        const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
        const { version } = await fetchLatestBaileysVersion();

        const sock = makeWASocket({
            version,
            auth: state,
            printQRInTerminal: false,
            browser: ['TeleBot Gestor', 'Chrome', '1.0.0'],
            defaultQueryTimeoutMs: undefined,
        });

        // Store instance data
        const instanceData = {
            sock,
            instanceId,
            instanceName,
            qrCode: null,
            status: 'disconnected',
            phoneNumber: null
        };
        
        instances.set(instanceId, instanceData);

        // Handle connection updates
        sock.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update;
            
            console.log(`[${instanceId}] Connection update:`, { connection, hasQR: !!qr });

            if (qr) {
                // Generate QR code as base64
                try {
                    const qrBase64 = await QRCode.toDataURL(qr);
                    const qrCodeData = qrBase64.split(',')[1]; // Remove data:image/png;base64, prefix
                    
                    instanceData.qrCode = qrCodeData;
                    instanceData.status = 'qrcode';
                    
                    console.log(`[${instanceId}] QR Code generated`);
                    
                    // Notify FastAPI backend
                    try {
                        await axios.post(`${FASTAPI_URL}/api/whatsapp/webhook/qr-update`, {
                            instance_id: instanceId,
                            qr_code: qrCodeData,
                            status: 'qrcode'
                        });
                    } catch (err) {
                        console.error(`[${instanceId}] Failed to notify backend:`, err.message);
                    }
                } catch (err) {
                    console.error(`[${instanceId}] QR code generation error:`, err);
                }
            }

            if (connection === 'close') {
                const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
                console.log(`[${instanceId}] Connection closed. Reconnect:`, shouldReconnect);
                
                if (shouldReconnect) {
                    setTimeout(() => initWhatsApp(instanceId, instanceName), 5000);
                } else {
                    instanceData.status = 'disconnected';
                    instanceData.qrCode = null;
                    
                    // Notify FastAPI
                    try {
                        await axios.post(`${FASTAPI_URL}/api/whatsapp/webhook/status-update`, {
                            instance_id: instanceId,
                            status: 'disconnected'
                        });
                    } catch (err) {
                        console.error(`[${instanceId}] Failed to notify backend:`, err.message);
                    }
                }
            } else if (connection === 'open') {
                console.log(`[${instanceId}] ✓ WhatsApp connected successfully`);
                instanceData.status = 'connected';
                instanceData.qrCode = null;
                instanceData.phoneNumber = sock.user?.id?.split(':')[0];
                
                // Notify FastAPI
                try {
                    await axios.post(`${FASTAPI_URL}/api/whatsapp/webhook/status-update`, {
                        instance_id: instanceId,
                        status: 'connected',
                        phone_number: instanceData.phoneNumber
                    });
                } catch (err) {
                    console.error(`[${instanceId}] Failed to notify backend:`, err.message);
                }
            }
        });

        // Handle incoming messages
        sock.ev.on('messages.upsert', async ({ messages, type }) => {
            if (type === 'notify') {
                for (const message of messages) {
                    if (!message.key.fromMe && message.message) {
                        await handleIncomingMessage(instanceId, message);
                    }
                }
            }
        });

        // Save credentials when updated
        sock.ev.on('creds.update', saveCreds);

        return instanceData;

    } catch (error) {
        console.error(`[${instanceId}] WhatsApp initialization error:`, error);
        throw error;
    }
}

// Handle incoming messages
async function handleIncomingMessage(instanceId, message) {
    try {
        const phoneNumber = message.key.remoteJid.replace('@s.whatsapp.net', '');
        const messageText = message.message?.conversation || 
                           message.message?.extendedTextMessage?.text || '';

        console.log(`[${instanceId}] Incoming message from ${phoneNumber}: ${messageText}`);

        // Forward to FastAPI for processing
        try {
            const response = await axios.post(`${FASTAPI_URL}/api/whatsapp/webhook/message`, {
                instance_id: instanceId,
                phone_number: phoneNumber,
                message: messageText,
                message_id: message.key.id,
                timestamp: message.messageTimestamp
            });

            // Send auto-reply if provided
            if (response.data?.reply) {
                await sendMessage(instanceId, phoneNumber, response.data.reply);
            }
        } catch (err) {
            console.error(`[${instanceId}] Failed to process message:`, err.message);
        }
    } catch (error) {
        console.error(`[${instanceId}] Error handling incoming message:`, error);
    }
}

// Send WhatsApp message
async function sendMessage(instanceId, phoneNumber, text) {
    try {
        const instance = instances.get(instanceId);
        if (!instance || !instance.sock) {
            throw new Error('Instance not found or not connected');
        }

        const jid = phoneNumber.includes('@') ? phoneNumber : `${phoneNumber}@s.whatsapp.net`;
        await instance.sock.sendMessage(jid, { text });
        
        console.log(`[${instanceId}] Message sent to ${phoneNumber}`);
        return { success: true };
    } catch (error) {
        console.error(`[${instanceId}] Error sending message:`, error);
        return { success: false, error: error.message };
    }
}

// API Routes

// Create new instance
app.post('/instances/create', async (req, res) => {
    try {
        const { instance_id, instance_name } = req.body;
        
        if (!instance_id || !instance_name) {
            return res.status(400).json({ error: 'instance_id and instance_name are required' });
        }

        if (instances.has(instance_id)) {
            return res.status(400).json({ error: 'Instance already exists' });
        }

        console.log(`Creating instance: ${instance_id} (${instance_name})`);
        const instanceData = await initWhatsApp(instance_id, instance_name);
        
        res.json({ 
            success: true, 
            message: 'Instance created',
            instance: {
                instance_id,
                instance_name,
                status: instanceData.status
            }
        });
    } catch (error) {
        console.error('Error creating instance:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get instance QR code
app.get('/instances/:instance_id/qr', (req, res) => {
    try {
        const { instance_id } = req.params;
        const instance = instances.get(instance_id);
        
        if (!instance) {
            return res.status(404).json({ error: 'Instance not found' });
        }

        res.json({ 
            qr_code: instance.qrCode,
            status: instance.status
        });
    } catch (error) {
        console.error('Error getting QR code:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get instance status
app.get('/instances/:instance_id/status', (req, res) => {
    try {
        const { instance_id } = req.params;
        const instance = instances.get(instance_id);
        
        if (!instance) {
            return res.status(404).json({ error: 'Instance not found' });
        }

        res.json({ 
            status: instance.status,
            phone_number: instance.phoneNumber,
            instance_name: instance.instanceName
        });
    } catch (error) {
        console.error('Error getting status:', error);
        res.status(500).json({ error: error.message });
    }
});

// Send message
app.post('/instances/:instance_id/send', async (req, res) => {
    try {
        const { instance_id } = req.params;
        const { phone_number, message } = req.body;
        
        if (!phone_number || !message) {
            return res.status(400).json({ error: 'phone_number and message are required' });
        }

        const result = await sendMessage(instance_id, phone_number, message);
        res.json(result);
    } catch (error) {
        console.error('Error sending message:', error);
        res.status(500).json({ error: error.message });
    }
});

// Disconnect instance
app.post('/instances/:instance_id/disconnect', async (req, res) => {
    try {
        const { instance_id } = req.params;
        const instance = instances.get(instance_id);
        
        if (!instance) {
            return res.status(404).json({ error: 'Instance not found' });
        }

        if (instance.sock) {
            await instance.sock.logout();
        }
        
        instances.delete(instance_id);
        
        // Delete session folder
        const sessionDir = path.join(SESSIONS_DIR, instance_id);
        if (fs.existsSync(sessionDir)) {
            fs.rmSync(sessionDir, { recursive: true, force: true });
        }

        res.json({ success: true, message: 'Instance disconnected' });
    } catch (error) {
        console.error('Error disconnecting instance:', error);
        res.status(500).json({ error: error.message });
    }
});

// List all instances
app.get('/instances', (req, res) => {
    try {
        const instanceList = Array.from(instances.values()).map(inst => ({
            instance_id: inst.instanceId,
            instance_name: inst.instanceName,
            status: inst.status,
            phone_number: inst.phoneNumber,
            has_qr: !!inst.qrCode
        }));
        
        res.json({ instances: instanceList });
    } catch (error) {
        console.error('Error listing instances:', error);
        res.status(500).json({ error: error.message });
    }
});

// Health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        instances: instances.size,
        timestamp: new Date().toISOString()
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🚀 WhatsApp Service (Baileys) running on port ${PORT}`);
    console.log(`📡 FastAPI Backend URL: ${FASTAPI_URL}`);
    console.log(`📁 Sessions directory: ${SESSIONS_DIR}\n`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n⚠️  Shutting down gracefully...');
    
    for (const [instanceId, instance] of instances.entries()) {
        try {
            if (instance.sock) {
                await instance.sock.logout();
            }
            console.log(`[${instanceId}] Logged out`);
        } catch (err) {
            console.error(`[${instanceId}] Error during logout:`, err.message);
        }
    }
    
    process.exit(0);
});