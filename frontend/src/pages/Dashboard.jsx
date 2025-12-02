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
    }
  ];

  const financialCards = [
    {
      title: 'Recebido Este Mês',
      value: `R$ ${(stats?.valor_recebido_mes || 0).toFixed(2)}`,
      subtitle: stats?.total_pagamentos_mes ? `${stats.total_pagamentos_mes} pagamento(s)` : '',
      icon: DollarSign,
      color: 'emerald',
      trend: stats?.variacao_percentual,
      testId: 'valor-recebido-mes-card'
    },
    {
      title: 'Recebido Mês Anterior',
      value: `R$ ${(stats?.valor_recebido_mes_anterior || 0).toFixed(2)}`,
      icon: TrendingUp,
      color: 'sky',
      testId: 'valor-mes-anterior-card'
    },
    {
      title: 'Valor a Receber',
      value: `R$ ${(stats?.valor_a_receber || 0).toFixed(2)}`,
      icon: DollarSign,
      color: 'violet',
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
            {/* Stats Grid - Clientes */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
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

            {/* Financial Stats Grid */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 mb-8">
              <h2 className="text-xl font-bold text-white mb-6">Relatório Financeiro</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {financialCards.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div 
                      key={stat.title} 
                      className="bg-zinc-800 rounded-xl p-6"
                      data-testid={stat.testId}
                    >
                      <Icon className={`w-8 h-8 text-${stat.color}-500 mb-3`} />
                      <p className="text-sm text-slate-400 mb-2">{stat.title}</p>
                      <p className={`text-2xl font-bold text-${stat.color}-500 mb-1`}>{stat.value}</p>
                      {stat.subtitle && (
                        <p className="text-xs text-slate-500">{stat.subtitle}</p>
                      )}
                      {stat.trend !== undefined && (
                        <div className={`flex items-center gap-1 mt-2 text-xs ${
                          stat.trend > 0 ? 'text-emerald-500' : stat.trend < 0 ? 'text-rose-500' : 'text-slate-400'
                        }`}>
                          {stat.trend > 0 ? '↑' : stat.trend < 0 ? '↓' : '→'}
                          <span>{Math.abs(stat.trend).toFixed(1)}% vs mês anterior</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Clientes Prestes a Vencer */}
            {stats?.clientes_prestes_vencer && stats.clientes_prestes_vencer.length > 0 && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 mb-8">
                <h2 className="text-xl font-bold text-white mb-4">Clientes Prestes a Vencer</h2>
                <div className="space-y-3">
                  {stats.clientes_prestes_vencer.map((client) => (
                    <div key={client.id} className="flex items-center justify-between p-4 bg-zinc-800 rounded-lg">
                      <div>
                        <p className="text-white font-medium">{client.name}</p>
                        <p className="text-sm text-slate-400">
                          Vence em {client.days_remaining} {client.days_remaining === 1 ? 'dia' : 'dias'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-emerald-500 font-bold">R$ {client.amount.toFixed(2)}</p>
                        <p className="text-xs text-slate-400">{new Date(client.payment_date).toLocaleDateString('pt-BR')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Actions */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
              <h2 className="text-xl font-bold text-white mb-6">Ações Rápidas</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  onClick={() => navigate('/clients')}
                  className="flex flex-col items-center justify-center p-6 bg-zinc-800 border border-zinc-700 rounded-lg hover:border-violet-500 transition-colors"
                  data-testid="quick-action-clients"
                >
                  <Users className="w-8 h-8 text-violet-500 mb-2" />
                  <span className="text-white font-medium text-center">Clientes</span>
                </button>

                <button
                  onClick={() => navigate('/products')}
                  className="flex flex-col items-center justify-center p-6 bg-zinc-800 border border-zinc-700 rounded-lg hover:border-violet-500 transition-colors"
                  data-testid="quick-action-products"
                >
                  <DollarSign className="w-8 h-8 text-emerald-500 mb-2" />
                  <span className="text-white font-medium text-center">Produtos</span>
                </button>

                <button
                  onClick={() => navigate('/templates')}
                  className="flex flex-col items-center justify-center p-6 bg-zinc-800 border border-zinc-700 rounded-lg hover:border-violet-500 transition-colors"
                  data-testid="quick-action-templates"
                >
                  <MessageSquare className="w-8 h-8 text-sky-500 mb-2" />
                  <span className="text-white font-medium text-center">Templates</span>
                </button>

                <button
                  onClick={() => navigate('/whatsapp')}
                  className="flex flex-col items-center justify-center p-6 bg-zinc-800 border border-zinc-700 rounded-lg hover:border-violet-500 transition-colors"
                  data-testid="quick-action-whatsapp"
                >
                  <MessageSquare className="w-8 h-8 text-emerald-500 mb-2" />
                  <span className="text-white font-medium text-center">WhatsApp</span>
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
