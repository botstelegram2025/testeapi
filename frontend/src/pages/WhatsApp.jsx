import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import Sidebar from '../components/Sidebar';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { MessageSquare, Plus, QrCode, Trash2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function WhatsApp() {
  const [instances, setInstances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [instanceName, setInstanceName] = useState('');

  useEffect(() => {
    fetchInstances();
  }, []);

  const fetchInstances = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/whatsapp/instances`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setInstances(response.data);
    } catch (error) {
      toast.error('Erro ao carregar instâncias');
    } finally {
      setLoading(false);
    }
  };

  const createInstance = async (e) => {
    e.preventDefault();
    if (!instanceName) {
      toast.error('Digite um nome para a instância');
      return;
    }

    toast.loading('Criando instância e gerando QR Code...', { id: 'creating' });

    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API}/whatsapp/instances?instance_name=${instanceName}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Instância criada! QR Code sendo gerado...', { id: 'creating' });
      setInstanceName('');
      
      // Wait a bit for QR code generation
      setTimeout(() => {
        fetchInstances();
      }, 3000);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erro ao criar instância', { id: 'creating' });
    }
  };

  const regenerateQR = async (instanceId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API}/whatsapp/instances/${instanceId}/regenerate-qr`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('QR Code gerado!');
      fetchInstances();
    } catch (error) {
      toast.error('Erro ao gerar QR Code');
    }
  };

  const simulateConnection = async (instanceId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API}/whatsapp/instances/${instanceId}/connect`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('WhatsApp conectado com sucesso!');
      fetchInstances();
    } catch (error) {
      toast.error('Erro ao conectar');
    }
  };

  const disconnectInstance = async (instanceId) => {
    if (!window.confirm('Deseja desconectar esta instância?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API}/whatsapp/instances/${instanceId}/disconnect`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Instância desconectada');
      fetchInstances();
    } catch (error) {
      toast.error('Erro ao desconectar');
    }
  };

  const cleanupInstances = async () => {
    if (!window.confirm('Deseja remover todas as instâncias desconectadas?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(`${API}/whatsapp/instances/cleanup`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(response.data.message);
      fetchInstances();
    } catch (error) {
      toast.error('Erro ao limpar instâncias');
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      connected: 'inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600',
      disconnected: 'inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600',
      qrcode: 'inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-600'
    };
    return badges[status] || badges.disconnected;
  };

  return (
    <div className="flex min-h-screen bg-zinc-950" data-testid="whatsapp-page">
      <Sidebar />
      
      <main className="flex-1 md:pl-64 p-6 md:p-8 lg:p-12">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">WhatsApp API</h1>
          <p className="text-slate-400">Gerencie suas instâncias do WhatsApp</p>
        </div>

        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h2 className="text-xl font-bold text-white mb-2">Conectar WhatsApp</h2>
            <p className="text-sm text-slate-400">
              Digite um nome para sua instância e clique em criar para gerar o QR Code
            </p>
          </div>
          {instances.length > 0 && (
            <Button 
              onClick={cleanupInstances} 
              variant="outline"
              className="text-rose-600 border-rose-600 hover:bg-rose-600 hover:text-white"
              data-testid="cleanup-instances-btn"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Limpar Desconectadas
            </Button>
          )}
        </div>

        {/* Create Instance Form */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 sm:p-8 mb-8">
          <form onSubmit={createInstance} className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                id="instanceName"
                placeholder="Ex: Atendimento Principal"
                value={instanceName}
                onChange={(e) => setInstanceName(e.target.value)}
                className="h-12"
                data-testid="instance-name-input"
              />
            </div>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 h-12 px-6" data-testid="create-instance-btn">
              <Plus className="w-4 h-4 mr-2" />
              Gerar QR Code
            </Button>
          </form>
        </div>

        {/* Instances List */}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-slate-400">Carregando...</p>
          </div>
        ) : instances.length === 0 ? (
          <div className="text-center py-12 bg-zinc-900 border border-zinc-800 rounded-xl">
            <MessageSquare className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-400">Nenhuma instância criada. Crie sua primeira instância!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {instances.map((instance) => (
              <div key={instance.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-6" data-testid={`instance-${instance.id}`}>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-white mb-2">{instance.instance_name}</h3>
                    <span className={getStatusBadge(instance.status)}>{instance.status}</span>
                  </div>
                  <MessageSquare className="w-8 h-8 text-emerald-500" />
                </div>

                {instance.status === 'connected' && instance.connected_at && (
                  <div className="mt-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                    <p className="text-xs text-emerald-600 font-medium">
                      ✓ Conectado em {new Date(instance.connected_at).toLocaleString('pt-BR')}
                    </p>
                  </div>
                )}

                {instance.qr_code && instance.status === 'qrcode' && (
                  <div className="mt-4">
                    <div className="p-4 bg-white rounded-lg flex items-center justify-center">
                      <img 
                        src={`data:image/png;base64,${instance.qr_code}`} 
                        alt="QR Code WhatsApp" 
                        className="w-48 h-48"
                      />
                    </div>
                    <p className="text-xs text-slate-400 text-center mt-2">Escaneie com WhatsApp</p>
                    <Button 
                      className="w-full mt-2 bg-violet-600 hover:bg-violet-700" 
                      onClick={() => simulateConnection(instance.id)}
                      data-testid={`simulate-connect-${instance.id}`}
                    >
                      Simular Conexão
                    </Button>
                  </div>
                )}

                {instance.status === 'disconnected' && (
                  <Button 
                    className="w-full mt-4 bg-emerald-600 hover:bg-emerald-700" 
                    onClick={() => regenerateQR(instance.id)}
                    data-testid={`connect-instance-${instance.id}`}
                  >
                    <QrCode className="w-4 h-4 mr-2" />
                    Gerar QR Code
                  </Button>
                )}

                {instance.status === 'connected' && (
                  <Button 
                    className="w-full mt-4 bg-rose-600 hover:bg-rose-700" 
                    onClick={() => disconnectInstance(instance.id)}
                    data-testid={`disconnect-instance-${instance.id}`}
                  >
                    Desconectar
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
