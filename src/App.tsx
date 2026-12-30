import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch, getToken, setToken } from './api';
import { ShopGateIntro } from './components/ShopGateIntro';
import { RoleGateway, type PortalRole } from './components/RoleGateway';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
const EventsExplorer = lazy(()=>import('./components/EventsExplorer').then(m=>({default:m.EventsExplorer})));
import { AuthModal } from './components/AuthModal';
const Dashboards = lazy(()=>import('./components/Dashboards').then(m=>({default:m.Dashboards})));
const AdminConsole = lazy(()=>import('./components/AdminConsole').then(m=>({default:m.AdminConsole})));
const VerifyPassView = lazy(()=>import('./components/VerifyPassView').then(m=>({default:m.VerifyPassView})));
const ApiDocsView = lazy(()=>import('./components/ApiDocsView').then(m=>({default:m.ApiDocsView})));
import { Footer } from './components/Footer';
import type { FestivalEvent, PageView, SiteSettings, User } from './types';

export default function App() {
  return <Suspense fallback={<p className="p-16 text-center">Loading MelaMitra…</p>}><Marketplace/></Suspense>;
}

function Marketplace() {
  const isAdminHash = () => window.location.hash.startsWith('#admin');
  const getVerifyHashCode = () => {
    const m = window.location.hash.match(/^#verify\/([A-Za-z0-9-]+)/i);
    return m ? m[1].toUpperCase() : '';
  };
  const hasSeenGate = () => {
    try { return sessionStorage.getItem('mm_gate_seen') === '1'; } catch { return false; }
  };

  const directory = /^\/(events|makers)(\/|$)/.test(location.pathname);
  const initialVerifyCode = getVerifyHashCode();
  const [gateOpen, setGateOpen] = useState(!directory && !isAdminHash() && !initialVerifyCode && !hasSeenGate());
  const [showGateway, setShowGateway] = useState(!directory && !isAdminHash() && !initialVerifyCode);
  const [view, setView] = useState<PageView>(isAdminHash() ? 'admin' : initialVerifyCode ? 'verify' : directory ? 'events' : 'home');
  const [verifyCode, setVerifyCode] = useState(initialVerifyCode);
  const [notifCount, setNotifCount] = useState(0);
  const [entityCount, setEntityCount] = useState(0);
  const [scrollToNotifs, setScrollToNotifs] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authRole, setAuthRole] = useState<PortalRole | null>(null);
  const [authAllowedRoles, setAuthAllowedRoles] = useState<PortalRole[]>(['ORGANIZER', 'VENDOR', 'CUSTOMER']);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [stats, setStats] = useState({ totalEvents: 0, totalStalls: 0, totalPasses: 0, totalStates: 0 });
  const [featuredEvents, setFeaturedEvents] = useState<FestivalEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<FestivalEvent | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3800);
  };

  useEffect(() => {
    const onHash = () => {
      if (isAdminHash()) {
        setGateOpen(false);
        setShowGateway(false);
        setView('admin');
        return;
      }
      const code = getVerifyHashCode();
      if (code) {
        setGateOpen(false);
        setShowGateway(false);
        setVerifyCode(code);
        setView('verify');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const refreshCounts = (activeUser: User | null) => {
    if (!activeUser) { setNotifCount(0); setEntityCount(0); return; }
    apiFetch('/api/v1/counts').then(d=>{setNotifCount(d.unread);setEntityCount(d.items);}).catch(()=>{});
  };

  useEffect(() => {
    refreshCounts(user);
    if (!user) return;
    const timer=setInterval(()=>refreshCounts(user),30000);
    return ()=>clearInterval(timer);
  }, [user]);

  useEffect(() => {
    apiFetch<{ settings: SiteSettings }>('/api/v1/settings').then((d) => setSettings(d.settings)).catch(() => {});
  }, []);

  useEffect(()=>{
    if(view!=='home') return;
    apiFetch('/api/v1/stats').then((d) => setStats(d)).catch(() => {});
    apiFetch('/api/v1/events?limit=6&featured=1').then((d) => setFeaturedEvents(d.events || [])).catch(() => {});
  }, [view]);

  useEffect(()=>{
    if (getToken()) {
      apiFetch<{ user: User }>('/api/v1/auth/me')
        .then((d) => {
          setUser(d.user);
          if (d.user.role === 'ADMIN' && !initialVerifyCode && !directory) {
            setView('admin');
            setShowGateway(false);
          } else {
            setShowGateway(false);
          }
        })
        .catch(() => setToken(null));
    }
  }, []);

  useEffect(()=>{
    const pop=()=> {
      if (window.location.hash) return;
      setShowGateway(false);
      setView(/^\/(events|makers)(\/|$)/.test(location.pathname)?'events':'home');
    };
    window.addEventListener('popstate',pop);
    return ()=>window.removeEventListener('popstate',pop);
  },[]);

  useEffect(()=>{
    const reload=()=>apiFetch('/api/v1/auth/me').then(d=>setUser(d.user)).catch(()=>{});
    window.addEventListener('mm-profile',reload);
    return ()=>window.removeEventListener('mm-profile',reload);
  },[]);

  const navigate = (next: PageView) => {
    if (next === 'admin') {
      window.location.hash = 'admin';
      setShowGateway(false);
      setView('admin');
      return;
    }
    if(next==='dashboard' && user?.role==='ADMIN'){ setView('admin');return; }
    const target=next==='events'?'/events':'/';
    if (location.pathname!==target || location.hash) history.pushState(null,'',target);
    if(next==='events') window.dispatchEvent(new PopStateEvent('popstate'));
    setShowGateway(false);
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuth = (
    mode: 'login' | 'signup' = 'login',
    role: PortalRole | null = null,
    allowed: PortalRole[] = ['ORGANIZER', 'VENDOR', 'CUSTOMER']
  ) => {
    setAuthMode(mode);
    setAuthRole(role);
    setAuthAllowedRoles(allowed);
    setAuthOpen(true);
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    history.replaceState(null,'','/');
    setView('home');
    setShowGateway(true);
    showToast('Signed out of MelaMitra.', 'success');
  };

  // Dedicated SEPARATE Admin Console renders independently
  if (view === 'admin') {
    return (
      <>
        <AdminConsole
          user={user}
          onAdminLogin={(u) => setUser(u)}
          onLogout={handleLogout}
          onExit={() => navigate('home')}
          onSettingsUpdated={setSettings}
          onToast={showToast}
        />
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
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF6EC] text-[#171933]">
      <ShopGateIntro
        open={gateOpen}
        onComplete={() => {
          setGateOpen(false);
          try { sessionStorage.setItem('mm_gate_seen', '1'); } catch { /* ignore */ }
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

            {settings?.announcement && <div role="status" className="mt-24 bg-[#171933] px-6 py-3 text-center text-sm font-bold text-amber-200">{settings.announcement}</div>}
            <main className="flex-1">
              <AnimatePresence mode="wait">
                <motion.div key={view} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28 }}>
                  {view === 'home' && (
                    <HeroSection
                      settings={settings}
                      stats={stats}
                      featuredEvents={featuredEvents}
                      onExplore={() => navigate('events')}
                      onOpenAuth={(m) => user ? navigate(user.role==='VENDOR' ? 'events' : 'dashboard') : openAuth(m, null, m === 'signup' ? ['ORGANIZER', 'VENDOR'] : ['ORGANIZER', 'VENDOR', 'CUSTOMER'])}
                      onSelectEvent={(ev) => { setSelectedEvent(ev); navigate('events'); }}
                      setView={navigate}
                    />
                  )}
                  {view === 'events' && (
                    <EventsExplorer
                      user={user}
                      initialEvent={selectedEvent}
                      onClearInitial={() => setSelectedEvent(null)}
                      onRequireAuth={(m,r) => openAuth(m, r || null, r?[r]:undefined)}
                      onChanged={()=>refreshCounts(user)}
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
                  {view === 'verify' && (user?.role === 'ORGANIZER' || user?.role === 'ADMIN') && (
                    <VerifyPassView user={user} initialCode={verifyCode} onToast={showToast} />
                  )}
                  {view === 'verify' && user?.role !== 'ORGANIZER' && user?.role !== 'ADMIN' && (
                    <div className="min-h-[60vh] flex items-center justify-center p-10 text-center">
                      <div className="rounded-3xl border border-[#D4A037]/40 bg-white p-10 shadow-lg max-w-md">
                        <h2 className="font-display text-2xl text-[#171933]">Organizer Only</h2>
                        <p className="mt-2 text-sm text-[#171933]/70">QR Pass verification is exclusively available to Event Organizers at festival entry gates.</p>
                      </div>
                    </div>
                  )}
                  {view === 'api-docs' && <ApiDocsView />}
                </motion.div>
              </AnimatePresence>
            </main>

            <Footer settings={settings} setView={navigate} onOpenAuth={(m) => openAuth(m, null)} />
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
          if (view!=='events' && view!=='verify') setView('dashboard');
          showToast(`Welcome to MelaMitra, ${u.full_name}!`, 'success');
        }}
      />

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
    </div>
  );
}
