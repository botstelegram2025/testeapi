import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import Sidebar from '../components/Sidebar';
import { Users, DollarSign, AlertCircle, TrendingUp, MessageSquare, Bot } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/dashboard/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      toast.error('Erro ao carregar estatísticas');
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Total de Clientes',
      value: stats?.total_clients || 0,
      icon: Users,
      color: 'violet',
      testId: 'total-clients-card'
    },
    {
      title: 'Clientes Ativos',
      value: stats?.active_clients || 0,
      icon: TrendingUp,
      color: 'emerald',
      testId: 'active-clients-card'
    },
    {
      title: 'Clientes Atrasados',
      value: stats?.overdue_clients || 0,
      icon: AlertCircle,
      color: 'rose',
      testId: 'overdue-clients-card'
    },
    {
      title: 'Valor a Receber',
      value: `R$ ${(stats?.valor_a_receber || 0).toFixed(2)}`,
      icon: DollarSign,
      color: 'emerald',
      testId: 'valor-receber-card'
    },
    {
      title: 'Valores Vencidos',
      value: `R$ ${(stats?.valor_vencido || 0).toFixed(2)}`,
      icon: AlertCircle,
      color: 'rose',
      testId: 'valor-vencido-card'
    }
  ];

  return (
    <div className="flex min-h-screen bg-zinc-950" data-testid="dashboard-page">
      <Sidebar />
      
      <main className="flex-1 md:pl-64 p-6 md:p-8 lg:p-12">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Dashboard</h1>
          <p className="text-slate-400">Visão geral do seu negócio</p>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-slate-400">Carregando...</p>
          </div>
        ) : (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {statCards.map((stat) => {
                const Icon = stat.icon;
                return (
                  <div 
                    key={stat.title} 
                    className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow"
                    data-testid={stat.testId}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <Icon className={`w-10 h-10 text-${stat.color}-500`} />
                      <span className={`text-3xl font-bold text-${stat.color}-500`}>{stat.value}</span>
                    </div>
                    <p className="text-sm text-slate-400">{stat.title}</p>
                  </div>
                );
              })}
            </div>

            {/* Quick Actions */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
              <h2 className="text-xl font-bold text-white mb-6">Ações Rápidas</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  onClick={() => navigate('/clients')}
                  className="flex items-center justify-between p-4 bg-zinc-800 border border-zinc-700 rounded-lg hover:border-violet-500 transition-colors"
                  data-testid="quick-action-clients"
                >
                  <div className="flex items-center">
                    <Users className="w-6 h-6 text-violet-500 mr-3" />
                    <span className="text-white font-medium">Gerenciar Clientes</span>
                  </div>
                  <span className="text-2xl">→</span>
                </button>

                <button
                  onClick={() => navigate('/charges')}
                  className="flex items-center justify-between p-4 bg-zinc-800 border border-zinc-700 rounded-lg hover:border-violet-500 transition-colors"
                  data-testid="quick-action-charges"
                >
                  <div className="flex items-center">
                    <DollarSign className="w-6 h-6 text-emerald-500 mr-3" />
                    <span className="text-white font-medium">Ver Cobranças</span>
                  </div>
                  <span className="text-2xl">→</span>
                </button>

                <button
                  onClick={() => navigate('/whatsapp')}
                  className="flex items-center justify-between p-4 bg-zinc-800 border border-zinc-700 rounded-lg hover:border-violet-500 transition-colors"
                  data-testid="quick-action-whatsapp"
                >
                  <div className="flex items-center">
                    <MessageSquare className="w-6 h-6 text-emerald-500 mr-3" />
                    <span className="text-white font-medium">WhatsApp API</span>
                  </div>
                  <span className="text-2xl">→</span>
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
