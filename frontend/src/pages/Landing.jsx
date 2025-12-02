import { useNavigate } from 'react-router-dom';
import { Bot, MessageSquare, Users, CreditCard, Zap, Shield, Clock, TrendingUp } from 'lucide-react';
import { Button } from '../components/ui/button';

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* Hero Section */}
      <div className="relative overflow-hidden pt-32 pb-20 lg:pt-48 lg:pb-32 cyber-grid">
        <div className="absolute inset-0 bg-gradient-to-b from-violet-600/5 to-transparent" />
        
        <div className="relative container mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-7">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6" data-testid="hero-heading">
                <span className="text-violet-600">TeleBot Gestor</span>
                <br />
                Seu Assistente Automático para Cobranças
              </h1>
              <p className="text-lg text-slate-300 mb-8" data-testid="hero-description">
                Automatize cobranças via Telegram e WhatsApp. Gerencie clientes ilimitados com notificações automáticas e controle total.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button 
                  onClick={() => navigate('/register')} 
                  className="bg-violet-600 hover:bg-violet-700 text-white font-medium shadow-lg shadow-violet-500/20 transition-all hover:-translate-y-0.5 h-12 px-8 rounded-md"
                  data-testid="get-started-btn"
                >
                  Começar Teste Grátis
                </Button>
                <Button 
                  onClick={() => navigate('/login')} 
                  className="bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 font-medium transition-colors h-12 px-8 rounded-md"
                  data-testid="login-btn"
                >
                  Já tenho conta
                </Button>
              </div>
              <p className="text-sm text-slate-400 mt-4">
                ✨ 7 dias grátis • Sem cartão de crédito • Depois apenas R$20/mês
              </p>
            </div>
            <div className="md:col-span-5">
              <img 
                src="https://images.unsplash.com/photo-1758519290818-bd6233437ea0?crop=entropy&cs=srgb&fm=jpg&q=85" 
                alt="Empreendedor gerenciando negócio" 
                className="rounded-2xl shadow-2xl border border-slate-800"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-20 bg-zinc-950">
        <div className="container mx-auto px-6">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-12">Recursos Completos</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: MessageSquare,
                title: 'WhatsApp Multi-Instâncias',
                description: 'Gerencie várias contas WhatsApp simultaneamente',
                color: 'emerald'
              },
              {
                icon: Bot,
                title: 'Bot Telegram',
                description: 'Envie mensagens e cobranças automaticamente',
                color: 'sky'
              },
              {
                icon: Users,
                title: 'Gestão de Clientes',
                description: 'CRUD completo com tags e observações',
                color: 'violet'
              },
              {
                icon: CreditCard,
                title: 'Cobranças Automáticas',
                description: 'PIX e mensalidades recorrentes',
                color: 'rose'
              },
              {
                icon: Zap,
                title: 'Automação Total',
                description: 'Configure lembretes e notificações',
                color: 'amber'
              },
              {
                icon: Shield,
                title: 'Seguro e Confiável',
                description: 'Seus dados protegidos',
                color: 'green'
              },
              {
                icon: Clock,
                title: 'Teste 7 Dias Grátis',
                description: 'Experimente sem compromisso',
                color: 'blue'
              },
              {
                icon: TrendingUp,
                title: 'Escale suas Vendas',
                description: 'Múltiplas instâncias para crescer',
                color: 'purple'
              }
            ].map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div key={index} className="group relative overflow-hidden bg-zinc-900/50 border border-zinc-800 rounded-2xl p-8 hover:border-violet-500/30 transition-all card-hover">
                  <Icon className={`w-12 h-12 text-${feature.color}-500 mb-4`} />
                  <h3 className="text-xl font-bold mb-2">{feature.title}</h3>
                  <p className="text-slate-400 text-sm">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pricing Section */}
      <div className="py-20 bg-zinc-900/30">
        <div className="container mx-auto px-6">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-12">Plano Simples e Transparente</h2>
          
          <div className="max-w-md mx-auto">
            <div className="relative bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 shadow-xl">
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <span className="bg-violet-600 text-white px-4 py-1 rounded-full text-sm font-bold">MAIS POPULAR</span>
              </div>
              <h3 className="text-2xl font-bold mb-4">Plano Premium</h3>
              <div className="flex items-baseline mb-6">
                <span className="text-5xl font-bold">R$20</span>
                <span className="text-slate-400 ml-2">/mês</span>
              </div>
              <ul className="space-y-4 mb-8">
                <li className="flex items-start">
                  <Zap className="w-5 h-5 text-violet-600 mr-3 mt-0.5" />
                  <span>7 dias de teste grátis</span>
                </li>
                <li className="flex items-start">
                  <Zap className="w-5 h-5 text-violet-600 mr-3 mt-0.5" />
                  <span>Clientes ilimitados</span>
                </li>
                <li className="flex items-start">
                  <Zap className="w-5 h-5 text-violet-600 mr-3 mt-0.5" />
                  <span>Múltiplas instâncias WhatsApp</span>
                </li>
                <li className="flex items-start">
                  <Zap className="w-5 h-5 text-violet-600 mr-3 mt-0.5" />
                  <span>Integração Telegram</span>
                </li>
                <li className="flex items-start">
                  <Zap className="w-5 h-5 text-violet-600 mr-3 mt-0.5" />
                  <span>Cobranças automáticas</span>
                </li>
                <li className="flex items-start">
                  <Zap className="w-5 h-5 text-violet-600 mr-3 mt-0.5" />
                  <span>Suporte prioritário</span>
                </li>
              </ul>
              <Button 
                onClick={() => navigate('/register')} 
                className="w-full bg-violet-600 hover:bg-violet-700 text-white font-medium shadow-lg shadow-violet-500/20 transition-all hover:-translate-y-0.5 h-12 rounded-md"
              >
                Iniciar Teste Grátis
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="py-20 bg-gradient-to-r from-violet-600 to-purple-700">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-6">Comece Hoje e Automatize Seu Negócio!</h2>
          <p className="text-xl text-violet-100 mb-8">Junte-se a centenas de empreendedores que já automatizaram suas cobranças</p>
          <Button 
            onClick={() => navigate('/register')} 
            className="bg-white text-violet-600 hover:bg-slate-50 font-bold shadow-lg transition-all hover:-translate-y-0.5 h-12 px-8 rounded-md"
          >
            Começar Agora →
          </Button>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-zinc-950 border-t border-zinc-800 py-8">
        <div className="container mx-auto px-6 text-center text-slate-400">
          <p>© 2025 TeleBot Gestor. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
