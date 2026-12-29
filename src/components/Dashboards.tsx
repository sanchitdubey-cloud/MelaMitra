import { useEffect, useState, FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bell, CheckCircle2, Download, Edit3, Layout, Plus, ShieldCheck, Store, Ticket, XCircle } from 'lucide-react';
import { apiFetch, downloadCsv } from '../api';
import { PassIdCard } from './PassIdCard';
import { FloorLayoutView } from './FloorLayoutView';
import type { EventLayout, FestivalEvent, FestivalPass, NotificationItem, SiteSettings, StallRegistration, User } from '../types';

interface DashboardsProps {
  user: User;
  onToast: (msg: string, type?: 'success' | 'error') => void;
  onSettingsUpdated?: (s: SiteSettings) => void;
}

export function Dashboards({ user, onToast }: DashboardsProps) {
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [stalls, setStalls] = useState<StallRegistration[]>([]);
  const [passes, setPasses] = useState<FestivalPass[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showHostForm, setShowHostForm] = useState(false);

  // Organizer Edit Event + Layout Editor state
  const [editingEvent, setEditingEvent] = useState<FestivalEvent | null>(null);
  const [editSlots, setEditSlots] = useState(40);
  const [editFee, setEditFee] = useState(4500);
  const [editPassPrice, setEditPassPrice] = useState(199);
  const [editStatus, setEditStatus] = useState<FestivalEvent['status']>('OPEN');
  const [editLayout, setEditLayout] = useState<EventLayout | null>(null);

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
      } else if (user.role === 'ORGANIZER') {
        const orgRes = await apiFetch('/api/v1/organizer/overview');
        setEvents(orgRes.events);
        setStalls(orgRes.stalls);
        setPasses(orgRes.passes);
      }
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id, user.role]);

  const openEditor = (ev: FestivalEvent) => {
    setEditingEvent(ev);
    setEditSlots(ev.total_stalls);
    setEditFee(ev.stall_fee);
    setEditPassPrice(ev.pass_price);
    setEditStatus(ev.status);
    setEditLayout(
      ev.layout || {
        cols: 6,
        entryGate: 'Gate A — Main Arch',
        stageLabel: 'Main Folk Stage',
        zones: [
          { id: 'Z-A', name: 'Zone A — Crafts', color: '#E85D04', slots: 16 },
          { id: 'Z-B', name: 'Zone B — Handloom', color: '#C9184A', slots: 14 },
          { id: 'Z-C', name: 'Zone C — Eco & Spice', color: '#0D7A5F', slots: 10 },
        ],
        notes: '',
      }
    );
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    try {
      await apiFetch(`/api/v1/events/${editingEvent.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          totalStalls: Number(editSlots),
          stallFee: Number(editFee),
          passPrice: Number(editPassPrice),
          status: editStatus,
          layout: editLayout,
        }),
      });
      onToast('Event slots & floor layout updated live for Customers & Vendors!', 'success');
      setEditingEvent(null);
      loadData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleHostEvent = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/events', { method: 'POST', body: JSON.stringify(evForm) });
      onToast('Festival published live on MelaMitra!', 'success');
      setShowHostForm(false);
      loadData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleStallDecision = async (id: number, status: 'APPROVED' | 'REJECTED' | 'REVOKED') => {
    try {
      await apiFetch(`/api/v1/stalls/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      onToast(`Stall permission ${status.toLowerCase()} & vendor notified!`, 'success');
      loadData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const chartData = events.map((ev) => ({
    name: ev.city,
    stalls: ev.approved_stalls ?? 0,
    passes: ev.passes_issued ?? 0,
  }));

  return (
    <section className="min-h-screen bg-jali pt-28 pb-24 px-6">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Role Header */}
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
          {user.role === 'ORGANIZER' && (
            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => setShowHostForm((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#E85D04] to-[#FF8A00] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-lg"
              >
                <Plus className="h-4 w-4" /> Host New Event
              </button>
              <button onClick={() => downloadCsv('stalls')} className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D06F]/40 bg-white/5 px-4 py-2 text-xs font-bold text-[#F4D06F]">
                <Download className="h-3.5 w-3.5" /> My Stalls CSV
              </button>
              <button onClick={() => downloadCsv('passes')} className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D06F]/40 bg-white/5 px-4 py-2 text-xs font-bold text-[#F4D06F]">
                <Download className="h-3.5 w-3.5" /> My Passes CSV
              </button>
            </div>
          )}
        </motion.div>

        {/* ORGANIZER ONLY: Host New Event */}
        {user.role === 'ORGANIZER' && showHostForm && (
          <motion.form initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} onSubmit={handleHostEvent} className="rounded-3xl border-2 border-[#E85D04]/40 bg-white p-6 sm:p-8 shadow-xl space-y-4">
            <h2 className="font-serif-editorial text-2xl font-bold text-[#171933]">Host a New Brand Festival</h2>
            <div className="grid sm:grid-cols-2 gap-3.5">
              <input required value={evForm.title} onChange={(e) => setEvForm({ ...evForm, title: e.target.value })} placeholder="Festival Title *" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <input value={evForm.tagline} onChange={(e) => setEvForm({ ...evForm, tagline: e.target.value })} placeholder="Short Tagline" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <select value={evForm.category} onChange={(e) => setEvForm({ ...evForm, category: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm">
                <option>Handloom & Textiles</option><option>Pottery & Decor</option><option>Spices & Wellness</option>
                <option>Eco & Bamboo</option><option>Jewellery & Art</option><option>Multi-Craft Festival</option>
              </select>
              <select value={evForm.imageUrl} onChange={(e) => setEvForm({ ...evForm, imageUrl: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm">
                <option value="/images/event-textiles.jpg">Handloom & Silk Theme</option>
                <option value="/images/event-pottery.jpg">Blue Pottery & Brass Theme</option>
                <option value="/images/event-spices.jpg">Spice & Ayurveda Theme</option>
                <option value="/images/event-bamboo.jpg">Bamboo & Eco Theme</option>
                <option value="/images/event-jewellery.jpg">Royal Jewellery Theme</option>
                <option value="/images/melamitra-hero.jpg">Grand Courtyard Theme</option>
              </select>
              <input required value={evForm.venue} onChange={(e) => setEvForm({ ...evForm, venue: e.target.value })} placeholder="Venue Name *" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input required value={evForm.city} onChange={(e) => setEvForm({ ...evForm, city: e.target.value })} placeholder="City *" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input required value={evForm.state} onChange={(e) => setEvForm({ ...evForm, state: e.target.value })} placeholder="State *" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
              </div>
              <input type="date" required value={evForm.startDate} onChange={(e) => setEvForm({ ...evForm, startDate: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <input type="date" required value={evForm.endDate} onChange={(e) => setEvForm({ ...evForm, endDate: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <input type="number" value={evForm.totalStalls} onChange={(e) => setEvForm({ ...evForm, totalStalls: e.target.value })} placeholder="Total Slots" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input type="number" value={evForm.stallFee} onChange={(e) => setEvForm({ ...evForm, stallFee: e.target.value })} placeholder="Stall Fee (₹)" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input type="number" value={evForm.passPrice} onChange={(e) => setEvForm({ ...evForm, passPrice: e.target.value })} placeholder="Pass Price (₹)" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
              </div>
            </div>
            <textarea value={evForm.description} onChange={(e) => setEvForm({ ...evForm, description: e.target.value })} rows={3} placeholder="Describe the festival highlights..." className="w-full rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
            <div className="flex gap-3">
              <button className="rounded-full bg-[#171933] px-6 py-2.5 text-sm font-bold text-[#F4D06F]">Publish Festival</button>
              <button type="button" onClick={() => setShowHostForm(false)} className="rounded-full border px-6 py-2.5 text-sm font-bold">Cancel</button>
            </div>
          </motion.form>
        )}

        {/* ORGANIZER ONLY: My Hosted Events + Edit Slots & Live Floor Layout */}
        {user.role === 'ORGANIZER' && (
          <>
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md">
                <h3 className="font-serif-editorial text-xl font-bold mb-4">My Hosted Festivals ({events.length})</h3>
                <div className="space-y-3">
                  {events.map((ev) => (
                    <div key={ev.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#D4A037]/25 bg-[#FBF6EC] p-4">
                      <div>
                        <div className="font-bold text-[#171933]">{ev.title}</div>
                        <div className="text-xs text-[#171933]/65">
                          {ev.city}, {ev.state} · Slots: <strong>{ev.approved_stalls || 0}/{ev.total_stalls}</strong> · Passes: <strong>{ev.passes_issued || 0}</strong> · <span className="font-bold text-[#0D7A5F]">{ev.status}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => openEditor(ev)}
                        className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full bg-[#171933] px-4 py-2 text-xs font-bold text-[#F4D06F] hover:bg-[#E85D04] hover:text-white transition"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit Slots &amp; Layout
                      </button>
                    </div>
                  ))}
                  {events.length === 0 && <p className="text-xs text-[#171933]/60">You have not hosted any events yet.</p>}
                </div>
              </div>
              <div className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md">
                <h3 className="font-serif-editorial text-lg font-bold mb-3">My Event Velocity</h3>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#efe3c8" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="stalls" fill="#E85D04" radius={[6, 6, 0, 0]} name="Stalls" />
                      <Bar dataKey="passes" fill="#0D7A5F" radius={[6, 6, 0, 0]} name="Passes" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Live Layout & Slot Editor */}
            {editingEvent && editLayout && (
              <form onSubmit={handleSaveEdit} className="rounded-3xl border-2 border-[#0D7A5F] bg-white p-6 sm:p-8 shadow-xl space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif-editorial text-2xl font-bold inline-flex items-center gap-2">
                    <Layout className="h-5 w-5 text-[#0D7A5F]" /> Editing: {editingEvent.title}
                  </h3>
                  <button type="button" onClick={() => setEditingEvent(null)} className="text-xs font-bold text-[#171933]/60 hover:text-red-600">Close</button>
                </div>

                <div className="grid sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#171933]/60">Total Stall Slots</label>
                    <input type="number" min={1} value={editSlots} onChange={(e) => setEditSlots(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#171933]/60">Stall Fee (₹)</label>
                    <input type="number" value={editFee} onChange={(e) => setEditFee(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#171933]/60">Pass Price (₹)</label>
                    <input type="number" value={editPassPrice} onChange={(e) => setEditPassPrice(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#171933]/60">Event Status</label>
                    <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as FestivalEvent['status'])} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm">
                      <option>OPEN</option><option>UPCOMING</option><option>COMPLETED</option><option>CANCELLED</option>
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <input value={editLayout.stageLabel} onChange={(e) => setEditLayout({ ...editLayout, stageLabel: e.target.value })} placeholder="Stage Label" className="rounded-xl border px-3 py-2 text-sm" />
                  <input value={editLayout.entryGate} onChange={(e) => setEditLayout({ ...editLayout, entryGate: e.target.value })} placeholder="Entry Gate Label" className="rounded-xl border px-3 py-2 text-sm" />
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#171933]/60">Floor Zones (reflected live on Customer &amp; Vendor portals)</div>
                  {editLayout.zones.map((z, idx) => (
                    <div key={z.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={z.name}
                        onChange={(e) => {
                          const zones = [...editLayout.zones];
                          zones[idx] = { ...zones[idx], name: e.target.value };
                          setEditLayout({ ...editLayout, zones });
                        }}
                        className="col-span-7 rounded-lg border px-3 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        value={z.slots}
                        onChange={(e) => {
                          const zones = [...editLayout.zones];
                          zones[idx] = { ...zones[idx], slots: Number(e.target.value) };
                          setEditLayout({ ...editLayout, zones });
                        }}
                        className="col-span-3 rounded-lg border px-3 py-1.5 text-xs"
                      />
                      <input
                        type="color"
                        value={z.color}
                        onChange={(e) => {
                          const zones = [...editLayout.zones];
                          zones[idx] = { ...zones[idx], color: e.target.value };
                          setEditLayout({ ...editLayout, zones });
                        }}
                        className="col-span-2 h-8 w-full rounded cursor-pointer"
                      />
                    </div>
                  ))}
                  <input
                    value={editLayout.notes}
                    onChange={(e) => setEditLayout({ ...editLayout, notes: e.target.value })}
                    placeholder="Layout note visible to customers & vendors..."
                    className="w-full rounded-xl border px-3 py-2 text-xs"
                  />
                </div>

                <FloorLayoutView layout={editLayout} totalStalls={editSlots} />

                <button className="rounded-full bg-[#0D7A5F] px-7 py-2.5 text-sm font-extrabold text-white shadow-lg">
                  Save Slots &amp; Publish Live Layout
                </button>
              </form>
            )}
          </>
        )}

        {/* Stall Table: Organizer (manage/revoke own events) OR Vendor (view own stalls only) */}
        {(user.role === 'ORGANIZER' || user.role === 'VENDOR') && (
          <div className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md overflow-x-auto">
            <div className="flex items-center gap-2 mb-4">
              <Store className="h-5 w-5 text-[#E85D04]" />
              <h3 className="font-serif-editorial text-xl font-bold">
                {user.role === 'VENDOR' ? 'My Booked Stalls' : 'Stall Permissions (Approve / Revoke / Reject)'}
              </h3>
            </div>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#D4A037]/25 text-[11px] uppercase tracking-wider text-[#171933]/55">
                  <th className="py-2.5 pr-4">Stall / Brand</th>
                  <th className="py-2.5 pr-4">Festival</th>
                  <th className="py-2.5 pr-4">Stall #</th>
                  <th className="py-2.5 pr-4">Status</th>
                  {user.role === 'ORGANIZER' && <th className="py-2.5">Permissions</th>}
                </tr>
              </thead>
              <tbody>
                {stalls.map((s) => (
                  <tr key={s.id} className="border-b border-[#F2E8D5]">
                    <td className="py-3 pr-4 font-bold">{s.stall_name}</td>
                    <td className="py-3 pr-4 text-xs text-[#171933]/75">{s.event_title}</td>
                    <td className="py-3 pr-4 font-mono-code text-xs font-bold text-[#0D7A5F]">{s.stall_number || '—'}</td>
                    <td className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        s.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800'
                        : s.status === 'REVOKED' ? 'bg-amber-100 text-amber-800'
                        : s.status === 'REJECTED' ? 'bg-red-100 text-red-700'
                        : 'bg-sky-100 text-sky-800'
                      }`}>{s.status}</span>
                    </td>
                    {user.role === 'ORGANIZER' && (
                      <td className="py-3 flex flex-wrap gap-1.5">
                        <button onClick={() => handleStallDecision(s.id, 'APPROVED')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white"><CheckCircle2 className="h-3 w-3" /> Approve</button>
                        <button onClick={() => handleStallDecision(s.id, 'REVOKED')} className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-bold text-white">Revoke</button>
                        <button onClick={() => handleStallDecision(s.id, 'REJECTED')} className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white"><XCircle className="h-3 w-3" /> Reject</button>
                      </td>
                    )}
                  </tr>
                ))}
                {stalls.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-xs text-[#171933]/55">No stall records yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {/* CUSTOMER ONLY: My QR Passes */}
        {user.role === 'CUSTOMER' && (
          <div>
            <div className="flex items-center gap-2 mb-5">
              <Ticket className="h-5 w-5 text-[#0D7A5F]" />
              <h3 className="font-serif-editorial text-2xl font-bold">My Digital ID Card Passes ({passes.length})</h3>
            </div>
            {passes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#D4A037] bg-white/80 p-12 text-center text-sm text-[#171933]/65">
                You haven’t booked any festival passes yet. Browse Festivals to see coming vendors &amp; book your QR ID card!
              </div>
            ) : (
              <div className="grid gap-10 md:grid-cols-2 justify-items-center">
                {passes.map((p) => <PassIdCard key={p.id} pass={p} />)}
              </div>
            )}
          </div>
        )}

        {/* Notification Inbox */}
        <div className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="h-5 w-5 text-[#E85D04]" />
            <h3 className="font-serif-editorial text-xl font-bold">My Notifications</h3>
          </div>
          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-xl bg-[#FBF6EC] border border-[#D4A037]/20 p-3.5 text-xs">
                <div className="flex justify-between gap-2 font-bold">
                  <span>{n.subject}</span>
                  <span className="font-mono-code text-[10px] text-[#0D7A5F] shrink-0">{n.channel}</span>
                </div>
                <p className="text-[#171933]/70 mt-1">{n.body}</p>
              </div>
            ))}
            {notifications.length === 0 && <p className="text-xs text-[#171933]/55">No notifications yet.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
