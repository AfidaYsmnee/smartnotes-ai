import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderOpen,
  FileText,
  Network,
  History,
  Settings,
  LogOut,
  Brain,
  Upload,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/materials', label: 'My Materials', icon: FolderOpen },
  { to: '/notes', label: 'Smart Notes', icon: FileText },
  { to: '/mindmaps', label: 'Mind Maps', icon: Network },
  { to: '/history', label: 'Study History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ mobileOpen, onClose, onOpenUpload }) {
  const { user, logout, systemInfo } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isDemoAI = systemInfo?.ai?.mode !== 'live';

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-surface-border">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-surface-border/70">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-violet to-brand-blue flex items-center justify-center text-white shadow-sm">
            <Brain className="w-4.5 h-4.5" />
          </div>
          <span className="font-display font-bold text-[15px] tracking-tight text-slate-900">
            SmartNotes <span className="text-brand-violet">AI</span>
          </span>
        </Link>
        {mobileOpen && (
          <button onClick={onClose} className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Upload CTA */}
      <div className="p-4">
        <button
          onClick={() => {
            onClose?.();
            onOpenUpload?.();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-sm font-semibold shadow-sm transition"
        >
          <Upload className="w-4 h-4" />
          Upload PPT / PPTX
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => onClose?.()}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? 'bg-violet-50 text-brand-violet'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* AI Engine indicator */}
      <div className="px-4 py-3">
        <div
          className={`rounded-xl p-3 border text-xs ${
            isDemoAI ? 'bg-amber-50/70 border-amber-200 text-amber-900' : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            {isDemoAI ? 'Mode Demo (Simulasi)' : `AI Aktif: ${systemInfo.ai.provider}`}
          </div>
          <p className="mt-1 opacity-80 leading-snug">
            {isDemoAI
              ? 'Atur API Key LLM di server .env untuk pemrosesan AI penuh.'
              : `Model: ${systemInfo.ai.model}`}
          </p>
        </div>
      </div>

      {/* User profile footer */}
      <div className="p-3 border-t border-surface-border/70">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-100 to-blue-100 text-brand-violet font-semibold text-xs flex items-center justify-center shrink-0">
            {(user?.full_name || 'M').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">{user?.full_name || 'Mahasiswa'}</p>
            <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Keluar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{content}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onClose} />
          <aside className="relative w-72 max-w-[82vw] h-full z-50 shadow-elevated">{content}</aside>
        </div>
      )}
    </>
  );
}
