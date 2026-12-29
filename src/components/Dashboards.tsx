import { useEffect, useState, FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Bell, CheckCircle2, Download, Plus, ShieldCheck, Store, Ticket, XCircle,
} from 'lucide-react';
import { apiFetch, downloadCsv } from '../api';
import { PassIdCard } from './PassIdCard';
import type { FestivalEvent, FestivalPass, NotificationItem, SiteSettings, StallRegistration, User } from '../types';

interface DashboardsProps {
  user: User;
  onToast: (msg: string, type?: 'success' | 'error') => void;
  onSettingsUpdated?: (s: SiteSettings) => void;
}

export function Dashboards({ user, onToast, onSettingsUpdated }: DashboardsProps) {
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [stalls, setStalls] = useState<StallRegistration[]>([]);
  const [passes, setPasses] = useState<FestivalPass[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [showHostForm, setShowHostForm] = useState(false);

  // Host Event form state
  const [evForm, setEvForm] = useState({
    title: '', tagline: '', category: 'Handloom & Textiles', description: '',
    city: user.city || '', state: user.state || 'Rajasthan', venue: '',
    startDate: '2027-03-20', endDate: '2027-03-22', totalStalls: '50',
    stallFee: '4500', passPrice: '199', imageUrl: '/images/event-textiles.jpg',
    heritageTheme: 'Swadeshi Heritage',
  });

  const loadData = async () => {
    try {
      const notifRes = await apiFetch<{ notifications: NotificationItem[] }>('/api/v1/notifications/mine');
      setNotifications(notifRes.notifications);

      if (user.role === 'CUSTOMER') {
        const passRes = await apiFetch<{ passes: FestivalPass[] }>('/api/v1/passes/mine');
        setPasses(passRes.passes);
      } else if (user.role === 'VENDOR') {
        const stallRes = await apiFetch<{ stalls: StallRegistration[] }>('/api/v1/stalls/mine');
        setStalls(stallRes.stalls);
        const passRes = await apiFetch<{ passes: FestivalPass[] }>('/api/v1/passes/mine');
        setPasses(passRes.passes);
      } else if (user.role === 'ORGANIZER') {
        const orgRes = await apiFetch('/api/v1/organizer/overview');
        setEvents(orgRes.events);
        setStalls(orgRes.stalls);
        setPasses(orgRes.passes);
      } else if (user.role === 'ADMIN') {
        const admRes = await apiFetch('/api/v1/admin/overview');
        setUsers(admRes.users);
        setEvents(admRes.events);
        setStalls(admRes.stalls);
        setPasses(admRes.passes);
        setNotifications(admRes.notifications);
        setSettings(admRes.settings);
      }
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id, user.role]);

  const handleHostEvent = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/events', {
        method: 'POST',
        body: JSON.stringify(evForm),
      });
      onToast('Festival published live on UtsavHaat!', 'success');
      setShowHostForm(false);
      loadData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleStallDecision = async (id: number, status: 'APPROVED' | 'REJECTED') => {
    try {
      await apiFetch(`/api/v1/stalls/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`Stall ${status.toLowerCase()} & email sent to vendor!`, 'success');
      loadData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const res = await apiFetch<{ settings: SiteSettings }>('/api/v1/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      onSettingsUpdated?.(res.settings);
      onToast('Site settings saved!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const chartData = events.map((ev) => ({
    name: ev.city,
    stalls: ev.booked_stalls ?? ev.approved_stalls ?? 0,
    passes: ev.passes_issued ?? 0,
  }));

  return (
    <section className="min-h-screen bg-jali pt-28 pb-24 px-6">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Header Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-royal-night p-6 sm:p-8 text-[#FBF6EC] border border-[#D4A037]/40 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4A037]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.25em] text-[#F4D06F]">
              <ShieldCheck className="h-3.5 w-3.5" /> {user.role} PORTAL
            </span>
            <h1 className="mt-2 font-display text-2xl sm:text-4xl text-brass-gradient">
              Namaste, {user.full_name}
            </h1>
            <p className="text-xs sm:text-sm text-[#FBF6EC]/70 mt-1">
              {user.organization_name || user.business_name || `${user.city}, ${user.state}`} · {user.email}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {(user.role === 'ORGANIZER' || user.role === 'ADMIN') && (
              <>
                <button
                  onClick={() => setShowHostForm((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#E85D04] to-[#FF8A00] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-lg"
                >
                  <Plus className="h-4 w-4" /> Host New Event
                </button>
                <button
                  onClick={() => downloadCsv('stalls')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D06F]/40 bg-white/5 px-4 py-2 text-xs font-bold text-[#F4D06F]"
                >
                  <Download className="h-3.5 w-3.5" /> Stalls CSV
                </button>
                <button
                  onClick={() => downloadCsv('passes')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D06F]/40 bg-white/5 px-4 py-2 text-xs font-bold text-[#F4D06F]"
                >
                  <Download className="h-3.5 w-3.5" /> Passes CSV
                </button>
                {user.role === 'ADMIN' && (
                  <button
                    onClick={() => downloadCsv('users')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D06F]/40 bg-white/5 px-4 py-2 text-xs font-bold text-[#F4D06F]"
                  >
                    <Download className="h-3.5 w-3.5" /> Users CSV
                  </button>
                )}
              </>
            )}
          </div>
        </motion.div>

        {/* Host Event Form */}
        {showHostForm && (
          <motion.form
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleHostEvent}
            className="rounded-3xl border-2 border-[#E85D04]/40 bg-white p-6 sm:p-8 shadow-xl space-y-4"
          >
            <h2 className="font-serif-editorial text-2xl font-bold text-[#171933]">Host a New Brand Festival</h2>
            <div className="grid sm:grid-cols-2 gap-3.5">
              <input required value={evForm.title} onChange={(e) => setEvForm({ ...evForm, title: e.target.value })} placeholder="Festival Title *" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <input value={evForm.tagline} onChange={(e) => setEvForm({ ...evForm, tagline: e.target.value })} placeholder="Short Tagline" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <select value={evForm.category} onChange={(e) => setEvForm({ ...evForm, category: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm">
                <option>Handloom & Textiles</option>
                <option>Pottery & Decor</option>
                <option>Spices & Wellness</option>
                <option>Eco & Bamboo</option>
                <option>Jewellery & Art</option>
                <option>Multi-Craft Festival</option>
              </select>
              <select value={evForm.imageUrl} onChange={(e) => setEvForm({ ...evForm, imageUrl: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm">
                <option value="/images/event-textiles.jpg">Handloom & Silk Theme</option>
                <option value="/images/event-pottery.jpg">Blue Pottery & Brass Theme</option>
                <option value="/images/event-spices.jpg">Spice & Ayurveda Theme</option>
                <option value="/images/event-bamboo.jpg">Bamboo & Eco Theme</option>
                <option value="/images/event-jewellery.jpg">Royal Jewellery Theme</option>
                <option value="/images/hero-courtyard.jpg">Grand Courtyard Theme</option>
              </select>
              <input required value={evForm.venue} onChange={(e) => setEvForm({ ...evForm, venue: e.target.value })} placeholder="Venue Name *" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input required value={evForm.city} onChange={(e) => setEvForm({ ...evForm, city: e.target.value })} placeholder="City *" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input required value={evForm.state} onChange={(e) => setEvForm({ ...evForm, state: e.target.value })} placeholder="State *" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
              </div>
              <input type="date" required value={evForm.startDate} onChange={(e) => setEvForm({ ...evForm, startDate: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <input type="date" required value={evForm.endDate} onChange={(e) => setEvForm({ ...evForm, endDate: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <input type="number" value={evForm.totalStalls} onChange={(e) => setEvForm({ ...evForm, totalStalls: e.target.value })} placeholder="Total Stalls" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input type="number" value={evForm.stallFee} onChange={(e) => setEvForm({ ...evForm, stallFee: e.target.value })} placeholder="Stall Fee (₹)" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input type="number" value={evForm.passPrice} onChange={(e) => setEvForm({ ...evForm, passPrice: e.target.value })} placeholder="Pass Price (₹)" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
              </div>
            </div>
            <textarea value={evForm.description} onChange={(e) => setEvForm({ ...evForm, description: e.target.value })} rows={3} placeholder="Describe the cultural highlights, live demos, and artisan categories..." className="w-full rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
            <div className="flex gap-3">
              <button className="rounded-full bg-[#171933] px-6 py-2.5 text-sm font-bold text-[#F4D06F]">Publish Festival</button>
              <button type="button" onClick={() => setShowHostForm(false)} className="rounded-full border border-[#171933]/20 px-6 py-2.5 text-sm font-bold">Cancel</button>
            </div>
          </motion.form>
        )}

        {/* Organizer / Admin Analytics */}
        {(user.role === 'ORGANIZER' || user.role === 'ADMIN') && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md">
              <h3 className="font-serif-editorial text-xl font-bold mb-4">Festival Stall & Pass Velocity</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#efe3c8" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="stalls" fill="#E85D04" radius={[8, 8, 0, 0]} name="Stalls" />
                    <Bar dataKey="passes" fill="#0D7A5F" radius={[8, 8, 0, 0]} name="Passes" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
              <div className="rounded-3xl bg-white border border-[#D4A037]/25 p-5 shadow-md">
                <div className="text-xs font-bold uppercase text-[#171933]/55">Active Events</div>
                <div className="font-display text-3xl text-[#171933] mt-1">{events.length}</div>
              </div>
              <div className="rounded-3xl bg-white border border-[#D4A037]/25 p-5 shadow-md">
                <div className="text-xs font-bold uppercase text-[#171933]/55">Stall Applications</div>
                <div className="font-display text-3xl text-[#E85D04] mt-1">{stalls.length}</div>
              </div>
              {user.role === 'ADMIN' && (
                <div className="rounded-3xl bg-white border border-[#D4A037]/25 p-5 shadow-md col-span-2 lg:col-span-1">
                  <div className="text-xs font-bold uppercase text-[#171933]/55">Registered Users</div>
                  <div className="font-display text-3xl text-[#0D7A5F] mt-1">{users.length}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Stall Management Table (Organizer / Admin / Vendor) */}
        {user.role !== 'CUSTOMER' && (
          <div className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md overflow-x-auto">
            <div className="flex items-center gap-2 mb-4">
              <Store className="h-5 w-5 text-[#E85D04]" />
              <h3 className="font-serif-editorial text-xl font-bold">
                {user.role === 'VENDOR' ? 'My Stall Applications' : 'Stall Approvals & Allocations'}
              </h3>
            </div>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#D4A037]/25 text-[11px] uppercase tracking-wider text-[#171933]/55">
                  <th className="py-2.5 pr-4">Stall / Brand</th>
                  <th className="py-2.5 pr-4">Festival</th>
                  <th className="py-2.5 pr-4">Space</th>
                  <th className="py-2.5 pr-4">Stall #</th>
                  <th className="py-2.5 pr-4">Status</th>
                  {(user.role === 'ORGANIZER' || user.role === 'ADMIN') && <th className="py-2.5">Action</th>}
                </tr>
              </thead>
              <tbody>
                {stalls.map((s) => (
                  <tr key={s.id} className="border-b border-[#F2E8D5]">
                    <td className="py-3 pr-4 font-bold">{s.stall_name}</td>
                    <td className="py-3 pr-4 text-xs text-[#171933]/75">{s.event_title}</td>
                    <td className="py-3 pr-4 text-xs">{s.space_size}</td>
                    <td className="py-3 pr-4 font-mono-code text-xs font-bold text-[#0D7A5F]">{s.stall_number || '—'}</td>
                    <td className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        s.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800'
                        : s.status === 'REJECTED' ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                      }`}>
                        {s.status}
                      </span>
                    </td>
                    {(user.role === 'ORGANIZER' || user.role === 'ADMIN') && (
                      <td className="py-3 flex gap-1.5">
                        <button
                          onClick={() => handleStallDecision(s.id, 'APPROVED')}
                          title="Approve Stall"
                          className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleStallDecision(s.id, 'REJECTED')}
                          title="Reject Stall"
                          className="rounded-lg bg-red-600 p-1.5 text-white hover:bg-red-700"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {stalls.length === 0 && (
                  <tr><td colSpan={6} className="py-6 text-center text-xs text-[#171933]/55">No stall registrations yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Customer QR Digital ID Card Vault */}
        {(user.role === 'CUSTOMER' || user.role === 'VENDOR') && (
          <div>
            <div className="flex items-center gap-2 mb-5">
              <Ticket className="h-5 w-5 text-[#0D7A5F]" />
              <h3 className="font-serif-editorial text-2xl font-bold">My Digital ID Card Passes ({passes.length})</h3>
            </div>
            {passes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#D4A037] bg-white/80 p-12 text-center text-sm text-[#171933]/65">
                You haven’t booked any festival passes yet. Browse Festivals to claim your holographic QR ID card!
              </div>
            ) : (
              <div className="grid gap-10 md:grid-cols-2 justify-items-center">
                {passes.map((p) => (
                  <PassIdCard key={p.id} pass={p} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Admin Site Settings */}
        {user.role === 'ADMIN' && settings && (
          <form onSubmit={handleSaveSettings} className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md space-y-4">
            <h3 className="font-serif-editorial text-xl font-bold">Brand & Social Media Settings</h3>
            <div className="grid sm:grid-cols-2 gap-3.5">
              <input value={settings.hero_badge || ''} onChange={(e) => setSettings({ ...settings, hero_badge: e.target.value })} placeholder="Hero Badge" className="rounded-xl border border-[#D4A037]/35 px-3.5 py-2 text-sm" />
              <input value={settings.support_email || ''} onChange={(e) => setSettings({ ...settings, support_email: e.target.value })} placeholder="Support Email" className="rounded-xl border border-[#D4A037]/35 px-3.5 py-2 text-sm" />
              <input value={settings.social_facebook || ''} onChange={(e) => setSettings({ ...settings, social_facebook: e.target.value })} placeholder="Facebook URL" className="rounded-xl border border-[#D4A037]/35 px-3.5 py-2 text-sm" />
              <input value={settings.social_instagram || ''} onChange={(e) => setSettings({ ...settings, social_instagram: e.target.value })} placeholder="Instagram URL" className="rounded-xl border border-[#D4A037]/35 px-3.5 py-2 text-sm" />
              <input value={settings.social_whatsapp || ''} onChange={(e) => setSettings({ ...settings, social_whatsapp: e.target.value })} placeholder="WhatsApp URL" className="rounded-xl border border-[#D4A037]/35 px-3.5 py-2 text-sm" />
              <input value={settings.social_x || ''} onChange={(e) => setSettings({ ...settings, social_x: e.target.value })} placeholder="X (Twitter) URL" className="rounded-xl border border-[#D4A037]/35 px-3.5 py-2 text-sm" />
            </div>
            <button className="rounded-full bg-[#171933] px-6 py-2.5 text-xs font-bold text-[#F4D06F]">Save Settings</button>
          </form>
        )}

        {/* Notification Inbox */}
        <div className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="h-5 w-5 text-[#E85D04]" />
            <h3 className="font-serif-editorial text-xl font-bold">Booking & OTP Notification Log</h3>
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-xl bg-[#FBF6EC] border border-[#D4A037]/20 p-3.5 text-xs">
                <div className="flex justify-between gap-2 font-bold">
                  <span>{n.subject}</span>
                  <span className="font-mono-code text-[10px] text-[#0D7A5F] shrink-0">{n.channel}</span>
                </div>
                <p className="text-[#171933]/70 mt-1">{n.body}</p>
              </div>
            ))}
            {notifications.length === 0 && <p className="text-xs text-[#171933]/55">No notifications logged yet.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
