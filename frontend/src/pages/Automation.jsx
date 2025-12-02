import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import Sidebar from '../components/Sidebar';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Settings, Clock, Zap, RefreshCw } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Automation() {
  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    auto_send_enabled: true,
    send_time: '09:00',
    auto_renewal_enabled: true
  });

  useEffect(() => {
    fetchSettings();
    fetchLogs();
  }, []);

  const fetchSettings = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/automation/settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSettings(response.data);
      setFormData({
        auto_send_enabled: response.data.auto_send_enabled,
        send_time: response.data.send_time,
        auto_renewal_enabled: response.data.auto_renewal_enabled
      });
    } catch (error) {
      toast.error('Erro ao carregar configurações');
    } finally {
      setLoading(false);
    }
  };

  const fetchLogs = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/automation/logs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLogs(response.data);
    } catch (error) {
      console.error('Erro ao carregar logs');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API}/automation/settings?auto_send_enabled=${formData.auto_send_enabled}&send_time=${formData.send_time}&auto_renewal_enabled=${formData.auto_renewal_enabled}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Configurações salvas!');
      fetchSettings();
    } catch (error) {
      toast.error('Erro ao salvar configurações');
    }
  };

  const triggerManualSend = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API}/messages/trigger-automatic`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Processo de envio executado!');
    } catch (error) {
      toast.error('Erro ao executar envio');
    }
  };

  const triggerManualRenewal = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API}/renewals/trigger-manual`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Processo de renovação executado!');
    } catch (error) {
      toast.error('Erro ao executar renovação');
    }
  };

  return (
    <div className="flex min-h-screen bg-zinc-950" data-testid="automation-page">
      <Sidebar />
      
      <main className="flex-1 md:pl-64 p-6 md:p-8 lg:p-12">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Automação</h1>
          <p className="text-slate-400">Configure envios automáticos e renovações</p>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-slate-400">Carregando...</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8">
              <h2 className="text-xl font-bold text-white mb-6 flex items-center">
                <Settings className="w-6 h-6 mr-3 text-violet-500" />
                Configurações de Automação
              </h2>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-zinc-800 rounded-lg">
                    <div>
                      <Label className="text-white text-base">Envio Automático de Mensagens</Label>
                      <p className="text-sm text-slate-400 mt-1">Enviar lembretes baseados em templates</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={formData.auto_send_enabled}
                      onChange={(e) => setFormData({...formData, auto_send_enabled: e.target.checked})}
                      className="w-6 h-6"
                      data-testid="auto-send-toggle"
                    />
                  </div>

                  <div className="p-4 bg-zinc-800 rounded-lg">
                    <Label className="text-white">Horário de Envio</Label>
                    <div className="flex items-center gap-3 mt-2">
                      <Clock className="w-5 h-5 text-slate-400" />
                      <Input
                        type="time"
                        value={formData.send_time}
                        onChange={(e) => setFormData({...formData, send_time: e.target.value})}
                        className="w-40"
                        data-testid="send-time-input"
                      />
                      <span className="text-sm text-slate-400">(Horário de Brasília)</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-zinc-800 rounded-lg">
                    <div>
                      <Label className="text-white text-base">Renovação Automática</Label>
                      <p className="text-sm text-slate-400 mt-1">Renovar clientes automaticamente no vencimento</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={formData.auto_renewal_enabled}
                      onChange={(e) => setFormData({...formData, auto_renewal_enabled: e.target.checked})}
                      className="w-6 h-6"
                      data-testid="auto-renewal-toggle"
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full bg-violet-600 hover:bg-violet-700" data-testid="save-settings-btn">
                  <Settings className="w-4 h-4 mr-2" />
                  Salvar Configurações
                </Button>
              </form>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8">
              <h2 className="text-xl font-bold text-white mb-6 flex items-center">
                <Zap className="w-6 h-6 mr-3 text-amber-500" />
                Ações Manuais (Teste)
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Button
                  onClick={triggerManualSend}
                  className="bg-emerald-600 hover:bg-emerald-700 h-24"
                  data-testid="trigger-send-btn"
                >
                  <div className="text-center">
                    <RefreshCw className="w-6 h-6 mx-auto mb-2" />
                    <p>Executar Envio de Mensagens</p>
                    <p className="text-xs opacity-75">Processar e enviar agora</p>
                  </div>
                </Button>

                <Button
                  onClick={triggerManualRenewal}
                  className="bg-sky-600 hover:bg-sky-700 h-24"
                  data-testid="trigger-renewal-btn"
                >
                  <div className="text-center">
                    <RefreshCw className="w-6 h-6 mx-auto mb-2" />
                    <p>Executar Renovações</p>
                    <p className="text-xs opacity-75">Renovar clientes agora</p>
                  </div>
                </Button>
              </div>

              <div className="mt-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                <p className="text-sm text-amber-400">
                  <strong>Nota:</strong> Estes botões executam os processos manualmente para teste. 
                  Em produção, os processos rodam automaticamente nos horários configurados.
                </p>
              </div>
            </div>

            {/* Logs Section */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 sm:p-8">
              <h2 className="text-xl font-bold text-white mb-6 flex items-center justify-between">
                <span>Histórico de Envios</span>
                <button onClick={fetchLogs} className="text-sm text-violet-500 hover:text-violet-400">
                  Atualizar
                </button>
              </h2>
              
              {logs.length === 0 ? (
                <p className="text-slate-400 text-center py-8">Nenhum envio registrado ainda</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {logs.map((log, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-zinc-800 rounded-lg">
                      <div className="flex-1">
                        <p className="text-white font-medium">{log.client_name}</p>
                        <p className="text-xs text-slate-400 mt-1">
                          {new Date(log.created_at).toLocaleString('pt-BR')}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-slate-400">{log.platform}</span>
                        <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-semibold ${
                          log.status === 'sent' 
                            ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30' 
                            : log.status === 'failed'
                            ? 'bg-rose-500/10 text-rose-600 border border-rose-500/30'
                            : 'bg-amber-500/10 text-amber-600 border border-amber-500/30'
                        }`}>
                          {log.status === 'sent' ? 'Enviado' : log.status === 'failed' ? 'Falhou' : 'Pendente'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
