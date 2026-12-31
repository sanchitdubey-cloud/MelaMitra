import { Bell, Compass, DoorOpen, Home, LogIn, QrCode, Store, Ticket, Calendar } from 'lucide-react';
import type { PageView, User } from '../types';

interface MobileBottomNavProps {
  view: PageView;
  setView: (v: PageView) => void;
  user: User | null;
  entityCount?: number;
  notifCount?: number;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  onOpenNotifications: () => void;
  onReplayGate: () => void;
}

export function MobileBottomNav({
  view,
  setView,
  user,
  entityCount = 0,
  notifCount = 0,
  onOpenAuth,
  onOpenNotifications,
  onReplayGate,
}: MobileBottomNavProps) {
  const itemClass = (active: boolean) =>
    `relative flex-1 min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition-colors ${
      active ? 'text-[#F4D06F]' : 'text-[#FBF6EC]/75 active:text-[#F4D06F]'
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-50 md:hidden bg-[#0F1020]/94 backdrop-blur-xl border-t border-[#D4A037]/35 px-2 pt-1 pb-safe shadow-[0_-10px_30px_rgba(15,16,32,0.4)]"
    >
      <div className="flex items-center justify-around gap-1">
        <button type="button" onClick={() => setView('home')} className={itemClass(view === 'home')}>
          <Home className="h-5 w-5" aria-hidden="true" />
          <span>Home</span>
        </button>

        <button type="button" onClick={() => setView('events')} className={itemClass(view === 'events')}>
          <Compass className="h-5 w-5" aria-hidden="true" />
          <span>Discover</span>
        </button>

        {user ? (
          <>
            <button type="button" onClick={() => setView('dashboard')} className={itemClass(view === 'dashboard')}>
              <span className="relative">
                {user.role === 'ORGANIZER' ? (
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                ) : user.role === 'VENDOR' ? (
                  <Store className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Ticket className="h-5 w-5" aria-hidden="true" />
                )}
                {entityCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E85D04] px-1 text-[10px] font-bold text-white">
                    {entityCount}
                  </span>
                )}
              </span>
              <span>
                {user.role === 'ORGANIZER' ? 'Events' : user.role === 'VENDOR' ? 'Stalls' : 'Passes'}
              </span>
            </button>

            {user.role === 'ORGANIZER' || user.role === 'ADMIN' ? (
              <button type="button" onClick={() => setView('verify')} className={itemClass(view === 'verify')}>
                <QrCode className="h-5 w-5" aria-hidden="true" />
                <span>Verify</span>
              </button>
            ) : (
              <button type="button" onClick={onOpenNotifications} className={itemClass(false)}>
                <span className="relative">
                  <Bell className="h-5 w-5" aria-hidden="true" />
                  {notifCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E85D04] px-1 text-[10px] font-bold text-white">
                      {notifCount}
                    </span>
                  )}
                </span>
                <span>Alerts</span>
              </button>
            )}
          </>
        ) : (
          <>
            <button type="button" onClick={() => onOpenAuth('login')} className={itemClass(false)}>
              <LogIn className="h-5 w-5" aria-hidden="true" />
              <span>Sign In</span>
            </button>
            <button type="button" onClick={onReplayGate} className={itemClass(false)}>
              <DoorOpen className="h-5 w-5" aria-hidden="true" />
              <span>Gate</span>
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
