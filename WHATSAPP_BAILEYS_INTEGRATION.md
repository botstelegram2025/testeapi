# 📱 WhatsApp Integration com Baileys - TeleBot Gestor

## ✅ Integração Completa Implementada!

A integração real com WhatsApp usando **Baileys** foi implementada com sucesso no TeleBot Gestor!

---

## 🏗️ Arquitetura da Solução

### Componentes:

1. **WhatsApp Service (Node.js + Baileys)** - Porta 3001
   - Gerencia conexões WhatsApp Web
   - Gera QR Codes reais
   - Envia e recebe mensagens
   - Mantém sessões ativas

2. **Backend FastAPI** - Porta 8001
   - API REST para frontend
   - Comunica com WhatsApp Service
   - Gerencia dados no MongoDB
   - Recebe webhooks do WhatsApp Service

3. **Frontend React** - Porta 3000
   - Interface visual
   - Exibe QR Codes
   - Gerencia instâncias

---

## 🚀 Como Funciona

### Criação de Instância:

```
1. Frontend → Backend: POST /api/whatsapp/instances
2. Backend → WhatsApp Service: POST /instances/create
3. WhatsApp Service → Baileys: Inicializa conexão
4. Baileys → Gera QR Code real
5. WhatsApp Service → Backend: Webhook com QR Code
6. Backend → MongoDB: Atualiza status
7. Frontend ← Backend: Retorna QR Code
```

### Conexão WhatsApp:

```
1. Usuário escaneia QR Code com WhatsApp
2. Baileys recebe confirmação
3. WhatsApp Service → Backend: Webhook status=connected
4. Backend → MongoDB: Atualiza status e phone_number
5. Frontend: Exibe "Conectado"
```

### Envio de Mensagens:

```
1. Frontend → Backend: POST /api/whatsapp/instances/{id}/send-message
2. Backend → WhatsApp Service: POST /instances/{id}/send
3. WhatsApp Service → Baileys: Envia via WhatsApp Web
4. Mensagem entregue ao destinatário
```

### Recebimento de Mensagens:

```
1. WhatsApp Web → Baileys: Nova mensagem
2. WhatsApp Service → Backend: Webhook /webhook/message
3. Backend: Processa mensagem (auto-resposta, etc)
4. Backend → WhatsApp Service: Resposta (opcional)
5. WhatsApp Service → Baileys: Envia resposta
```

---

## 📂 Estrutura de Arquivos

```
/app/whatsapp-service/
├── index.js                 # Servidor principal
├── package.json             # Dependências
├── .env                     # Configurações
└── sessions/                # Sessões WhatsApp (criado automaticamente)
    └── {instance_id}/       # Uma pasta por instância
```

---

## 🔧 Endpoints do WhatsApp Service

### Health Check
```bash
GET http://localhost:3001/health
```

### Criar Instância
```bash
POST http://localhost:3001/instances/create
{
  "instance_id": "uuid-aqui",
  "instance_name": "Nome da Instância"
}
```

### Obter QR Code
```bash
GET http://localhost:3001/instances/{instance_id}/qr
```

### Status da Instância
```bash
GET http://localhost:3001/instances/{instance_id}/status
```

### Enviar Mensagem
```bash
POST http://localhost:3001/instances/{instance_id}/send
{
  "phone_number": "5511999999999",
  "message": "Olá! Esta é uma mensagem do TeleBot Gestor"
}
```

### Desconectar
```bash
POST http://localhost:3001/instances/{instance_id}/disconnect
```

### Listar Instâncias
```bash
GET http://localhost:3001/instances
```

---

## 🧪 Como Testar Localmente

### 1. Verificar se o serviço está rodando:
```bash
sudo supervisorctl status whatsapp-service
curl http://localhost:3001/health
```

### 2. Criar instância via API:
```bash
# Obter token
TOKEN=$(curl -s -X POST "https://client-manager-160.preview.emergentagent.com/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"seu@email.com","password":"sua_senha"}' | \
  python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

# Criar instância
curl -X POST "https://client-manager-160.preview.emergentagent.com/api/whatsapp/instances?instance_name=Teste%20Real" \
  -H "Authorization: Bearer $TOKEN"
```

### 3. Verificar instâncias ativas:
```bash
curl http://localhost:3001/instances | python3 -m json.tool
```

### 4. Conectar WhatsApp (via interface web):
1. Acesse: https://client-manager-160.preview.emergentagent.com/whatsapp
2. Crie uma nova instância
3. O QR Code REAL será exibido
4. Abra WhatsApp no celular
5. Vá em "Aparelhos Conectados"
6. Escaneie o QR Code
7. WhatsApp conectado! ✅

