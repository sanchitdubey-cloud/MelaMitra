import { motion } from 'framer-motion';
import { Bell, DoorOpen, LayoutDashboard, LogOut, QrCode, Sparkles, User as UserIcon } from 'lucide-react';
import type { PageView, User } from '../types';

interface NavbarProps {
  view: PageView;
  setView: (v: PageView) => void;
  user: User | null;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  onLogout: () => void;
  onReplayGate: () => void;
  notifCount?: number;
}

const NAV_ITEMS: { id: PageView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'events', label: 'Festivals' },
  { id: 'verify', label: 'Verify QR' },
  { id: 'api-docs', label: 'API' },
];

export function Navbar({
  view,
  setView,
  user,
  onOpenAuth,
  onLogout,
  onReplayGate,
  notifCount = 0,
}: NavbarProps) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 px-3 sm:px-6 pt-3">
      <div className="mx-auto max-w-7xl rounded-2xl border border-[#D4A037]/30 bg-[#0F1020]/82 backdrop-blur-xl shadow-[0_12px_40px_rgba(15,16,32,0.35)]">
        <div className="flex items-center justify-between px-4 sm:px-6 h-16">
          {/* Brand Logo */}
          <button
            onClick={() => setView('home')}
            className="flex items-center gap-3 group text-left"
          >
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#E85D04] via-[#FF8A00] to-[#D4A037] shadow-[0_0_20px_rgba(232,93,4,0.45)] transition-transform duration-300 group-hover:rotate-12 group-hover:scale-105">
              <svg viewBox="0 0 36 36" className="h-6 w-6">
                <path
                  d="M6 30V15a12 12 0 0 1 24 0v15"
                  fill="none"
                  stroke="#FFF8E7"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path d="M18 8c2.6 4.2 5.2 6.6 5.2 9.8a5.2 5.2 0 1 1-10.4 0C12.8 14.6 15.4 12.2 18 8z" fill="#FFF8E7" />
                <circle cx="18" cy="18" r="2.2" fill="#E85D04" />
              </svg>
            </div>
            <div>
              <span className="block font-display text-lg sm:text-xl leading-none tracking-wide text-brass-gradient">
                UtsavHaat
              </span>
              <span className="hidden sm:block text-[9.5px] font-semibold uppercase tracking-[0.26em] text-[#FBF6EC]/65 mt-0.5">
                Make in India Festivals
              </span>
            </div>
          </button>

          {/* Center Nav Links */}
          <nav className="hidden md:flex items-center gap-1 rounded-full bg-white/5 p-1 border border-white/10">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`relative px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                    active ? 'text-[#0F1020]' : 'text-[#FBF6EC]/80 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#F4D06F] to-[#FF9F1C]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {item.id === 'verify' && <QrCode className="h-3.5 w-3.5" />}
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={onReplayGate}
              title="Replay Shop-Gate Intro"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#D4A037]/40 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#F4D06F] transition hover:bg-[#D4A037]/20"
            >
              <DoorOpen className="h-3.5 w-3.5" />
              Gate
            </button>

            {user ? (
              <>
                <button
                  onClick={() => setView('dashboard')}
                  className="relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#E85D04] to-[#FF8A00] px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-bold text-white shadow-[0_6px_20px_rgba(232,93,4,0.4)] transition hover:scale-[1.03]"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {user.role === 'ADMIN' ? 'Admin' : user.role === 'ORGANIZER' ? 'Organizer' : user.role === 'VENDOR' ? 'Vendor' : 'My Passes'}
                  </span>
                  {notifCount > 0 && (
                    <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0F1020] px-1 text-[10px] text-[#F4D06F]">
                      {notifCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setView('dashboard')}
                  className="hidden lg:flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-[#FBF6EC]/85"
                >
                  <UserIcon className="h-3.5 w-3.5 text-[#F4D06F]" />
                  <span className="max-w-[110px] truncate">{user.full_name}</span>
                </button>
                <button
                  onClick={onLogout}
                  title="Sign Out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FBF6EC]/75 transition hover:border-[#C9184A] hover:bg-[#C9184A]/20 hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onOpenAuth('login')}
                  className="rounded-full px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#FBF6EC]/90 transition hover:text-[#F4D06F]"
                >
                  Sign In
                </button>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#E85D04] via-[#FF8A00] to-[#D4A037] px-4 py-1.5 text-xs sm:text-sm font-bold text-[#0F1020] shadow-[0_6px_22px_rgba(255,138,0,0.45)] transition hover:scale-[1.04]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Join Haat
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile sub-nav */}
        <div className="flex md:hidden items-center justify-around border-t border-white/10 px-2 py-1.5">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                view === item.id ? 'bg-[#F4D06F] text-[#0F1020]' : 'text-[#FBF6EC]/75'
              }`}
            >
              {item.label}
            </button>
          ))}
          {user && (
            <button
              onClick={() => setView('dashboard')}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-[#FF9F1C]"
            >
              <Bell className="h-3 w-3" /> Hub
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
