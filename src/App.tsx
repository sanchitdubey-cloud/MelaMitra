import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch, getToken, setToken } from './api';
import { ShopGateIntro } from './components/ShopGateIntro';
import { RoleGateway, type PortalRole } from './components/RoleGateway';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { AuthModal } from './components/AuthModal';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { SkeletonGrid } from './components/ui';
import type { FestivalEvent, PageView, SiteSettings, User } from './types';

const EventsExplorer = lazy(() => import('./components/EventsExplorer').then((m) => ({ default: m.EventsExplorer })));
const Dashboards = lazy(() => import('./components/Dashboards').then((m) => ({ default: m.Dashboards })));
const AdminConsole = lazy(() => import('./components/AdminConsole').then((m) => ({ default: m.AdminConsole })));
const VerifyPassView = lazy(() => import('./components/VerifyPassView').then((m) => ({ default: m.VerifyPassView })));
const ApiDocsView = lazy(() => import('./components/ApiDocsView').then((m) => ({ default: m.ApiDocsView })));

const getVerifyHashCode = (hash: string) => {
  const m = hash.match(/^#verify\/([A-Za-z0-9-]+)/i);
  return m ? m[1].toUpperCase() : '';
};

const isDirectoryPath = (pathname: string) => /^\/(events|makers)(\/|$)/.test(pathname);

function deriveView(pathname: string, hash: string): PageView {
  if (hash.startsWith('#admin')) return 'admin';
  if (getVerifyHashCode(hash)) return 'verify';
  if (isDirectoryPath(pathname)) return 'events';
  if (pathname === '/dashboard') return 'dashboard';
  if (pathname === '/api-docs') return 'api-docs';
  return 'home';
}

function ViewFallback() {
  return (
    <div className="mx-auto max-w-7xl px-6 pt-28 pb-16">
      <SkeletonGrid count={6} />
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const routerNavigate = useNavigate();

  const hasSeenGate = () => {
    try {
      return sessionStorage.getItem('mm_gate_seen') === '1';
    } catch {
      return false;
    }
  };

  const initialIsAdmin = location.hash.startsWith('#admin');
  const initialVerifyCode = getVerifyHashCode(location.hash);
  const initialIsDirectory = isDirectoryPath(location.pathname);

  const [gateOpen, setGateOpen] = useState(
    !initialIsDirectory && !initialIsAdmin && !initialVerifyCode && !hasSeenGate() && location.pathname === '/',
  );
  const [showGateway, setShowGateway] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authRole, setAuthRole] = useState<PortalRole | null>(null);
  const [authAllowedRoles, setAuthAllowedRoles] = useState<PortalRole[]>(['ORGANIZER', 'VENDOR', 'CUSTOMER']);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [stats, setStats] = useState({ totalEvents: 0, totalStalls: 0, totalPasses: 0, totalStates: 0 });
  const [featuredEvents, setFeaturedEvents] = useState<FestivalEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<FestivalEvent | null>(null);
  const [notifCount, setNotifCount] = useState(0);
  const [entityCount, setEntityCount] = useState(0);
  const [scrollToNotifs, setScrollToNotifs] = useState(0);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const verifyCode = getVerifyHashCode(location.hash);
  const view = deriveView(location.pathname, location.hash);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (location.hash.startsWith('#admin') || verifyCode || isDirectoryPath(location.pathname)) {
      setGateOpen(false);
      setShowGateway(false);
    }
  }, [location.pathname, location.hash, verifyCode]);

  const refreshCounts = (activeUser: User | null) => {
    if (!activeUser) {
      setNotifCount(0);
      setEntityCount(0);
      return;
    }
    apiFetch<{ unread: number; items: number }>('/api/v1/counts')
      .then((d) => {
        setNotifCount(d.unread);
        setEntityCount(d.items);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshCounts(user);
    if (!user) return;
    const timer = setInterval(() => refreshCounts(user), 30000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(() => {
    apiFetch<{ settings: SiteSettings }>('/api/v1/settings')
      .then((d) => setSettings(d.settings))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (view !== 'home') return;
    apiFetch<{ totalEvents: number; totalStalls: number; totalPasses: number; totalStates: number }>('/api/v1/stats')
      .then((d) => setStats(d))
      .catch(() => {});
    apiFetch<{ events: FestivalEvent[] }>('/api/v1/events?limit=6&featured=1')
      .then((d) => setFeaturedEvents(d.events || []))
      .catch(() => {});
  }, [view]);

  useEffect(() => {
    if (getToken()) {
      apiFetch<{ user: User }>('/api/v1/auth/me')
        .then((d) => {
          setUser(d.user);
          setShowGateway(false);
          if (d.user.role === 'ADMIN' && !initialVerifyCode && !initialIsDirectory) {
            routerNavigate('/#admin', { replace: true });
          }
        })
        .catch(() => setToken(null));
    }
  }, []);

  useEffect(() => {
    const reload = () =>
      apiFetch<{ user: User }>('/api/v1/auth/me')
        .then((d) => setUser(d.user))
        .catch(() => {});
    window.addEventListener('mm-profile', reload);
    return () => window.removeEventListener('mm-profile', reload);
  }, []);

  const navigate = (next: PageView) => {
    setShowGateway(false);
    if (next === 'admin') {
      routerNavigate('/#admin');
      return;
    }
    if (next === 'dashboard' && user?.role === 'ADMIN') {
      routerNavigate('/#admin');
      return;
    }
    if (next === 'verify') {
      routerNavigate(verifyCode ? `/#verify/${verifyCode}` : '/#verify/SCAN');
      return;
    }
    const routeMap: Record<Exclude<PageView, 'admin' | 'verify'>, string> = {
      home: '/',
      events: '/events',
      dashboard: '/dashboard',
      'api-docs': '/api-docs',
    };
    routerNavigate(routeMap[next]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuth = (
    mode: 'login' | 'signup' = 'login',
    role: PortalRole | null = null,
    allowed: PortalRole[] = ['ORGANIZER', 'VENDOR', 'CUSTOMER'],
  ) => {
    setAuthMode(mode);
    setAuthRole(role);
    setAuthAllowedRoles(allowed);
    setAuthOpen(true);
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    routerNavigate('/', { replace: true });
    setShowGateway(true);
    showToast('Signed out of MelaMitra.', 'success');
  };

  const toastBanner = (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20 }}
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs sm:text-sm font-bold shadow-2xl ${
            toast.type === 'success' ? 'bg-[#0D7A5F] text-white' : 'bg-[#C9184A] text-white'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {toast.msg}
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Dedicated SEPARATE Admin Console renders independently
  if (view === 'admin') {
    return (
      <>
        <Suspense fallback={<ViewFallback />}>
          <AdminConsole
            user={user}
            onAdminLogin={(u) => setUser(u)}
            onLogout={handleLogout}
            onExit={() => navigate('home')}
            onSettingsUpdated={setSettings}
            onToast={showToast}
          />
        </Suspense>
        {toastBanner}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF6EC] text-[#171933]">
      <ShopGateIntro
        open={gateOpen}
        onComplete={() => {
          setGateOpen(false);
          try {
            sessionStorage.setItem('mm_gate_seen', '1');
          } catch {
            /* ignore */
          }
        }}
      />

      <motion.div
        animate={{ scale: gateOpen ? 0.94 : 1 }}
        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
        className="flex min-h-screen flex-col origin-center"
      >
        {showGateway && !user ? (
          <RoleGateway onSelectRole={(r) => openAuth('login', r)} onSkip={() => navigate('home')} />
        ) : (
          <>
            <Navbar
              view={view}
              setView={navigate}
              user={user}
              onOpenAuth={(m) => openAuth(m, null)}
              onLogout={handleLogout}
              onReplayGate={() => setGateOpen(true)}
              notifCount={notifCount}
              entityCount={entityCount}
              onOpenNotifications={() => {
                setShowGateway(false);
                navigate('dashboard');
                setScrollToNotifs((n) => n + 1);
              }}
            />

            {settings?.announcement && (
              <div role="status" className="mt-24 bg-[#171933] px-6 py-3 text-center text-sm font-bold text-amber-200">
                {settings.announcement}
              </div>
            )}
            <a href="#main-content" className="skip-link">Skip to main content</a>
            <main id="main-content" className="flex-1">
              <Suspense fallback={<ViewFallback />}>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={view}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.28 }}
                  >
                    {view === 'home' && (
                      <HeroSection
                        settings={settings}
                        stats={stats}
                        featuredEvents={featuredEvents}
                        onExplore={() => navigate('events')}
                        onOpenAuth={(m) =>
                          user
                            ? navigate(user.role === 'VENDOR' ? 'events' : 'dashboard')
                            : openAuth(
                                m,
                                null,
                                m === 'signup' ? ['ORGANIZER', 'VENDOR'] : ['ORGANIZER', 'VENDOR', 'CUSTOMER'],
                              )
                        }
                        onSelectEvent={(ev) => {
                          setSelectedEvent(ev);
                          navigate('events');
                        }}
                        setView={navigate}
                      />
                    )}
                    {view === 'events' && (
                      <EventsExplorer
                        user={user}
                        initialEvent={selectedEvent}
                        onClearInitial={() => setSelectedEvent(null)}
                        onRequireAuth={(m, r) => openAuth(m, r || null, r ? [r] : undefined)}
                        onChanged={() => refreshCounts(user)}
                        onToast={showToast}
                      />
                    )}
                    {view === 'dashboard' && user && user.role !== 'ADMIN' && (
                      <Dashboards
                        user={user}
                        onToast={showToast}
                        onSettingsUpdated={setSettings}
                        scrollToNotifs={scrollToNotifs}
                        onCountsChange={(entity, notifs) => {
                          setEntityCount(entity);
                          setNotifCount(notifs);
                        }}
                      />
                    )}
                    {view === 'dashboard' && !user && (
                      <div className="min-h-[60vh] flex items-center justify-center p-10 text-center">
                        <div className="rounded-3xl border border-[#D4A037]/40 bg-white p-10 shadow-lg max-w-md space-y-4">
                          <h2 className="font-display text-2xl text-[#171933]">Sign in to view your dashboard</h2>
                          <button
                            onClick={() => openAuth('login', null)}
                            className="rounded-full bg-[#171933] px-6 py-2.5 text-xs font-bold text-[#F4D06F]"
                          >
                            Sign In
                          </button>
                        </div>
                      </div>
                    )}
                    {view === 'verify' && (user?.role === 'ORGANIZER' || user?.role === 'ADMIN') && (
                      <VerifyPassView user={user} initialCode={verifyCode === 'SCAN' ? '' : verifyCode} onToast={showToast} />
                    )}
                    {view === 'verify' && user?.role !== 'ORGANIZER' && user?.role !== 'ADMIN' && (
                      <div className="min-h-[60vh] flex items-center justify-center p-10 text-center">
                        <div className="rounded-3xl border border-[#D4A037]/40 bg-white p-10 shadow-lg max-w-md">
                          <h2 className="font-display text-2xl text-[#171933]">Organizer Only</h2>
                          <p className="mt-2 text-sm text-[#171933]/70">
                            QR Pass verification is exclusively available to Event Organizers at festival entry gates.
                          </p>
                        </div>
                      </div>
                    )}
                    {view === 'api-docs' && <ApiDocsView />}
                  </motion.div>
                </AnimatePresence>
              </Suspense>
            </main>

            <Footer settings={settings} setView={navigate} onOpenAuth={(m) => openAuth(m, null)} />
            <MobileBottomNav
              view={view}
              setView={navigate}
              user={user}
              entityCount={entityCount}
              notifCount={notifCount}
              onOpenAuth={(m) => openAuth(m, null)}
              onOpenNotifications={() => {
                setShowGateway(false);
                navigate('dashboard');
                setScrollToNotifs((n) => n + 1);
              }}
              onReplayGate={() => setGateOpen(true)}
            />
          </>
        )}
      </motion.div>

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        initialRole={authRole}
        allowedRoles={authAllowedRoles}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => {
          setUser(u);
          setShowGateway(false);
          if (view !== 'events' && view !== 'verify') navigate('dashboard');
          showToast(`Welcome to MelaMitra, ${u.full_name}!`, 'success');
        }}
      />

      {toastBanner}
    </div>
  );
}