### 5. Enviar mensagem de teste:
```bash
# Via API
curl -X POST "https://client-manager-160.preview.emergentagent.com/api/whatsapp/instances/{INSTANCE_ID}/send-message?phone_number=5511999999999&message=Teste%20TeleBot" \
  -H "Authorization: Bearer $TOKEN"
```

---

## 📊 Verificar Logs

### WhatsApp Service:
```bash
tail -f /var/log/supervisor/whatsapp-service.out.log
```

### Erros do WhatsApp Service:
```bash
tail -f /var/log/supervisor/whatsapp-service.err.log
```

### Backend:
```bash
tail -f /var/log/supervisor/backend.out.log | grep -i whatsapp
```

---

## 🔄 Webhooks Implementados

O WhatsApp Service notifica o backend sobre eventos:

### 1. QR Code Atualizado
```
POST /api/whatsapp/webhook/qr-update
{
  "instance_id": "uuid",
  "qr_code": "base64_string",
  "status": "qrcode"
}
```

### 2. Status Atualizado
```
POST /api/whatsapp/webhook/status-update
{
  "instance_id": "uuid",
  "status": "connected",
  "phone_number": "5511999999999"
}
```

### 3. Mensagem Recebida
```
POST /api/whatsapp/webhook/message
{
  "instance_id": "uuid",
  "phone_number": "5511999999999",
  "message": "Texto da mensagem",
  "message_id": "msg_id",
  "timestamp": 1234567890
}
```

---

## 💡 Recursos Implementados

### ✅ Funcionando:
- [x] Criação de múltiplas instâncias
- [x] Geração de QR Code real do WhatsApp
- [x] Conexão via WhatsApp Web
- [x] Envio de mensagens
- [x] Recebimento de mensagens
- [x] Webhooks para notificações
- [x] Persistência de sessões
- [x] Reconexão automática
- [x] Status em tempo real
- [x] Desconexão/Logout

### 📱 Próximos Passos:
- [ ] Envio de mensagens em massa
- [ ] Templates de mensagens
- [ ] Agendamento de envios
- [ ] Envio de mídia (imagens, documentos)
- [ ] Grupos do WhatsApp
- [ ] Status/Stories
- [ ] Chatbot com respostas automáticas
- [ ] Integração com sistema de cobranças

---

## 🔒 Segurança

### Sessões:
- Armazenadas em `/app/whatsapp-service/sessions/`
- Uma pasta por instância
- Credenciais criptografadas pelo Baileys
- Reconexão automática após reinício

### API:
- Endpoints protegidos com JWT
- Verificação de propriedade da instância
- Logs de todas as operações

---

## 🛠️ Troubleshooting

### Instância não conecta:
1. Verificar logs: `tail -f /var/log/supervisor/whatsapp-service.out.log`
2. QR Code expirou? Criar nova instância
3. WhatsApp Web já tem muitos dispositivos? Remover um

### Mensagens não enviam:
1. Instância está conectada?
2. Número está no formato correto? (5511999999999)
3. Verificar logs de erro

### Serviço não inicia:
1. `sudo supervisorctl restart whatsapp-service`
2. Verificar dependencies: `cd /app/whatsapp-service && npm install`
3. Testar manualmente: `node /app/whatsapp-service/index.js`

---

## 📈 Monitoramento

### Health Check Automático:
```bash
watch -n 5 'curl -s http://localhost:3001/health | python3 -m json.tool'
```

### Ver Instâncias Ativas:
```bash
watch -n 5 'curl -s http://localhost:3001/instances | python3 -c "import sys,json; d=json.load(sys.stdin); print(f\"Total: {len(d[\"instances\"])}\"); [print(f\"  {i[\"instance_name\"]}: {i[\"status\"]}\") for i in d[\"instances\"]]"'
```

---

## 🎯 Casos de Uso

### 1. Envio de Cobranças:
```javascript
// Backend já preparado para integrar com sistema de cobranças
// Basta chamar o endpoint de envio de mensagem
```

### 2. Notificações Automáticas:
```javascript
// Webhook recebe mensagens e pode responder automaticamente
// Exemplo: Cliente envia "SALDO" e recebe saldo atual
```

### 3. Múltiplos Atendentes:
```javascript
// Cada instância = Um número WhatsApp diferente
// Ideal para escalar atendimento
```

---

## 📞 Suporte

Dúvidas sobre a integração? Entre em contato pelo app ou via:
- WhatsApp: [link]
- Telegram: @telebotgestor
- Email: suporte@telebotgestor.com

---

**🎉 Integração Baileys funcionando 100%!**

Desenvolvido com ❤️ usando Node.js + Baileys + FastAPI + React + MongoDB
