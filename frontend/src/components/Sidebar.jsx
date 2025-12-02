import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, MessageSquare, Bot, CreditCard, HelpCircle, LogOut, Menu, X, Package, FileText } from 'lucide-react';

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const menuItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', testId: 'nav-dashboard' },
    { path: '/clients', icon: Users, label: 'Clientes', testId: 'nav-clients' },
    { path: '/products', icon: Package, label: 'Produtos', testId: 'nav-products' },
    { path: '/templates', icon: FileText, label: 'Templates', testId: 'nav-templates' },
    { path: '/automation', icon: Bot, label: 'Automação', testId: 'nav-automation' },
    { path: '/whatsapp', icon: MessageSquare, label: 'WhatsApp', testId: 'nav-whatsapp' },
    { path: '/plans', icon: CreditCard, label: 'Planos', testId: 'nav-plans' },
    { path: '/support', icon: HelpCircle, label: 'Suporte', testId: 'nav-support' },
  ];

  const handleNavigate = (path) => {
    navigate(path);
    setMobileOpen(false);
  };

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
