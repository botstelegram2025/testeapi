import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import Sidebar from '../components/Sidebar';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Plus, Edit, Trash2, MessageSquare, Send, RefreshCw, Bell, BellOff } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [products, setProducts] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [editingClient, setEditingClient] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    status: 'ativo',
    monthly_amount: 0,
    product_id: '',
    payment_date: '',
    notes: '',
    notifications_enabled: true
  });

  useEffect(() => {
    fetchClients();
    fetchProducts();
    fetchTemplates();
  }, []);

  const fetchClients = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/clients`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setClients(response.data);
    } catch (error) {
      toast.error('Erro ao carregar clientes');
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/products`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProducts(response.data);
    } catch (error) {
      console.error('Erro ao carregar produtos');
    }
  };

  const fetchTemplates = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/templates`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTemplates(response.data.filter(t => t.active));
    } catch (error) {
      console.error('Erro ao carregar templates');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');

    // Set payment_date based on product if not manually set
    let submitData = { ...formData };
    if (submitData.product_id && !submitData.payment_date) {
      const today = new Date();
      const product = products.find(p => p.id === submitData.product_id);
      if (product) {
        const plan_days = {
          monthly: 30,
          bimonthly: 60,
          quarterly: 90,
          semiannual: 180,
          annual: 365
        };
        const days = plan_days[product.plan_type] || 30;
        const futureDate = new Date(today);
        futureDate.setDate(today.getDate() + days);
        submitData.payment_date = futureDate.toISOString();
      }
    }

    try {
      if (editingClient) {
        await axios.put(`${API}/clients/${editingClient.id}`, submitData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Cliente atualizado!');
      } else {
        await axios.post(`${API}/clients`, submitData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Cliente criado!');
      }
      fetchClients();
      setOpen(false);
      resetForm();
    } catch (error) {
      toast.error('Erro ao salvar cliente');
    }
  };

  const handleDelete = async (clientId) => {
    if (!window.confirm('Tem certeza que deseja excluir este cliente?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API}/clients/${clientId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Cliente excluído!');
      fetchClients();
    } catch (error) {
      toast.error('Erro ao excluir cliente');
    }
  };

  const toggleNotifications = async (clientId, currentStatus) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API}/clients/${clientId}/toggle-notifications?enabled=${!currentStatus}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`Notificações ${!currentStatus ? 'ativadas' : 'desativadas'}`);
      fetchClients();
    } catch (error) {
      toast.error('Erro ao alterar notificações');
    }
  };

  const openWhatsApp = (phone) => {
    const cleanPhone = phone.replace(/\D/g, '');
    window.open(`https://wa.me/${cleanPhone}`, '_blank');
  };

  const renewClient = async (clientId) => {
    if (!window.confirm('Deseja renovar o plano deste cliente agora?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API}/clients/${clientId}/renew`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(response.data.message);
      fetchClients();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erro ao renovar cliente');
    }
  };

  const openTemplateSender = (client) => {
    setSelectedClient(client);
    setSelectedTemplate('');
    setTemplateDialogOpen(true);
  };

  const sendTemplate = async () => {
    if (!selectedTemplate) {
      toast.error('Selecione um template');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API}/clients/${selectedClient.id}/send-template?template_id=${selectedTemplate}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(response.data.message);
      setTemplateDialogOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erro ao enviar template');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      status: 'ativo',
      monthly_amount: 0,
      product_id: '',
      payment_date: '',
      notes: '',
      notifications_enabled: true
    });
    setEditingClient(null);
  };

  const handleEdit = (client) => {
    setEditingClient(client);
    setFormData({
      name: client.name,
      phone: client.phone,
      status: client.status,
      monthly_amount: client.monthly_amount,
      product_id: client.product_id || '',
      payment_date: client.payment_date ? new Date(client.payment_date).toISOString().split('T')[0] : '',
      notes: client.notes,
      notifications_enabled: client.notifications_enabled !== false
    });
    setOpen(true);
  };

  const getStatusBadge = (status) => {
    const badges = {
      ativo: 'inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600',
      inativo: 'inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600',
      atrasado: 'inline-flex items-center rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-600'
    };
    return badges[status] || badges.ativo;
  };

  return (
    <div className="flex min-h-screen bg-zinc-950" data-testid="clients-page">
      <Sidebar />
      
      <main className="flex-1 md:pl-64 p-6 md:p-8 lg:p-12">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Clientes</h1>
            <p className="text-slate-400">Gerencie seus clientes e planos</p>
          </div>
          
          <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) resetForm(); }}>
            <DialogTrigger asChild>
              <Button 
                className="bg-violet-600 hover:bg-violet-700 text-white"
                data-testid="add-client-btn"
              >
                <Plus className="w-4 h-4 mr-2" />
                Novo Cliente
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingClient ? 'Editar Cliente' : 'Novo Cliente'}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4" data-testid="client-form">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="name">Nome</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      required
                      data-testid="client-name-input"
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Telefone</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({...formData, phone: e.target.value})}
                      required
                      placeholder="5511999999999"
                      data-testid="client-phone-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Status</Label>
                    <Select value={formData.status} onValueChange={(value) => setFormData({...formData, status: value})}>
                      <SelectTrigger data-testid="client-status-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ativo">Ativo</SelectItem>
                        <SelectItem value="inativo">Inativo</SelectItem>
                        <SelectItem value="atrasado">Atrasado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="monthly_amount">Mensalidade (R$)</Label>
                    <Input
                      id="monthly_amount"
                      type="number"
                      step="0.01"
                      value={formData.monthly_amount}
                      onChange={(e) => setFormData({...formData, monthly_amount: parseFloat(e.target.value)})}
                      data-testid="client-amount-input"
                    />
                  </div>
                </div>

                <div>
                  <Label>Produto/Plano</Label>
                  <Select value={formData.product_id} onValueChange={(value) => setFormData({...formData, product_id: value})}>
                    <SelectTrigger data-testid="client-product-select">
                      <SelectValue placeholder="Selecione um produto" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Nenhum</SelectItem>
                      {products.map(product => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.name} - R$ {product.price.toFixed(2)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formData.product_id && (
                    <p className="text-xs text-slate-400 mt-1">
                      Próximo vencimento será calculado automaticamente
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="payment_date">Data de Vencimento (Opcional)</Label>
                  <Input
                    id="payment_date"
                    type="date"
                    value={formData.payment_date}
                    onChange={(e) => setFormData({...formData, payment_date: e.target.value})}
                    data-testid="client-payment-date-input"
                  />
                  <p className="text-xs text-slate-400 mt-1">
                    Deixe em branco para usar o prazo do produto
                  </p>
                </div>

                <div>
                  <Label htmlFor="notes">Observações</Label>
                  <textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                    className="w-full h-20 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    data-testid="client-notes-input"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="notifications"
                    checked={formData.notifications_enabled}
                    onChange={(e) => setFormData({...formData, notifications_enabled: e.target.checked})}
                    className="w-4 h-4"
                  />
                  <Label htmlFor="notifications">Receber notificações automáticas</Label>
                </div>

                <Button type="submit" className="w-full bg-violet-600 hover:bg-violet-700" data-testid="client-submit-btn">
                  {editingClient ? 'Atualizar' : 'Criar'} Cliente
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Template Sender Dialog */}
        <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
          <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
            <DialogHeader>
              <DialogTitle>Enviar Template para {selectedClient?.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Selecione o Template</Label>
                <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolha um template" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map(template => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={sendTemplate} className="w-full bg-emerald-600 hover:bg-emerald-700">
                <Send className="w-4 h-4 mr-2" />
                Enviar Mensagem
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-slate-400">Carregando...</p>
          </div>
        ) : clients.length === 0 ? (
          <div className="text-center py-12 bg-zinc-900 border border-zinc-800 rounded-xl">
            <p className="text-slate-400">Nenhum cliente cadastrado. Adicione seu primeiro cliente!</p>
          </div>
        ) : (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="clients-table">
                <thead className="bg-zinc-800">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Nome</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Telefone</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Vencimento</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Notif.</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {clients.map((client) => (
                    <tr key={client.id} className="hover:bg-zinc-800/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-white">{client.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">{client.phone}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={getStatusBadge(client.status)}>{client.status}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">
                        {client.payment_date ? new Date(client.payment_date).toLocaleDateString('pt-BR') : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => toggleNotifications(client.id, client.notifications_enabled !== false)}
                          className={client.notifications_enabled !== false ? 'text-emerald-500' : 'text-slate-500'}
                          title={client.notifications_enabled !== false ? 'Notificações ativas' : 'Notificações desativadas'}
                        >
                          {client.notifications_enabled !== false ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openWhatsApp(client.phone)}
                            title="Abrir WhatsApp"
                            className="text-emerald-600"
                            data-testid={`whatsapp-${client.id}`}
                          >
                            <MessageSquare className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openTemplateSender(client)}
                            title="Enviar template"
                            className="text-sky-600"
                            data-testid={`send-template-${client.id}`}
                          >
                            <Send className="w-4 h-4" />
                          </Button>
                          {client.product_id && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => renewClient(client.id)}
                              title="Renovar plano"
                              className="text-violet-600"
                              data-testid={`renew-${client.id}`}
                            >
                              <RefreshCw className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEdit(client)}
                            data-testid={`edit-client-${client.id}`}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-rose-600"
                            onClick={() => handleDelete(client.id)}
                            data-testid={`delete-client-${client.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
