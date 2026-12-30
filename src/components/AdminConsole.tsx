import { useEffect, useState, FormEvent } from 'react';
import {
  Ban, Calendar, CheckCircle2, ClipboardList, Download, Image as ImageIcon,
  LayoutDashboard, Lock, LogOut, Palette, Plus, RotateCcw, Shield,
  Store, Trash2, Users, XCircle,
} from 'lucide-react';
import { apiFetch, downloadCsv, setToken } from '../api';
import type {
  AdminPermissionDef, AuditLogItem, BannerAsset, FestivalEvent,
  FestivalPass, NotificationItem, SiteSettings, StallRegistration, User,
} from '../types';

import { Operations } from './Operations';
type AdminTab =
  | 'operations'
  | 'dashboard'
  | 'banners'
  | 'events'
  | 'users'
  | 'registrations'
  | 'ui-settings'
  | 'admins'
  | 'exports'
  | 'audit';

interface AdminConsoleProps {
  user: User | null;
  onAdminLogin: (u: User) => void;
  onLogout: () => void;
  onExit: () => void;
  onSettingsUpdated: (s: SiteSettings) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function AdminConsole({
  user,
  onAdminLogin,
  onLogout,
  onExit,
  onSettingsUpdated,
  onToast,
}: AdminConsoleProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  // Admin data
  const [kpis, setKpis] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<User[]>([]);
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [stalls, setStalls] = useState<StallRegistration[]>([]);
  const [passes, setPasses] = useState<FestivalPass[]>([]);
  const [banners, setBanners] = useState<BannerAsset[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [allPerms, setAllPerms] = useState<AdminPermissionDef[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  // Forms
  const [heroUrl, setHeroUrl] = useState('');
  const [assetTitle, setAssetTitle] = useState('');
  const [assetUrl, setAssetUrl] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [newAdmin, setNewAdmin] = useState({ fullName: '', email: '', password: '', permissions: ['VIEW_OVERVIEW'] as string[] });
  const [promoteUserId, setPromoteUserId] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  const loadOverview = async () => {
    try {
      const data = await apiFetch('/api/v1/admin/overview');
      setKpis(data.kpis);
      setUsers(data.users);
      setEvents(data.events);
      setStalls(data.stalls);
      setPasses(data.passes);
      setBanners(data.banners);
      setAuditLogs(data.auditLogs);
      setNotifications(data.notifications);
      setAllPerms(data.allPermissions);
      setSettings(data.settings);
      setHeroUrl(data.settings.hero_banner_url || '');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    if (isAdmin) loadOverview();
  }, [isAdmin]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/v1/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(data.token);
      onAdminLogin(data.user);
      onToast('Signed into MelaMitra Admin Console.', 'success');
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Dedicated SEPARATE Admin Login Screen
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-royal-night flex items-center justify-center p-6 text-[#FBF6EC]">
        <div className="w-full max-w-md rounded-[28px] border border-[#D4A037]/45 bg-[#15172E]/92 backdrop-blur-xl p-8 shadow-[0_30px_90px_rgba(0,0,0,0.6)]">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E85D04] to-[#D4A037] text-[#0F1020] shadow-lg">
              <Lock className="h-7 w-7" />
            </div>
            <img src="/images/melamitra-logo-light.svg" alt="MelaMitra" className="mt-4 h-9 w-auto" />
            <h1 className="mt-2 font-display text-2xl text-brass-gradient">Admin Console</h1>
            <p className="mt-1 text-xs text-white/65">
              Restricted governance portal. Organizer, Vendor, and Customer logins are not permitted here.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-7 space-y-4">
            {authError && (
              <div className="rounded-xl border border-red-400/50 bg-red-950/60 px-4 py-2.5 text-xs font-semibold text-red-200">
                {authError}
              </div>
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Administrator Email"
              className="w-full rounded-xl border border-[#D4A037]/40 bg-[#0F1020] px-4 py-3 text-sm text-white focus:border-[#F4D06F] focus:outline-none"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Administrator Password"
              className="w-full rounded-xl border border-[#D4A037]/40 bg-[#0F1020] px-4 py-3 text-sm text-white focus:border-[#F4D06F] focus:outline-none"
            />
            <button
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[#D4A037] to-[#E85D04] py-3.5 text-sm font-extrabold text-[#0F1020] shadow-lg transition hover:brightness-110"
            >
              {loading ? 'Verifying...' : 'Sign In to Admin Console'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs text-white/60">
            <button onClick={onExit} className="hover:text-[#F4D06F]">← Back to MelaMitra</button>
            <button
              type="button"
              onClick={() => { setEmail('admin@melamitra.in'); setPassword('Admin@123'); }}
              className="text-[#F4D06F]/80 hover:text-[#F4D06F]"
            >
              Fill demo admin
            </button>
          </div>
        </div>
      </div>
    );
  }

  const TABS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id:'operations',label:'Operations',icon:ClipboardList },
    { id: 'banners', label: 'Banners & Photos', icon: ImageIcon },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'registrations', label: 'Stalls & Passes', icon: Store },
    { id: 'ui-settings', label: 'UI & Visibility', icon: Palette },
    { id: 'admins', label: 'Admins & Roles', icon: Shield },
    { id: 'exports', label: 'CSV Exports', icon: Download },
    { id: 'audit', label: 'Audit Logs', icon: ClipboardList },
  ];

  const handleSaveHero = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/banners/hero', { method: 'POST', body: JSON.stringify({ imageUrl: heroUrl }) });
      onToast('Homepage hero banner updated!', 'success');
      loadOverview();
      apiFetch<{ settings: SiteSettings }>('/api/v1/settings').then((d) => onSettingsUpdated(d.settings));
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleAddBannerAsset = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/banners/assets', { method: 'POST', body: JSON.stringify({ title: assetTitle, imageUrl: assetUrl }) });
      setAssetTitle(''); setAssetUrl('');
      onToast('Banner asset added!', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleUpdateEventStatus = async (ev: FestivalEvent, status: string) => {
    try {
      await apiFetch(`/api/v1/admin/events/${ev.id}`, { method: 'PUT', body: JSON.stringify({ status }) });
      onToast(`Event marked ${status}.`, 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleDeleteEvent = async (id: number) => {
    if (!confirm('Archive this festival? Records will be kept and the festival will become read only.')) return;
    try {
      await apiFetch(`/api/v1/admin/events/${id}`, { method: 'DELETE' });
      onToast('Event archived.', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleToggleUser = async (id: number) => {
    try {
      const r = await apiFetch(`/api/v1/admin/users/${id}/toggle`, { method: 'PATCH' });
      onToast(r.active ? 'User enabled.' : 'User disabled.', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleDeleteUser = async (id: number) => {
    try {
      await apiFetch(`/api/v1/admin/users/${id}`, { method: 'DELETE' });
      onToast('User deleted.', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleStallStatus = async (id: number, status: string) => {
    const reason = status==='REJECTED' || stalls.find(s=>s.id===id)?.status==='REJECTED' ? prompt('Decision reason for the vendor') : '';
    if (reason === null) return;
    try {
      await apiFetch(`/api/v1/admin/stalls/${id}`, { method: 'PATCH', body: JSON.stringify({ status, reason }) });
      onToast(`Stall updated -> ${status}.`, 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handlePassStatus = async (id: number, payload: { status?: string; checkedIn?: boolean }) => {
    try {
      await apiFetch(`/api/v1/admin/passes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      onToast('Pass updated.', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const res = await apiFetch<{ settings: SiteSettings }>('/api/v1/admin/settings', { method: 'PUT', body: JSON.stringify(settings) });
      setSettings(res.settings);
      onSettingsUpdated(res.settings);
      onToast('UI & visibility settings saved!', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleResetSettings = async () => {
    try {
      const res = await apiFetch<{ settings: SiteSettings }>('/api/v1/admin/settings/reset', { method: 'POST' });
      setSettings(res.settings);
      onSettingsUpdated(res.settings);
      onToast('Settings reset to defaults.', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleCreateAdmin = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/admins', { method: 'POST', body: JSON.stringify(newAdmin) });
      setNewAdmin({ fullName: '', email: '', password: '', permissions: ['VIEW_OVERVIEW'] });
      onToast('Sub-admin created!', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleToggleAdminPerm = async (admin: User, permKey: string) => {
    const current = admin.permissions || [];
    const next = current.includes(permKey) ? current.filter((p) => p !== permKey) : [...current, permKey];
    try {
      await apiFetch(`/api/v1/admin/admins/${admin.id}/permissions`, { method: 'PUT', body: JSON.stringify({ permissions: next }) });
      onToast('Permissions updated.', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handlePromoteUser = async () => {
    if (!promoteUserId) return;
    try {
      await apiFetch('/api/v1/admin/admins/promote', { method: 'POST', body: JSON.stringify({ userId: Number(promoteUserId) }) });
      setPromoteUserId('');
      onToast('User promoted to Sub-Admin!', 'success');
      loadOverview();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const filteredUsers = users.filter((u) => userRoleFilter === 'ALL' || u.role === userRoleFilter);
  const admins = users.filter((u) => u.role === 'ADMIN');

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F4EFE4] text-[#171933]">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-[#0F1020] text-[#FBF6EC] border-r border-[#D4A037]/30 p-5 flex flex-col">
        <div className="flex items-center gap-3 pb-5 border-b border-white/10">
          <img src="/images/melamitra-icon.svg" alt="MelaMitra" className="h-9 w-9" />
          <div>
            <div className="font-display text-lg text-brass-gradient">MelaMitra</div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-[#F4D06F]/80">Admin Console</div>
          </div>
        </div>

        <nav className="mt-5 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold whitespace-nowrap transition ${
                tab === t.id
                  ? 'bg-gradient-to-r from-[#E85D04] to-[#D4A037] text-[#0F1020] shadow'
                  : 'text-white/75 hover:bg-white/8 hover:text-white'
              }`}
            >
              <t.icon className="h-4 w-4 shrink-0" />
              {t.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto pt-5 border-t border-white/10 space-y-2 text-xs">
          <div className="text-white/60 truncate px-1">{user.email}</div>
          <button onClick={onExit} className="w-full rounded-xl border border-white/15 py-2 font-bold hover:border-[#F4D06F]">
            View Live Site
          </button>
          <button onClick={onLogout} className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-900/50 py-2 font-bold text-red-200 hover:bg-red-700">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        {tab==='operations' && <Operations events={events} users={users} manager={user} reload={loadOverview} toast={onToast}/>}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl text-[#171933]">Admin Dashboard</h1>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Events', val: kpis.totalEvents },
                { label: 'Organizers', val: kpis.totalOrganizers },
                { label: 'Vendors', val: kpis.totalVendors },
                { label: 'Customers', val: kpis.totalCustomers },
                { label: 'Stalls', val: kpis.totalStalls },
                { label: 'Passes', val: kpis.totalPasses },
                { label: 'Banners', val: kpis.totalBanners },
                { label: 'Admins', val: kpis.totalAdmins },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl bg-white border border-[#D4A037]/25 p-5 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#171933]/55">{k.label}</div>
                  <div className="font-display text-3xl text-[#E85D04] mt-1">{k.val ?? 0}</div>
                </div>
              ))}
            </div>
            <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm">
              <h2 className="font-serif-editorial text-xl font-bold mb-3">Recent Audit Activity</h2>
              <div className="space-y-2 text-xs">
                {auditLogs.slice(0, 6).map((l) => (
                  <div key={l.id} className="flex justify-between gap-3 border-b border-[#F2E8D5] pb-2">
                    <span><strong>{l.action}</strong> — {l.details}</span>
                    <span className="text-[#171933]/50 shrink-0">{l.actor_email}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'banners' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl">Banner &amp; Photo Studio</h1>
            <form onSubmit={handleSaveHero} className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 space-y-3 shadow-sm">
              <h2 className="font-serif-editorial text-lg font-bold">Homepage Hero Banner</h2>
              <div className="flex flex-col sm:flex-row gap-3">
                <input value={heroUrl} onChange={(e) => setHeroUrl(e.target.value)} placeholder="/images/melamitra-hero.jpg or image URL" className="flex-1 rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
                <button className="rounded-xl bg-[#171933] px-5 py-2.5 text-xs font-bold text-[#F4D06F]">Save Hero</button>
              </div>
            </form>
            <form onSubmit={handleAddBannerAsset} className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 space-y-3 shadow-sm">
              <h2 className="font-serif-editorial text-lg font-bold">Add Reusable Banner Asset</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <input required value={assetTitle} onChange={(e) => setAssetTitle(e.target.value)} placeholder="Asset Title" className="rounded-xl border border-[#D4A037]/40 px-3.5 py-2.5 text-sm" />
                <input required value={assetUrl} onChange={(e) => setAssetUrl(e.target.value)} placeholder="/images/... or https://..." className="rounded-xl border border-[#D4A037]/40 px-3.5 py-2.5 text-sm" />
                <button className="rounded-xl bg-[#E85D04] px-4 py-2.5 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" /> Add Asset</button>
              </div>
            </form>
            <div className="grid sm:grid-cols-3 gap-4">
              {banners.map((b) => (
                <div key={b.id} className="overflow-hidden rounded-2xl bg-white border border-[#D4A037]/25 shadow-sm">
                  <img src={b.image_url} alt={b.title} className="h-36 w-full object-cover" />
                  <div className="p-3 flex items-center justify-between text-xs">
                    <span className="font-bold truncate">{b.title}</span>
                    <button onClick={async () => { await apiFetch(`/api/v1/admin/banners/assets/${b.id}`, { method: 'DELETE' }); loadOverview(); }} className="text-red-600 hover:text-red-800"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'events' && (
          <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm overflow-x-auto">
            <h1 className="font-display text-2xl mb-4">Events Management ({events.length})</h1>
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b text-[#171933]/55 uppercase"><th className="py-2 pr-3">Title</th><th className="py-2 pr-3">Organizer</th><th className="py-2 pr-3">City</th><th className="py-2 pr-3">Slots</th><th className="py-2 pr-3">Status</th><th className="py-2">Actions</th></tr></thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id} className="border-b border-[#F2E8D5]">
                    <td className="py-3 pr-3 font-bold">{ev.title}</td>
                    <td className="py-3 pr-3">{ev.organizer_name}</td>
                    <td className="py-3 pr-3">{ev.city}</td>
                    <td className="py-3 pr-3">{ev.approved_stalls || 0}/{ev.total_stalls}</td>
                    <td className="py-3 pr-3">
                      <span>{ev.visibility} </span><select disabled={ev.visibility !== 'PUBLIC'} value={ev.status} onChange={(e) => handleUpdateEventStatus(ev, e.target.value)} className="rounded-lg border border-[#D4A037]/40 px-2 py-1 text-[11px]">
                        <option>OPEN</option><option>UPCOMING</option><option>COMPLETED</option><option>CANCELLED</option>
                      </select>
                    </td>
                    <td className="py-3">
                      <button disabled={ev.visibility === 'ARCHIVED'} title="Archive event" onClick={() => handleDeleteEvent(ev.id)} className="text-red-600 hover:text-red-800"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'users' && (
          <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm overflow-x-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-2xl">Users Management ({filteredUsers.length})</h1>
              <div className="flex gap-1.5">
                {['ALL', 'ORGANIZER', 'VENDOR', 'CUSTOMER', 'ADMIN'].map((r) => (
                  <button key={r} onClick={() => setUserRoleFilter(r)} className={`rounded-full px-3 py-1 text-[10px] font-bold ${userRoleFilter === r ? 'bg-[#171933] text-[#F4D06F]' : 'bg-[#F2E8D5]'}`}>{r}</button>
                ))}
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b text-[#171933]/55 uppercase"><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Status</th><th className="py-2">Actions</th></tr></thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="border-b border-[#F2E8D5]">
                    <td className="py-2.5 pr-3 font-bold">{u.full_name}</td>
                    <td className="py-2.5 pr-3">{u.email}</td>
                    <td className="py-2.5 pr-3 font-bold text-[#E85D04]">{u.role}</td>
                    <td className="py-2.5 pr-3">{u.active === 0 ? <span className="text-red-600 font-bold">DISABLED</span> : <span className="text-emerald-700 font-bold">ACTIVE</span>}</td>
                    <td className="py-2.5 flex gap-2">
                      {u.id !== user.id && (
                        <>
                          <button onClick={() => handleToggleUser(u.id)} title="Enable/Disable" className="rounded bg-[#171933] p-1 text-[#F4D06F]"><Ban className="h-3.5 w-3.5" /></button>
                          <button onClick={() => handleDeleteUser(u.id)} title="Delete" className="rounded bg-red-600 p-1 text-white"><Trash2 className="h-3.5 w-3.5" /></button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'registrations' && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm overflow-x-auto">
              <h2 className="font-serif-editorial text-xl font-bold mb-3">Stall Registrations ({stalls.length})</h2>
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b text-[#171933]/55 uppercase"><th className="py-2 pr-3">Stall</th><th className="py-2 pr-3">Event</th><th className="py-2 pr-3">Vendor</th><th className="py-2 pr-3">Status</th><th className="py-2">Actions</th></tr></thead>
                <tbody>
                  {stalls.map((s) => (
                    <tr key={s.id} className="border-b border-[#F2E8D5]">
                      <td className="py-2.5 pr-3 font-bold">{s.stall_name}</td>
                      <td className="py-2.5 pr-3">{s.event_title}</td>
                      <td className="py-2.5 pr-3">{s.vendor_name}</td>
                      <td className="py-2.5 pr-3 font-bold">{s.status}</td>
                      <td className="py-2.5 flex gap-1.5">
                        <button onClick={() => handleStallStatus(s.id, 'APPROVED')} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white">Approve</button>
                        <button onClick={() => handleStallStatus(s.id, 'REVOKED')} className="rounded bg-amber-600 px-2 py-1 text-[10px] font-bold text-white">Revoke</button>
                        <button onClick={() => handleStallStatus(s.id, 'REJECTED')} className="rounded bg-red-600 px-2 py-1 text-[10px] font-bold text-white">Reject</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm overflow-x-auto">
              <h2 className="font-serif-editorial text-xl font-bold mb-3">Customer Passes ({passes.length})</h2>
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b text-[#171933]/55 uppercase"><th className="py-2 pr-3">Code</th><th className="py-2 pr-3">Holder</th><th className="py-2 pr-3">Event</th><th className="py-2 pr-3">Status</th><th className="py-2">Actions</th></tr></thead>
                <tbody>
                  {passes.map((p) => (
                    <tr key={p.id} className="border-b border-[#F2E8D5]">
                      <td className="py-2.5 pr-3 font-mono-code font-bold">{p.pass_code}</td>
                      <td className="py-2.5 pr-3">{p.holder_name}</td>
                      <td className="py-2.5 pr-3">{p.event_title}</td>
                      <td className="py-2.5 pr-3">{p.status || 'ACTIVE'} {p.checked_in ? '· IN' : ''}</td>
                      <td className="py-2.5 flex gap-1.5">
                        <button disabled={!!p.checked_in || p.status==='CANCELLED'} onClick={() => handlePassStatus(p.id, { checkedIn: true })} className="rounded bg-[#0D7A5F] p-1 text-white" title="Check In"><CheckCircle2 className="h-3.5 w-3.5" /></button>
                        <button disabled={!!p.admitted || p.status==='CANCELLED'} onClick={() => handlePassStatus(p.id, { status: 'CANCELLED' })} className="rounded bg-red-600 p-1 text-white" title="Cancel"><XCircle className="h-3.5 w-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'ui-settings' && settings && (
          <form onSubmit={handleSaveSettings} className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-2xl">UI &amp; Visibility Settings</h1>
              <button type="button" onClick={handleResetSettings} className="inline-flex items-center gap-1.5 rounded-full border border-[#171933]/20 px-4 py-1.5 text-xs font-bold"><RotateCcw className="h-3.5 w-3.5" /> Reset Defaults</button>
            </div>

            <div className="grid gap-3 text-sm">
              {(['moderate_events','show_featured','show_stats'] as const).map((k,i)=>
                <label key={k}><input type="checkbox" checked={settings[k]==='true'} onChange={e=>setSettings({...settings,[k]:String(e.target.checked)})}/> {['Review events before publication','Show featured festivals','Show homepage statistics'][i]}</label>)}
              <label>Platform announcement<input className="w-full rounded-xl border p-3" value={settings.announcement||''} onChange={e=>setSettings({...settings,announcement:e.target.value})}/></label>
              <label>Categories, separated by commas. Use “Craft / Subcategory” for a speciality.
                <textarea className="w-full rounded-xl border p-3" value={settings.categories||''} onChange={e=>setSettings({...settings,categories:e.target.value})}/>
              </label>
            </div>
            {/* Key Vendor Visibility Control */}
            <label className="flex items-center justify-between rounded-2xl bg-[#FFF8E7] border-2 border-[#D4A037] p-4 cursor-pointer">
              <div>
                <div className="text-sm font-extrabold text-[#171933]">Allow Vendors to see Customer Count per Event</div>
                <div className="text-xs text-[#171933]/65">When OFF, the backend hides <code>passes_issued</code> from all Vendor portals.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.allow_vendor_see_customer_count === 'true'}
                onChange={(e) => setSettings({ ...settings, allow_vendor_see_customer_count: e.target.checked ? 'true' : 'false' })}
                className="h-5 w-5 accent-[#E85D04]"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {['brand_name', 'hero_badge', 'hero_title', 'hero_subtitle', 'support_email', 'social_facebook', 'social_instagram', 'social_whatsapp', 'social_x'].map((k) => (
                <div key={k}>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#171933]/55 mb-1">{k.replace(/_/g, ' ')}</label>
                  <input value={settings[k] || ''} onChange={(e) => setSettings({ ...settings, [k]: e.target.value })} className="w-full rounded-xl border border-[#D4A037]/40 px-3.5 py-2 text-sm" />
                </div>
              ))}
            </div>
            <button className="rounded-full bg-[#171933] px-7 py-2.5 text-xs font-bold text-[#F4D06F]">Save Settings</button>
          </form>
        )}

        {tab === 'admins' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl">Admins &amp; Granular Permissions</h1>
            <form onSubmit={handleCreateAdmin} className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 space-y-3 shadow-sm">
              <h2 className="font-serif-editorial text-lg font-bold">Create Sub-Admin</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <input required value={newAdmin.fullName} onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })} placeholder="Full Name" className="rounded-xl border px-3 py-2 text-sm" />
                <input required type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} placeholder="Email" className="rounded-xl border px-3 py-2 text-sm" />
                <input required minLength={6} type="password" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} placeholder="Password" className="rounded-xl border px-3 py-2 text-sm" />
              </div>
              <button className="rounded-full bg-[#E85D04] px-5 py-2 text-xs font-bold text-white">Create Sub-Admin</button>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {allPerms.map((p) => {
                  const selected = newAdmin.permissions.includes(p.key);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() =>
                        setNewAdmin((prev) => ({
                          ...prev,
                          permissions: selected
                            ? prev.permissions.filter((k) => k !== p.key)
                            : [...prev.permissions, p.key],
                        }))
                      }
                      className={`rounded-full px-3 py-1 text-[10px] font-bold border transition ${selected ? 'bg-[#0D7A5F] text-white border-[#0D7A5F]' : 'bg-white text-[#171933]/65 border-gray-300'}`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </form>

            <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 space-y-3 shadow-sm">
              <h2 className="font-serif-editorial text-lg font-bold">Promote Existing User</h2>
              <div className="flex gap-3">
                <select value={promoteUserId} onChange={(e) => setPromoteUserId(e.target.value)} className="flex-1 rounded-xl border px-3 py-2 text-sm">
                  <option value="">Select user...</option>
                  {users.filter((u) => u.role !== 'ADMIN').map((u) => <option key={u.id} value={u.id}>{u.full_name} ({u.email})</option>)}
                </select>
                <button type="button" onClick={handlePromoteUser} className="rounded-full bg-[#171933] px-5 py-2 text-xs font-bold text-[#F4D06F]">Promote</button>
              </div>
            </div>

            <div className="space-y-4">
              {admins.map((a) => (
                <div key={a.id} className="rounded-2xl bg-white border border-[#D4A037]/25 p-5 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <div className="font-bold">{a.full_name} <span className="text-[10px] rounded-full bg-[#D4A037]/20 px-2 py-0.5 text-[#7A5110]">{a.admin_access_level}</span></div>
                      <div className="text-xs text-[#171933]/60">{a.email}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {allPerms.map((p) => {
                      const has = (a.permissions || []).includes(p.key);
                      return (
                        <button
                          key={p.key}
                          disabled={a.admin_access_level === 'SUPER_ADMIN'}
                          onClick={() => handleToggleAdminPerm(a, p.key)}
                          className={`rounded-full px-3 py-1 text-[10px] font-bold border transition ${has ? 'bg-[#0D7A5F] text-white border-[#0D7A5F]' : 'bg-white text-[#171933]/60 border-gray-300'}`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'exports' && (
          <div className="space-y-4">
            <h1 className="font-display text-3xl">CSV Exports &amp; Logs</h1>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(['events', 'users', 'stalls', 'passes', 'audit', 'notifications'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => downloadCsv(type)}
                  className="rounded-2xl bg-white border border-[#D4A037]/30 p-6 text-left shadow-sm hover:border-[#E85D04] transition"
                >
                  <Download className="h-6 w-6 text-[#E85D04]" />
                  <div className="mt-3 font-serif-editorial text-lg font-bold capitalize">{type}.csv</div>
                  <div className="text-xs text-[#171933]/60 mt-1">
                    {type === 'audit' ? 'Download admin audit logs' : type === 'notifications' ? 'Download Brevo email outbox logs' : `Download full ${type} manifest`}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-3xl">Audit Logs &amp; Email Outbox</h1>
              <div className="flex gap-2">
                <button onClick={() => downloadCsv('audit')} className="inline-flex items-center gap-1.5 rounded-full bg-[#171933] px-4 py-2 text-xs font-bold text-[#F4D06F]">
                  <Download className="h-3.5 w-3.5" /> Export Audit CSV
                </button>
                <button onClick={() => downloadCsv('notifications')} className="inline-flex items-center gap-1.5 rounded-full bg-[#E85D04] px-4 py-2 text-xs font-bold text-white">
                  <Download className="h-3.5 w-3.5" /> Export Email Logs CSV
                </button>
              </div>
            </div>
            <input
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter audit logs or emails by action, actor, or recipient..."
              className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-2.5 text-sm"
            />
            <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-5 shadow-sm max-h-96 overflow-y-auto space-y-2 text-xs">
              {auditLogs.filter((l) => !auditSearch || `${l.action} ${l.details} ${l.actor_email}`.toLowerCase().includes(auditSearch.toLowerCase())).map((l) => (
                <div key={l.id} className="border-b border-[#F2E8D5] pb-2 flex justify-between gap-3">
                  <div><strong className="text-[#E85D04]">{l.action}</strong> [{l.target_type}#{l.target_id}] — {l.details}</div>
                  <div className="text-[#171933]/50 shrink-0">{l.actor_email}</div>
                </div>
              ))}
            </div>
            <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-5 shadow-sm max-h-72 overflow-y-auto space-y-2 text-xs">
              <h2 className="font-serif-editorial text-lg font-bold mb-2">Email Outbox (Brevo / Log)</h2>
              {notifications.filter((n) => !auditSearch || `${n.subject} ${n.recipient_email} ${n.status}`.toLowerCase().includes(auditSearch.toLowerCase())).map((n) => (
                <div key={n.id} className="border-b border-[#F2E8D5] pb-2">
                  <div className="font-bold flex justify-between"><span>{n.subject}</span><span className="text-[#0D7A5F] font-mono-code text-[10px]">{n.channel}</span></div>
                  <div className="text-[#171933]/65">{n.recipient_email}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
