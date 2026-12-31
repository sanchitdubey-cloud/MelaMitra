import { useState, type FormEvent } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { apiFetch, downloadCsv, type CsvExportType } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import type { AdminPermissionDef, AuditLogItem, NotificationItem, SiteSettings, User } from '../../types';

type ToastFn = (msg: string, type?: 'success' | 'error') => void;

export function AdminSettingsTab({
  settings,
  onSettingsChange,
  onSettingsUpdated,
  onReload,
  onToast,
}: {
  settings: SiteSettings;
  onSettingsChange: (s: SiteSettings) => void;
  onSettingsUpdated: (s: SiteSettings) => void;
  onReload: () => void;
  onToast: ToastFn;
}) {
  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ settings: SiteSettings }>('/api/v1/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      onSettingsChange(res.settings);
      onSettingsUpdated(res.settings);
      onToast('UI & visibility settings saved!', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handleResetSettings = async () => {
    try {
      const res = await apiFetch<{ settings: SiteSettings }>('/api/v1/admin/settings/reset', { method: 'POST' });
      onSettingsChange(res.settings);
      onSettingsUpdated(res.settings);
      onToast('Settings reset to defaults.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <form
      onSubmit={handleSaveSettings}
      className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl">UI &amp; Visibility Settings</h1>
        <button
          type="button"
          onClick={handleResetSettings}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#171933]/20 px-4 py-1.5 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
        </button>
      </div>

      <div className="grid gap-3 text-sm">
        {(['moderate_events', 'show_featured', 'show_stats'] as const).map((k, i) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={settings[k] === 'true'}
              onChange={(e) => onSettingsChange({ ...settings, [k]: String(e.target.checked) })}
            />{' '}
            {['Review events before publication', 'Show featured festivals', 'Show homepage statistics'][i]}
          </label>
        ))}
        <label>
          Platform announcement
          <input
            className="w-full rounded-xl border p-3"
            value={settings.announcement || ''}
            onChange={(e) => onSettingsChange({ ...settings, announcement: e.target.value })}
          />
        </label>
        <label>
          Categories, separated by commas. Use “Category / Subcategory” for a speciality.
          <textarea
            className="w-full rounded-xl border p-3"
            value={settings.categories || ''}
            onChange={(e) => onSettingsChange({ ...settings, categories: e.target.value })}
          />
        </label>
      </div>
      <label className="flex items-center justify-between rounded-2xl bg-[#FFF8E7] border-2 border-[#D4A037] p-4 cursor-pointer">
        <div>
          <div className="text-sm font-extrabold text-[#171933]">Allow Vendors to see Customer Count per Event</div>
          <div className="text-xs text-[#171933]/65">
            When OFF, the backend hides <code>passes_issued</code> from all Vendor portals.
          </div>
        </div>
        <input
          type="checkbox"
          checked={settings.allow_vendor_see_customer_count === 'true'}
          onChange={(e) =>
            onSettingsChange({ ...settings, allow_vendor_see_customer_count: e.target.checked ? 'true' : 'false' })
          }
          className="h-5 w-5 accent-[#E85D04]"
        />
      </label>

      <div className="grid sm:grid-cols-2 gap-3.5">
        {[
          'brand_name',
          'hero_badge',
          'hero_title',
          'hero_subtitle',
          'support_email',
          'social_facebook',
          'social_instagram',
          'social_whatsapp',
          'social_x',
        ].map((k) => (
          <div key={k}>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#171933]/55 mb-1">
              {k.replace(/_/g, ' ')}
            </label>
            <input
              value={settings[k] || ''}
              onChange={(e) => onSettingsChange({ ...settings, [k]: e.target.value })}
              className="w-full rounded-xl border border-[#D4A037]/40 px-3.5 py-2 text-sm"
            />
          </div>
        ))}
      </div>
      <button className="rounded-full bg-[#171933] px-7 py-2.5 text-xs font-bold text-[#F4D06F]">Save Settings</button>
    </form>
  );
}

export function AdminRolesTab({
  users,
  allPerms,
  onReload,
  onToast,
}: {
  users: User[];
  allPerms: AdminPermissionDef[];
  onReload: () => void;
  onToast: ToastFn;
}) {
  const [newAdmin, setNewAdmin] = useState({
    fullName: '',
    email: '',
    password: '',
    permissions: ['VIEW_OVERVIEW'] as string[],
  });
  const [promoteUserId, setPromoteUserId] = useState('');
  const admins = users.filter((u) => u.role === 'ADMIN');

  const handleCreateAdmin = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/admins', { method: 'POST', body: JSON.stringify(newAdmin) });
      setNewAdmin({ fullName: '', email: '', password: '', permissions: ['VIEW_OVERVIEW'] });
      onToast('Sub-admin created!', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handleToggleAdminPerm = async (admin: User, permKey: string) => {
    const current = admin.permissions || [];
    const next = current.includes(permKey) ? current.filter((p) => p !== permKey) : [...current, permKey];
    try {
      await apiFetch(`/api/v1/admin/admins/${admin.id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions: next }),
      });
      onToast('Permissions updated.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handlePromoteUser = async () => {
    if (!promoteUserId) return;
    try {
      await apiFetch('/api/v1/admin/admins/promote', {
        method: 'POST',
        body: JSON.stringify({ userId: Number(promoteUserId) }),
      });
      setPromoteUserId('');
      onToast('User promoted to Sub-Admin!', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Admins &amp; Granular Permissions</h1>
      <form
        onSubmit={handleCreateAdmin}
        className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 space-y-3 shadow-sm"
      >
        <h2 className="font-serif-editorial text-lg font-bold">Create Sub-Admin</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            required
            value={newAdmin.fullName}
            onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })}
            placeholder="Full Name"
            className="rounded-xl border px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            value={newAdmin.email}
            onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
            placeholder="Email"
            className="rounded-xl border px-3 py-2 text-sm"
          />
          <input
            required
            minLength={6}
            type="password"
            value={newAdmin.password}
            onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
            placeholder="Password"
            className="rounded-xl border px-3 py-2 text-sm"
          />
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
                    permissions: selected ? prev.permissions.filter((k) => k !== p.key) : [...prev.permissions, p.key],
                  }))
                }
                className={`rounded-full px-3 py-1 text-[10px] font-bold border transition ${
                  selected ? 'bg-[#0D7A5F] text-white border-[#0D7A5F]' : 'bg-white text-[#171933]/65 border-gray-300'
                }`}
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
          <select
            value={promoteUserId}
            onChange={(e) => setPromoteUserId(e.target.value)}
            className="flex-1 rounded-xl border px-3 py-2 text-sm"
          >
            <option value="">Select user...</option>
            {users
              .filter((u) => u.role !== 'ADMIN')
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.email})
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={handlePromoteUser}
            className="rounded-full bg-[#171933] px-5 py-2 text-xs font-bold text-[#F4D06F]"
          >
            Promote
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {admins.map((a) => (
          <div key={a.id} className="rounded-2xl bg-white border border-[#D4A037]/25 p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <div>
                <div className="font-bold">
                  {a.full_name}{' '}
                  <span className="text-[10px] rounded-full bg-[#D4A037]/20 px-2 py-0.5 text-[#7A5110]">
                    {a.admin_access_level}
                  </span>
                </div>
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
                    className={`rounded-full px-3 py-1 text-[10px] font-bold border transition ${
                      has ? 'bg-[#0D7A5F] text-white border-[#0D7A5F]' : 'bg-white text-[#171933]/60 border-gray-300'
                    }`}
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
  );
}

const EXPORT_TYPES: CsvExportType[] = ['events', 'users', 'stalls', 'passes', 'audit', 'notifications'];

export function AdminExportsTab() {
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">CSV Exports &amp; Logs</h1>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {EXPORT_TYPES.map((type) => (
          <button
            key={type}
            onClick={() => downloadCsv(type)}
            className="rounded-2xl bg-white border border-[#D4A037]/30 p-6 text-left shadow-sm hover:border-[#E85D04] transition"
          >
            <Download className="h-6 w-6 text-[#E85D04]" />
            <div className="mt-3 font-serif-editorial text-lg font-bold capitalize">{type}.csv</div>
            <div className="text-xs text-[#171933]/60 mt-1">
              {type === 'audit'
                ? 'Download admin audit logs'
                : type === 'notifications'
                  ? 'Download Brevo email outbox logs'
                  : `Download full ${type} manifest`}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function AdminAuditTab({
  auditLogs,
  notifications,
}: {
  auditLogs: AuditLogItem[];
  notifications: NotificationItem[];
}) {
  const [auditSearch, setAuditSearch] = useState('');
  const query = auditSearch.toLowerCase();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl">Audit Logs &amp; Email Outbox</h1>
        <div className="flex gap-2">
          <button
            onClick={() => downloadCsv('audit')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#171933] px-4 py-2 text-xs font-bold text-[#F4D06F]"
          >
            <Download className="h-3.5 w-3.5" /> Export Audit CSV
          </button>
          <button
            onClick={() => downloadCsv('notifications')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#E85D04] px-4 py-2 text-xs font-bold text-white"
          >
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
        {auditLogs
          .filter((l) => !query || `${l.action} ${l.details} ${l.actor_email}`.toLowerCase().includes(query))
          .map((l) => (
            <div key={l.id} className="border-b border-[#F2E8D5] pb-2 flex justify-between gap-3">
              <div>
                <strong className="text-[#E85D04]">{l.action}</strong> [{l.target_type}#{l.target_id}] — {l.details}
              </div>
              <div className="text-[#171933]/50 shrink-0">{l.actor_email}</div>
            </div>
          ))}
      </div>
      <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-5 shadow-sm max-h-72 overflow-y-auto space-y-2 text-xs">
        <h2 className="font-serif-editorial text-lg font-bold mb-2">Email Outbox (Brevo / Log)</h2>
        {notifications
          .filter((n) => !query || `${n.subject} ${n.recipient_email} ${n.status}`.toLowerCase().includes(query))
          .map((n) => (
            <div key={n.id} className="border-b border-[#F2E8D5] pb-2">
              <div className="font-bold flex justify-between">
                <span>{n.subject}</span>
                <span className="text-[#0D7A5F] font-mono-code text-[10px]">{n.channel}</span>
              </div>
              <div className="text-[#171933]/65">{n.recipient_email}</div>
            </div>
          ))}
      </div>
    </div>
  );
}
