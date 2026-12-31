import { useEffect, useState } from 'react';
import {
  Calendar,
  ClipboardList,
  Download,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Palette,
  Shield,
  Store,
  Users,
} from 'lucide-react';
import { apiFetch } from '../api';
import { getErrorMessage } from '../utils/errors';
import { Operations } from './Operations';
import { AdminLoginScreen } from './admin/AdminLoginScreen';
import { AdminOverviewTab } from './admin/AdminOverviewTab';
import { AdminBannersTab } from './admin/AdminBannersTab';
import { AdminEventsTab, AdminRegistrationsTab, AdminUsersTab } from './admin/AdminManagementTabs';
import {
  AdminAuditTab,
  AdminExportsTab,
  AdminRolesTab,
  AdminSettingsTab,
} from './admin/AdminSettingsAndLogsTabs';
import type {
  AdminPermissionDef,
  AuditLogItem,
  BannerAsset,
  FestivalEvent,
  FestivalPass,
  NotificationItem,
  SiteSettings,
  StallRegistration,
  User,
} from '../types';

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

interface AdminOverviewResponse {
  kpis: Record<string, number>;
  users: User[];
  events: FestivalEvent[];
  stalls: StallRegistration[];
  passes: FestivalPass[];
  banners: BannerAsset[];
  auditLogs: AuditLogItem[];
  notifications: NotificationItem[];
  allPermissions: AdminPermissionDef[];
  settings: SiteSettings;
}

interface AdminConsoleProps {
  user: User | null;
  onAdminLogin: (u: User) => void;
  onLogout: () => void;
  onExit: () => void;
  onSettingsUpdated: (s: SiteSettings) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const TABS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'operations', label: 'Operations', icon: ClipboardList },
  { id: 'banners', label: 'Banners & Photos', icon: ImageIcon },
  { id: 'events', label: 'Events', icon: Calendar },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'registrations', label: 'Stalls & Passes', icon: Store },
  { id: 'ui-settings', label: 'UI & Visibility', icon: Palette },
  { id: 'admins', label: 'Admins & Roles', icon: Shield },
  { id: 'exports', label: 'CSV Exports', icon: Download },
  { id: 'audit', label: 'Audit Logs', icon: ClipboardList },
];

export function AdminConsole({
  user,
  onAdminLogin,
  onLogout,
  onExit,
  onSettingsUpdated,
  onToast,
}: AdminConsoleProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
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

  const isAdmin = user?.role === 'ADMIN';

  const loadOverview = async () => {
    try {
      const data = await apiFetch<AdminOverviewResponse>('/api/v1/admin/overview');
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
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  useEffect(() => {
    if (isAdmin) loadOverview();
  }, [isAdmin]);

  if (!isAdmin) {
    return <AdminLoginScreen onAdminLogin={onAdminLogin} onExit={onExit} onToast={onToast} />;
  }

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
          <button
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-900/50 py-2 font-bold text-red-200 hover:bg-red-700"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        {tab === 'operations' && (
          <Operations events={events} users={users} manager={user} reload={loadOverview} toast={onToast} />
        )}
        {tab === 'dashboard' && <AdminOverviewTab kpis={kpis} auditLogs={auditLogs} />}
        {tab === 'banners' && (
          <AdminBannersTab
            banners={banners}
            initialHeroUrl={settings?.hero_banner_url || ''}
            onReload={loadOverview}
            onSettingsUpdated={onSettingsUpdated}
            onToast={onToast}
          />
        )}
        {tab === 'events' && <AdminEventsTab events={events} onReload={loadOverview} onToast={onToast} />}
        {tab === 'users' && (
          <AdminUsersTab users={users} currentUserId={user.id} onReload={loadOverview} onToast={onToast} />
        )}
        {tab === 'registrations' && (
          <AdminRegistrationsTab stalls={stalls} passes={passes} onReload={loadOverview} onToast={onToast} />
        )}
        {tab === 'ui-settings' && settings && (
          <AdminSettingsTab
            settings={settings}
            onSettingsChange={setSettings}
            onSettingsUpdated={onSettingsUpdated}
            onReload={loadOverview}
            onToast={onToast}
          />
        )}
        {tab === 'admins' && (
          <AdminRolesTab users={users} allPerms={allPerms} onReload={loadOverview} onToast={onToast} />
        )}
        {tab === 'exports' && <AdminExportsTab />}
        {tab === 'audit' && <AdminAuditTab auditLogs={auditLogs} notifications={notifications} />}
      </main>
    </div>
  );
}
