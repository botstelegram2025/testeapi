import { useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, DollarSign, MessageSquare, Bot, CreditCard, HelpCircle, LogOut } from 'lucide-react';

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const menuItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', testId: 'nav-dashboard' },
    { path: '/clients', icon: Users, label: 'Clientes', testId: 'nav-clients' },
    { path: '/charges', icon: DollarSign, label: 'Cobranças', testId: 'nav-charges' },
    { path: '/products', icon: CreditCard, label: 'Produtos', testId: 'nav-products' },
    { path: '/templates', icon: MessageSquare, label: 'Templates', testId: 'nav-templates' },
    { path: '/automation', icon: Bot, label: 'Automação', testId: 'nav-automation' },
    { path: '/whatsapp', icon: MessageSquare, label: 'WhatsApp API', testId: 'nav-whatsapp' },
    { path: '/telegram', icon: Bot, label: 'Telegram Bot', testId: 'nav-telegram' },
    { path: '/plans', icon: CreditCard, label: 'Planos', testId: 'nav-plans' },
    { path: '/support', icon: HelpCircle, label: 'Suporte', testId: 'nav-support' },
  ];

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r border-zinc-800 bg-zinc-950/80 backdrop-blur-xl transition-transform" data-testid="sidebar">
      <div className="flex h-full flex-col">
        {/* Logo */}
        <div className="flex items-center gap-3 border-b border-zinc-800 p-6">
          <Bot className="w-8 h-8 text-violet-600" />
          <span className="text-xl font-bold text-white">TeleBot Gestor</span>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 overflow-y-auto p-4">
          <ul className="space-y-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              
              return (
                <li key={item.path}>
                  <button
                    onClick={() => navigate(item.path)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-400 hover:bg-zinc-800 hover:text-white'
                    }`}
                    data-testid={item.testId}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-medium">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Logout Button */}
        <div className="border-t border-zinc-800 p-4">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-slate-400 hover:bg-zinc-800 hover:text-white transition-colors"
            data-testid="logout-btn"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Sair</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
