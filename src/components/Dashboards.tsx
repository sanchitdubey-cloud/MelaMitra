import { useEffect, useRef, useState, FormEvent, ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bell, CheckCircle2, Copy, Download, Edit3, ExternalLink, Image as ImageIcon, Layers, Layout, Plus, ShieldCheck, Store, Ticket, Trash2, XCircle } from 'lucide-react';
import { apiFetch, downloadCsv } from '../api';
import { PassIdCard } from './PassIdCard';
import { FloorLayoutView } from './FloorLayoutView';
import { PincodeFields } from './PincodeFields';
import type { EventLayout, FestivalEvent, FestivalPass, NotificationItem, SiteSettings, StallRegistration, User } from '../types';

import { CollectionPanel } from './Community';
interface DashboardsProps {
  user: User;
  onToast: (msg: string, type?: 'success' | 'error') => void;
  onSettingsUpdated?: (s: SiteSettings) => void;
  scrollToNotifs?: number;
  onCountsChange?: (entityCount: number, notifCount: number) => void;
}

const FLOOR_COLORS = ['#E85D04', '#0D7A5F', '#C9184A', '#3B82F6', '#D4A037', '#7C3AED'];

function BannerHelperNote() {
  return (
    <div className="rounded-xl border border-[#D4A037]/40 bg-[#FFF8E7] p-3 text-[11px] text-[#171933]/85 space-y-1.5">
      <div>
        <strong>Recommended Banner Dimensions:</strong> <span className="font-mono-code font-bold text-[#E85D04]">1600 × 900 px</span> (16:9 widescreen · JPG/PNG/WebP · max 2 MB)
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-[#171933]/65">Free tools to resize / compress:</span>
        <a href="https://squoosh.app" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-white border border-[#D4A037]/40 px-2.5 py-0.5 font-bold text-[#0D7A5F] hover:bg-[#0D7A5F] hover:text-white transition">
          Squoosh <ExternalLink className="h-2.5 w-2.5" />
        </a>
        <a href="https://www.iloveimg.com/resize-image" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-white border border-[#D4A037]/40 px-2.5 py-0.5 font-bold text-[#E85D04] hover:bg-[#E85D04] hover:text-white transition">
          iLoveIMG Resize <ExternalLink className="h-2.5 w-2.5" />
        </a>
        <a href="https://www.canva.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-white border border-[#D4A037]/40 px-2.5 py-0.5 font-bold text-[#7C3AED] hover:bg-[#7C3AED] hover:text-white transition">
          Canva Free <ExternalLink className="h-2.5 w-2.5" />
        </a>
      </div>
    </div>
  );
}

export function Dashboards({ user, onToast, scrollToNotifs = 0, onCountsChange }: DashboardsProps) {
  const hostFormRef = useRef<HTMLFormElement | null>(null);
  const editFormRef = useRef<HTMLFormElement | null>(null);
  const vendorLayoutRef = useRef<HTMLDivElement | null>(null);
  const passLayoutRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const notifSectionRef = useRef<HTMLDivElement | null>(null);

  const smoothScrollTo = (el: HTMLElement | null) => {
    if (!el) return;
    setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
  };
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [stalls, setStalls] = useState<StallRegistration[]>([]);
  const [passes, setPasses] = useState<FestivalPass[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showHostForm, setShowHostForm] = useState(false);

  // Track which Customer pass / Vendor stall layout preview is expanded
  const [openPassLayoutId, setOpenPassLayoutId] = useState<number | null>(null);
  const [openStallLayoutId, setOpenStallLayoutId] = useState<number | null>(null);

  // Reject confirmation modal state (requires reason sent to vendor)
  const [rejectTarget, setRejectTarget] = useState<StallRegistration | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Organizer Edit Event + Multi-Floor Layout Editor state
  const [editingEvent, setEditingEvent] = useState<FestivalEvent | null>(null);
  const [editPincode, setEditPincode] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('Rajasthan');
  const [editVenue, setEditVenue] = useState('');
  const [editFee, setEditFee] = useState(4500);
  const [editPassPrice, setEditPassPrice] = useState(199);
  const [editStatus, setEditStatus] = useState<FestivalEvent['status']>('OPEN');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editLayout, setEditLayout] = useState<EventLayout | null>(null);

  const [evForm, setEvForm] = useState({
    title: '', tagline: '', category: 'Handloom & Textiles', description: '',
    pincode: '', city: user.city || '', state: user.state || 'Rajasthan', venue: '',
    startDate: '', endDate: '', totalStalls: '50',
    stallFee: '4500', passPrice: '199', imageUrl: '/images/event-textiles.jpg',
    heritageTheme: 'Swadeshi Heritage',
  });

  const loadData = async () => {
    try {
      const notifRes = await apiFetch<{ notifications: NotificationItem[]; unread:number }>('/api/v1/notifications/mine');
      setNotifications(notifRes.notifications);
      const nCount = notifRes.unread;

      if (user.role === 'CUSTOMER') {
        const passRes = await apiFetch<{ passes: FestivalPass[] }>('/api/v1/passes/mine');
        setPasses(passRes.passes);
        onCountsChange?.(passRes.passes.filter(p=>p.status==='ACTIVE').length, nCount);
      } else if (user.role === 'VENDOR') {
        const stallRes = await apiFetch<{ stalls: StallRegistration[] }>('/api/v1/stalls/mine');
        setStalls(stallRes.stalls);
        onCountsChange?.(stallRes.stalls.filter(s=>['PENDING','APPROVED'].includes(s.status)).length, nCount);
      } else if (user.role === 'ORGANIZER') {
        const orgRes = await apiFetch('/api/v1/organizer/overview');
        setEvents(orgRes.events);
        setStalls(orgRes.stalls);
        setPasses(orgRes.passes);
        onCountsChange?.(orgRes.events.filter((e:FestivalEvent)=>e.visibility!=='ARCHIVED').length, nCount);
      }
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id, user.role]);

  useEffect(() => {
    if (scrollToNotifs > 0) smoothScrollTo(notifSectionRef.current);
  }, [scrollToNotifs]);

  const handleFileToDataUrl = (e: ChangeEvent<HTMLInputElement>, onDone: (dataUrl: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.2 * 1024 * 1024) {
      onToast('Image is larger than 2 MB. Please compress it with Squoosh or iLoveIMG first!', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onDone(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const openEditor = (ev: FestivalEvent) => {
    setEditingEvent(ev);
    setEditPincode('');
    setEditCity(ev.city);
    setEditState(ev.state);
    setEditVenue(ev.venue);
    setEditFee(ev.stall_fee);
    setEditPassPrice(ev.pass_price);
    setEditStatus(ev.status);
    setEditImageUrl(ev.image_url);
    const floors = ev.layout?.floors?.length
      ? ev.layout.floors
      : [{ id: 'F-1', name: 'Ground Floor — Main Courtyard', color: '#E85D04', stalls: Math.max(1, ev.total_stalls) }];
    setEditLayout({
      cols: ev.layout?.cols || 6,
      entryGate: ev.layout?.entryGate || 'Gate A — Main Arch',
      stageLabel: ev.layout?.stageLabel || 'Main Cultural Stage',
      floors,
      notes: ev.layout?.notes || '',
    });
    smoothScrollTo(editFormRef.current);
  };

  const addFloor = () => {
    if (!editLayout) return;
    const nextIdx = editLayout.floors.length + 1;
    setEditLayout({
      ...editLayout,
      floors: [
        ...editLayout.floors,
        {
          id: `F-${Date.now()}`,
          name: `Floor ${nextIdx} — Artisan Gallery`,
          color: FLOOR_COLORS[(nextIdx - 1) % FLOOR_COLORS.length],
          stalls: 10,
        },
      ],
    });
  };

  const removeFloor = (idx: number) => {
    if (!editLayout || editLayout.floors.length <= 1) return; // Enforce min 1 floor!
    setEditLayout({
      ...editLayout,
      floors: editLayout.floors.filter((_, i) => i !== idx),
    });
  };

  const totalEditStalls = editLayout
    ? editLayout.floors.reduce((sum, f) => sum + Math.max(1, Number(f.stalls || 1)), 0)
    : 1;

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editLayout) return;
    try {
      await apiFetch(`/api/v1/events/${editingEvent.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editingEvent.title, category: editingEvent.category, description: editingEvent.description,
          startDate: editingEvent.start_date, endDate: editingEvent.end_date,
          publish: (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'publish',
          venue: editVenue,
          city: editCity,
          state: editState,
          latitude: editingEvent.latitude, longitude: editingEvent.longitude,
          publishAt: editingEvent.publish_at || null, setup_time: editingEvent.setup_time,
          teardown_time: editingEvent.teardown_time, deadline: editingEvent.deadline,
          categoryCap: editingEvent.category_cap,
          totalStalls: totalEditStalls,
          stallFee: Number(editFee),
          passPrice: Number(editPassPrice),
          status: editStatus,
          imageUrl: editImageUrl,
          layout: editLayout,
        }),
      });
      onToast('Festival updated.', 'success');
      setEditingEvent(null);
      loadData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleHostEvent = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/events', { method: 'POST', body: JSON.stringify({ ...evForm, draft: (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'draft' }) });
      onToast('Festival saved.', 'success');
      setShowHostForm(false);
      loadData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const [choices,setChoices] = useState<Record<number,string>>({});
  const [applicationFilter,setApplicationFilter] = useState('');
  const [powerOnly,setPowerOnly] = useState(false);
  const previousEditions=new Map(events.map(event=>[event.id,event]));
  const handleStallDecision = async (id: number, status: 'APPROVED' | 'REJECTED' | 'REVOKED' | 'PENDING', reason?: string, stage?: string) => {
    try {
      await apiFetch(`/api/v1/stalls/${id}`, { method: 'PATCH', body: JSON.stringify({ status, reason, stage, stallNumber: choices[id] }) });
      setChoices({});
      onToast(`Decision saved · ${stage || status}`, 'success');
      loadData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const confirmRejectStall = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      onToast('Please enter a reason for rejecting this stall.', 'error');
      return;
    }
    await handleStallDecision(rejectTarget.id, 'REJECTED', rejectReason.trim());
    setRejectTarget(null);
    setRejectReason('');
  };

  const outreach=async (id:number,kind:string)=>{
    const returning=kind==='returning';
    if(returning && !confirm('Invite up to 100 approved exhibitors from the prior edition? Vendors who already applied or received an invite will be skipped.')) return;
    const message=returning ? 'Invitation' : prompt(kind==='invite'?'Registered vendor emails, separated by commas':'Message for all participants');
    if(!message?.trim())return;
    try{
      const d=await apiFetch('/api/v1/events/'+id+'/outreach',{method:'POST',body:JSON.stringify({kind,message,emails:message.split(',')})});
      if (returning || kind==='invite') {
        onToast(d.invited+' new invitations');
        await loadData();
      } else onToast('Update sent');
    }catch(e:any){onToast(e.message,'error');}
  };
  const [catalog,setCatalog]=useState<string[]>([]);
  useEffect(()=>{apiFetch('/api/v1/settings').then(d=>setCatalog(d.settings.categories?.split(',').map((x:string)=>x.trim()).filter(Boolean)||[])).catch(()=>{});},[]);
  const staff = async (id:number,remove:boolean) => {
    const email = prompt('Email of another registered organizer for gate duty');
    if (!email) return;
    try {
      await apiFetch('/api/v1/events/'+id+'/staff',{method:'POST',body:JSON.stringify({email,remove})});
      onToast(remove?'Gate access removed':'Gate staff added');
    } catch (e:any) {onToast(e.message,'error');}
  };
  const handleDuplicateEvent = async (id: number) => {
    try {
      await apiFetch(`/api/v1/events/${id}/duplicate`, { method: 'POST' });
      onToast('Private draft created. Choose new dates before publishing.', 'success');
      loadData();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleDeleteEvent = async (id: number) => {
    if (!confirm('Archive this festival? Records will be kept and the festival will become read only.')) return;
    try {
      await apiFetch(`/api/v1/events/${id}`, { method: 'DELETE' });
      onToast('Event archived.', 'success');
      loadData();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleWithdrawStall = async (id: number) => {
    try {
      await apiFetch(`/api/v1/stalls/${id}`, { method: 'DELETE' });
      onToast('Pending stall application withdrawn.', 'success');
      loadData();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const handleCancelPass = async (id: number) => {
    try {
      await apiFetch(`/api/v1/passes/${id}/cancel`, { method: 'PATCH' });
      onToast('Pass cancelled.', 'success');
      loadData();
    } catch (err: any) { onToast(err.message, 'error'); }
  };

  const chartData = events.map((ev) => ({
    name: ev.title,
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
                onClick={() => {
                  setShowHostForm((v) => {
                    const next = !v;
                    if (next) smoothScrollTo(hostFormRef.current);
                    return next;
                  });
                }}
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

        <CollectionPanel user={user} toast={onToast}/>
        {/* ORGANIZER ONLY: Host New Event */}
        {user.role === 'ORGANIZER' && showHostForm && (
          <motion.form ref={hostFormRef} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} onSubmit={handleHostEvent} className="scroll-mt-24 rounded-3xl border-2 border-[#E85D04]/40 bg-white p-6 sm:p-8 shadow-xl space-y-4">
            <h2 className="font-serif-editorial text-2xl font-bold text-[#171933]">Host a New Brand Festival</h2>
            <div className="grid sm:grid-cols-2 gap-3.5">
              <input required value={evForm.title} onChange={(e) => setEvForm({ ...evForm, title: e.target.value })} placeholder="Festival Title *" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <input value={evForm.tagline} onChange={(e) => setEvForm({ ...evForm, tagline: e.target.value })} placeholder="Short Tagline" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <select value={evForm.category} onChange={(e) => setEvForm({ ...evForm, category: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm">
                {Array.from(new Set([...catalog,evForm.category])).map(c=><option key={c}>{c}</option>)}
              </select>
              <input required value={evForm.venue} onChange={(e) => setEvForm({ ...evForm, venue: e.target.value })} placeholder="Venue Name *" className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
              <div className="sm:col-span-2">
                <PincodeFields
                  pincode={evForm.pincode}
                  city={evForm.city}
                  state={evForm.state}
                  onPincodeChange={(pincode) => setEvForm((prev) => ({ ...prev, pincode }))}
                  onCityChange={(city) => setEvForm((prev) => ({ ...prev, city }))}
                  onStateChange={(state) => setEvForm((prev) => ({ ...prev, state }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" required value={evForm.startDate} onChange={(e) => setEvForm({ ...evForm, startDate: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input type="date" required value={evForm.endDate} onChange={(e) => setEvForm({ ...evForm, endDate: e.target.value })} className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
              </div>
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <input type="number" min={1} value={evForm.totalStalls} onChange={(e) => setEvForm({ ...evForm, totalStalls: e.target.value })} placeholder="Total Slots" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input type="number" value={evForm.stallFee} onChange={(e) => setEvForm({ ...evForm, stallFee: e.target.value })} placeholder="Stall Fee (₹)" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
                <input type="number" value={evForm.passPrice} onChange={(e) => setEvForm({ ...evForm, passPrice: e.target.value })} placeholder="Pass Price (₹)" className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm" />
              </div>
            </div>

            {/* Event Banner Upload + Dimensions & Free Resize Tools */}
            <div className="space-y-2.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[#171933]/70 inline-flex items-center gap-1.5">
                <ImageIcon className="h-4 w-4 text-[#E85D04]" /> Event Banner &amp; Cover Photo
              </label>
              <div className="grid sm:grid-cols-2 gap-3">
                <input value={evForm.imageUrl} onChange={(e) => setEvForm({ ...evForm, imageUrl: e.target.value })} placeholder="Paste image URL or upload below" className="rounded-xl border border-[#D4A037]/40 px-3.5 py-2 text-sm" />
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleFileToDataUrl(e, (url) => setEvForm({ ...evForm, imageUrl: url }))} className="rounded-xl border border-dashed border-[#D4A037] px-3 py-1.5 text-xs bg-[#FBF6EC]" />
              </div>
              <BannerHelperNote />
            </div>

            <textarea value={evForm.description} onChange={(e) => setEvForm({ ...evForm, description: e.target.value })} rows={3} placeholder="Describe the festival highlights..." className="w-full rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm" />
            <div className="flex gap-3">
              <button className="rounded-full bg-[#171933] px-6 py-2.5 text-sm font-bold text-[#F4D06F]">Publish Festival</button>
              <button value="draft" className="rounded-full border px-4 text-sm font-bold">Save private draft</button>
              <button type="button" onClick={() => setShowHostForm(false)} className="rounded-full border px-6 py-2.5 text-sm font-bold">Cancel</button>
            </div>
          </motion.form>
        )}

        {/* ORGANIZER ONLY: My Hosted Events + Edit Multi-Floor Layout & Banner */}
        {user.role === 'ORGANIZER' && (
          <>
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md">
                <h3 className="font-serif-editorial text-xl font-bold mb-4">My Hosted Festivals ({events.length})</h3>
                <div className="space-y-3">
                  {events.map((ev) => {
                    const previous = ev.previous_event_id ? previousEditions.get(ev.previous_event_id) : undefined;
                    const total = previous?.approved_stalls || 0;
                    const returning = ev.returning_vendors || 0;
                    return (
                    <div key={ev.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#D4A037]/25 bg-[#FBF6EC] p-4">
                      <div>
                        {ev.visibility==='PUBLIC' && ['OPEN','UPCOMING'].includes(ev.status) && ev.end_date>=new Date(Date.now()+330*60000).toISOString().slice(0,10) && <div className="mb-2 flex flex-wrap gap-3 text-xs font-bold text-emerald-800">
                          <button onClick={()=>outreach(ev.id,'invite')}>Invite vendors</button>
                          {!!ev.previous_event_id && <button onClick={()=>outreach(ev.id,'returning')}>Invite previous exhibitors</button>}
                          <button onClick={()=>outreach(ev.id,'notice')}>Announce</button>
                          <button onClick={()=>outreach(ev.id,'urgent')} className="text-red-800">Urgent update</button>
                        </div>}
                        {!!ev.invited && <p className="mb-1 text-xs">{ev.invited_applied} of {ev.invited} invited makers applied</p>}
                        {!!ev.inventory_review && <p className="text-sm text-red-700">Review existing stall assignments, then save the floor layout to reopen applications.</p>}
                        <div className="font-bold text-[#171933]">{ev.title}</div>
                        <div className="text-xs text-[#171933]/65">
                          {ev.visibility} · {ev.status} · {ev.start_date} · {ev.city}, {ev.state} · Floors: <strong>{ev.layout?.floors?.length || 1}</strong> · Stalls: <strong>{ev.approved_stalls || 0}/{ev.total_stalls}</strong> · Passes: <strong>{ev.passes_issued || 0}</strong> · Admitted: <strong>{ev.arrivals || 0}</strong>
                        </div>
                        {previous && <div className="mt-2 text-xs text-emerald-900">
                          <p>Compared with {previous.title} · {previous.start_date}</p>
                          <p>Admissions {previous.arrivals || 0} then, {ev.arrivals || 0} now</p>
                          {total>0 && <p>{returning} of {total} previous exhibitors approved again ({Math.round(100*returning/total)}%)</p>}
                        </div>}
                      </div>
                      <div className="flex flex-wrap gap-1.5 self-start sm:self-center">
                        <button
                          disabled={ev.visibility === 'ARCHIVED'} onClick={async() => {
                            if(['SCHEDULED','REVIEW'].includes(ev.visibility)){
                              if(!confirm('Withdraw this edition to drafts to make changes?'))return;
                              try {await apiFetch('/api/v1/events/'+ev.id,{method:'PUT',body:JSON.stringify({withdraw:true})});await loadData();openEditor({...ev,visibility:'DRAFT'});}
                              catch(e:any){onToast(e.message,'error');}
                            } else openEditor(ev);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#171933] px-4 py-2 text-xs font-bold text-[#F4D06F] hover:bg-[#E85D04] hover:text-white transition"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          onClick={() => handleDuplicateEvent(ev.id)}
                          title="Duplicate Event"
                          className="inline-flex items-center justify-center rounded-full border border-[#D4A037]/40 bg-white px-2.5 py-2 text-[#171933] hover:border-[#E85D04]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          disabled={ev.visibility === 'ARCHIVED'} onClick={() => handleDeleteEvent(ev.id)}
                          title="Archive event"
                          className="inline-flex items-center justify-center rounded-full border border-red-200 bg-white px-2.5 py-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );})}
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

            {/* Live Multi-Floor Layout & Banner Editor */}
            {editingEvent && editLayout && (
              <form key={editingEvent.id} ref={editFormRef} onSubmit={handleSaveEdit} className="scroll-mt-24 rounded-3xl border-2 border-[#0D7A5F] bg-white p-6 sm:p-8 shadow-xl space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif-editorial text-2xl font-bold inline-flex items-center gap-2">
                    <Layout className="h-5 w-5 text-[#0D7A5F]" /> Editing: {editingEvent.title}
                  </h3>
                  <button type="button" onClick={() => setEditingEvent(null)} className="text-xs font-bold text-[#171933]/60 hover:text-red-600">Close</button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(['title','category','start_date','end_date','description'] as const).map(key =>
                    <label key={key} className="text-xs font-bold capitalize">{key.replace('_', ' ')}
                      <input required={key !== 'description'} type={key.endsWith('date') ? 'date' : 'text'}
                        className="mt-1 w-full rounded-xl border p-3" value={editingEvent[key]}
                        onChange={e => setEditingEvent({ ...editingEvent, [key]: e.target.value })} />
                    </label>)}
                </div>
                <div className="flex gap-3 text-sm">
                  <button type="button" className="font-bold text-emerald-800" onClick={()=>staff(editingEvent.id,false)}>Add gate staff</button>
                  <button type="button" onClick={()=>staff(editingEvent.id,true)}>Remove gate staff</button>
                </div>
                <div className="flex flex-wrap gap-3 text-sm">
                  {(['latitude','longitude'] as const).map(k=><label key={k} className="capitalize">Venue {k}
                    <input className="ml-2 w-32 rounded-xl border p-2" type="number" step="any" min={k==='latitude'?-90:-180} max={k==='latitude'?90:180} value={editingEvent[k]??''} onChange={e=>setEditingEvent({...editingEvent,[k]:e.target.value===''?null:Number(e.target.value)})}/>
                  </label>)}
                  <button type="button" className="font-bold text-emerald-800" onClick={()=>navigator.geolocation.getCurrentPosition(p=>setEditingEvent({...editingEvent,latitude:p.coords.latitude,longitude:p.coords.longitude}),()=>onToast('Location unavailable. Enter venue coordinates.','error'))}>Use my location for this venue</button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(['setup_time','teardown_time','deadline'] as const).map(k=><label key={k} className="text-xs font-bold">
                    {k==='deadline'?'Application deadline':k==='setup_time'?'Vendor setup (IST)':'Dismantling (IST)'}
                    <input className="block w-full rounded-xl border p-2" type={k==='deadline'?'date':'datetime-local'} value={editingEvent[k] || ''} onChange={e=>setEditingEvent({...editingEvent,[k]:e.target.value})}/>
                  </label>)}
                  {editingEvent.visibility==='DRAFT' && <label className="text-xs font-bold">Publish at (optional, local time)
                    <input type="datetime-local" className="block w-full rounded-xl border p-2"
                      defaultValue={editingEvent.publish_at?new Date(Date.parse(editingEvent.publish_at)-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16):''}
                      onChange={e=>setEditingEvent({...editingEvent,publish_at:e.target.value?new Date(e.target.value).toISOString():''})}/>
                  </label>}
                </div>
                {/* Banner Photo Editor */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-[#171933]/70 inline-flex items-center gap-1.5">
                    <ImageIcon className="h-4 w-4 text-[#E85D04]" /> Event Banner Image
                  </label>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input value={editImageUrl} onChange={(e) => setEditImageUrl(e.target.value)} placeholder="Image URL" className="rounded-xl border px-3 py-2 text-xs" />
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleFileToDataUrl(e, setEditImageUrl)} className="rounded-xl border border-dashed border-[#D4A037] px-3 py-1.5 text-xs bg-[#FBF6EC]" />
                  </div>
                  <BannerHelperNote />
                </div>

                {/* Venue & Address with Pincode Auto-fill */}
                <div className="space-y-2.5">
                  <input required value={editVenue} onChange={(e) => setEditVenue(e.target.value)} placeholder="Venue Name *" className="w-full rounded-xl border border-[#D4A037]/40 px-3.5 py-2.5 text-sm" />
                  <PincodeFields
                    pincode={editPincode}
                    city={editCity}
                    state={editState}
                    onPincodeChange={setEditPincode}
                    onCityChange={setEditCity}
                    onStateChange={setEditState}
                  />
                </div>

                <div className="grid sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#171933]/60">Total Stalls (auto)</label>
                    <div className="mt-1 rounded-xl border bg-[#F2E8D5] px-3 py-2 text-sm font-extrabold">{totalEditStalls}</div>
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
                    <label className="text-[10px] font-bold uppercase text-[#171933]/60">Status</label>
                    <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as FestivalEvent['status'])} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm">
                      <option>OPEN</option><option>UPCOMING</option><option>COMPLETED</option><option>CANCELLED</option>
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <input value={editLayout.stageLabel} onChange={(e) => setEditLayout({ ...editLayout, stageLabel: e.target.value })} placeholder="Stage Label" className="rounded-xl border px-3 py-2 text-sm" />
                  <input required value={editLayout.entryGate} onChange={(e) => setEditLayout({ ...editLayout, entryGate: e.target.value })} placeholder="Entry Gate Label" className="rounded-xl border px-3 py-2 text-sm" />
                </div>

                <label className="block text-xs font-bold">Maximum exhibitors per category · 0 for no limit
                  <input className="ml-3 w-24 rounded-xl border p-2" type="number" min={0} value={editingEvent.category_cap || 0}
                    onChange={e=>setEditingEvent({...editingEvent,category_cap:Number(e.target.value)})}/>
                </label>
                {/* Multi-Floor Editor (min 1 floor, min 1 stall per floor!) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#171933]/70 inline-flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-[#0D7A5F]" /> Floors &amp; Stalls ({editLayout.floors.length} {editLayout.floors.length === 1 ? 'Floor' : 'Floors'})
                    </span>
                    <button
                      type="button"
                      onClick={addFloor}
                      className="inline-flex items-center gap-1 rounded-full bg-[#E85D04] px-3.5 py-1.5 text-[11px] font-bold text-white hover:brightness-110"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Floor
                    </button>
                  </div>
                  {editLayout.floors.map((f, idx) => (
                    <div key={f.id} className="grid grid-cols-12 gap-2 items-center">
                      <span className="col-span-1 text-center font-mono-code text-xs font-bold text-[#171933]/60">F{idx + 1}</span>
                      <input
                        value={f.name}
                        onChange={(e) => {
                          const floors = [...editLayout.floors];
                          floors[idx] = { ...floors[idx], name: e.target.value };
                          setEditLayout({ ...editLayout, floors });
                        }}
                        placeholder="Floor name"
                        className="col-span-6 rounded-lg border px-3 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        value={f.stalls}
                        onChange={(e) => {
                          const floors = [...editLayout.floors];
                          floors[idx] = { ...floors[idx], stalls: Math.max(1, Number(e.target.value || 1)) };
                          setEditLayout({ ...editLayout, floors });
                        }}
                        title="Stalls on this floor (min 1)"
                        className="col-span-2 rounded-lg border px-2 py-1.5 text-xs"
                      />
                      <input
                        type="color"
                        value={f.color}
                        onChange={(e) => {
                          const floors = [...editLayout.floors];
                          floors[idx] = { ...floors[idx], color: e.target.value };
                          setEditLayout({ ...editLayout, floors });
                        }}
                        className="col-span-2 h-8 w-full rounded cursor-pointer"
                      />
                      <button
                        type="button"
                        disabled={editLayout.floors.length <= 1}
                        onClick={() => removeFloor(idx)}
                        title={editLayout.floors.length <= 1 ? 'Minimum 1 floor required' : 'Remove floor'}
                        className="col-span-1 flex items-center justify-center rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-25 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <input
                    value={editLayout.notes}
                    onChange={(e) => setEditLayout({ ...editLayout, notes: e.target.value })}
                    placeholder="Layout note visible to customers & vendors..."
                    className="w-full rounded-xl border px-3 py-2 text-xs"
                  />
                </div>

                <FloorLayoutView key={editingEvent.id} editEvent={editingEvent.id} booths={editingEvent.booths}
                  onUpdate={booths=>{ setEditingEvent({...editingEvent,booths}); loadData(); }} layout={editLayout} totalStalls={totalEditStalls} />

                <button className="rounded-full bg-[#0D7A5F] px-7 py-2.5 text-sm font-extrabold text-white shadow-lg">
                  Save changes
                </button>
                {editingEvent.visibility === 'DRAFT' && <button value="publish" className="rounded-full bg-[#0D7A5F] px-6 py-3 font-bold text-white">Publish draft</button>}
              </form>
            )}
          </>
        )}

        {/* Stall Table: Organizer (manage/revoke own events) OR Vendor (own stalls + live layout!) */}
        {(user.role === 'ORGANIZER' || user.role === 'VENDOR') && (
          <div className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md overflow-x-auto space-y-4">
            <div className="flex items-center gap-2">
              <Store className="h-5 w-5 text-[#E85D04]" />
              <h3 className="font-serif-editorial text-xl font-bold">
                {user.role === 'VENDOR' ? 'My Booked Stalls & Live Venue Layouts' : 'Stall Permissions (Approve / Revoke / Reject)'}
              </h3>
            </div>
            <input type="search" placeholder="Filter by event, brand, category, size or status" value={applicationFilter}
              onChange={e=>setApplicationFilter(e.target.value)} className="my-4 w-full rounded-xl border p-3 text-sm"/>
            {user.role==='ORGANIZER' && <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={powerOnly} onChange={e=>setPowerOnly(e.target.checked)}/>
              Only applications requiring power
            </label>}
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#D4A037]/25 text-[11px] uppercase tracking-wider text-[#171933]/55">
                  <th className="py-2.5 pr-4">Stall / Brand</th>
                  <th className="py-2.5 pr-4">Festival</th>
                  <th className="py-2.5 pr-4">Stall #</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">{user.role === 'ORGANIZER' ? 'Permissions' : 'Venue Layout'}</th>
                </tr>
              </thead>
              <tbody>
                {stalls.filter(s=>(!powerOnly || !!s.needs_power) && [s.event_title,s.category,s.stall_name,s.space_size,s.status,s.stage,s.preferred_floor].join(' ').toLowerCase().includes(applicationFilter.toLowerCase())).map((s) => (
                  <tr key={s.id} className="border-b border-[#F2E8D5]">
                    <td className="py-3 pr-4 font-bold">{s.stall_name}
                      <details className="mt-1 min-w-36 max-w-60 text-xs font-normal">
                        <summary className="cursor-pointer font-bold text-[#0D7A5F]">Application details</summary>
                        <a href={'/makers/'+s.vendor_id} target="_blank" rel="noreferrer" className="underline">Maker portfolio ↗</a>
                        <p>{s.category} · {s.space_size} · {s.needs_power?'Power needed':'No power needed'}</p>
                        {s.deadline && <p>Apply by {s.deadline}</p>}
                        <p>{s.event_status} · Setup {s.setup_time || 'TBC'} · Dismantle {s.teardown_time || 'TBC'}</p>
                        <p>Floor preference · {(s.layout || events.find(ev=>ev.id===s.event_id)?.layout)?.floors.find(f=>f.id===s.preferred_floor)?.name || s.preferred_floor || 'Any'}</p>
                        <p className="whitespace-pre-wrap break-words">{s.description}</p>
                        <p>{s.vendor_name} {s.vendor_phone}</p>
                      </details></td>
                    <td className="py-3 pr-4 text-xs text-[#171933]/75">{s.event_title}</td>
                    <td className="py-3 pr-4 font-mono-code text-xs font-bold text-[#0D7A5F]">{s.stall_number || '—'}</td>
                    <td className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        s.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800'
                        : s.status === 'REVOKED' ? 'bg-amber-100 text-amber-800'
                        : s.status === 'REJECTED' ? 'bg-red-100 text-red-700'
                        : 'bg-sky-100 text-sky-800'
                      }`}>{s.stage || s.status}</span>
                      {s.rejection_reason && <p className="mt-1 text-xs">{s.rejection_reason}</p>}
                      {user.role==='VENDOR' && ['OFFERED','NEEDS_INFO'].includes(s.stage || '') &&
                        <button className="mt-2 rounded-lg border px-2 py-1" onClick={async()=>{
                          const message=prompt('Reply to the organizer');
                          if (!message) return;
                          try {await apiFetch('/api/v1/stalls/'+s.id+'/respond',{method:'POST',body:JSON.stringify({message})}); loadData();}
                          catch(err:any){onToast(err.message,'error');}
                        }}>Reply</button>}
                    </td>
                    <td className="py-3">
                      {user.role === 'ORGANIZER' ? (
                        s.status === 'REJECTED' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700">
                              <XCircle className="h-3.5 w-3.5" /> Rejected
                            </span>
                            {s.rejection_reason && (
                              <div className="text-[10px] text-[#171933]/65 max-w-[200px] break-words">
                                Reason: {s.rejection_reason}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            <select aria-label={'Assign stall for '+s.stall_name} value={choices[s.id] || ''}
                              className="min-w-36 rounded-lg border p-1 text-xs"
                              onChange={e=>setChoices({...choices,[s.id]:e.target.value})}>
                              <option value="">{s.stall_number || 'Auto assign'}</option>
                              {events.find(ev=>ev.id===s.event_id)?.booths?.filter(b=>!b.blocked && !b.registration_id && (!s.needs_power || b.power) && (!b.size || b.size===s.space_size)).map(b=>
                                <option value={b.label} key={b.label}>{b.label} · {events.find(ev=>ev.id===s.event_id)?.layout?.floors.find(f=>f.id===b.floor_id)?.name}</option>)}
                            </select>
                            {s.status==='PENDING' && ['SHORTLISTED','WAITLISTED','NEEDS_INFO'].map((stage,i)=>
                              <button key={stage} className="rounded-lg border px-2 py-1 text-xs" onClick={()=>{
                                const reason=stage==='NEEDS_INFO'?prompt('What would you like to ask the vendor?'):'';
                                if(reason!==null) handleStallDecision(s.id,'PENDING',reason,stage);
                              }}>{['Shortlist','Waitlist','Request details'][i]}</button>)}
                            {s.status==='APPROVED' && choices[s.id] && <button onClick={()=>handleStallDecision(s.id,'APPROVED')} className="text-xs font-bold">Move stall</button>}
                            {s.status !== 'APPROVED' && (
                              <button onClick={() => handleStallDecision(s.id, 'APPROVED')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Approve
                              </button>
                            )}
                            {s.status === 'APPROVED' && (
                              <button onClick={() => handleStallDecision(s.id, 'REVOKED')} className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-amber-700">
                                Revoke
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setRejectTarget(s);
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-red-700"
                            >
                              <XCircle className="h-3 w-3" /> Reject
                            </button>
                          </div>
                        )
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            onClick={() => {
                              setOpenStallLayoutId((cur) => {
                                const next = cur === s.id ? null : s.id;
                                if (next !== null) smoothScrollTo(vendorLayoutRef.current);
                                return next;
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-[#171933] px-3 py-1 text-[11px] font-bold text-[#F4D06F]"
                          >
                            <Layers className="h-3 w-3" /> {openStallLayoutId === s.id ? 'Hide Layout' : 'View Layout'}
                          </button>
                          {s.status === 'PENDING' && (
                            <button
                              onClick={() => handleWithdrawStall(s.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-white px-2.5 py-1 text-[10px] font-bold text-red-600 hover:bg-red-50"
                            >
                              Withdraw
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {stalls.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-xs text-[#171933]/55">No stall records yet.</td></tr>}
              </tbody>
            </table>

            {/* Vendor Live Layout Preview after booking */}
            {user.role === 'VENDOR' && openStallLayoutId && (() => {
              const chosen = stalls.find((st) => st.id === openStallLayoutId);
              if (!chosen) return null;
              return (
                <div ref={vendorLayoutRef} className="pt-2 scroll-mt-24">
                  <div className="text-xs font-bold mb-2 text-[#171933]/75">Venue Floor Layout for <strong>{chosen.event_title}</strong>:</div>
                  <FloorLayoutView highlight={chosen.stall_number} booths={chosen.booths} layout={chosen.layout} totalStalls={chosen.total_stalls} />
                </div>
              );
            })()}
          </div>
        )}

        {/* CUSTOMER ONLY: My QR Passes + Live Venue Layout for each booked event */}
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
              <div className="grid gap-10 md:grid-cols-2">
                {passes.map((p) => (
                  <div key={p.id} className="flex flex-col items-center space-y-3">
                    <PassIdCard pass={p} />
                    <div className="flex flex-wrap justify-center gap-2 print:hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenPassLayoutId((cur) => {
                            const next = cur === p.id ? null : p.id;
                            if (next !== null) {
                              setTimeout(() => passLayoutRefs.current[p.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 90);
                            }
                            return next;
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A5F] px-5 py-2 text-xs font-bold text-white shadow hover:bg-emerald-700 transition"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        {openPassLayoutId === p.id ? 'Hide Venue Floor Layout' : 'View Venue Floor Layout'}
                      </button>
                      {!p.admitted && p.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={() => handleCancelPass(p.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-white px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 transition"
                        >
                          Cancel Pass
                        </button>
                      )}
                    </div>
                    {openPassLayoutId === p.id && (
                      <div ref={(el) => { passLayoutRefs.current[p.id] = el; }} className="w-full print:hidden scroll-mt-24">
                        <FloorLayoutView booths={p.booths} layout={p.layout} totalStalls={p.total_stalls} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button className="rounded-xl border bg-white px-4 py-2 text-sm font-bold" onClick={async()=>{
          const message=prompt('Describe the issue, including the festival or vendor name');
          if(!message)return;
          try{const r=await apiFetch('/api/v1/support',{method:'POST',body:JSON.stringify({message})});onToast('Support ticket #'+r.number+' opened');}
          catch(e:any){onToast(e.message,'error');}
        }}>Report an issue</button>
        {/* Notification Inbox */}
        <div ref={notifSectionRef} className="scroll-mt-24 rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md print:hidden">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="h-5 w-5 text-[#E85D04]" />
            <h3 className="font-serif-editorial text-xl font-bold">My Notifications</h3>
            <button className="text-xs font-bold text-emerald-800" onClick={async()=>{
              if(!notifications.length)return;
              try{await apiFetch('/api/v1/notifications/read',{method:'POST',body:JSON.stringify({through:notifications[0].id})});loadData();}
              catch(e:any){onToast(e.message,'error');}
            }}>Mark all read</button>
          </div>
          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-xl bg-[#FBF6EC] border border-[#D4A037]/20 p-3.5 text-xs">
                <div className="flex justify-between gap-2 font-bold">
                  <span>{!n.read_at && '● '}{n.subject}</span>
                  <span className="font-mono-code text-[10px] text-[#0D7A5F] shrink-0">{n.channel}</span>
                </div>
                <p className="text-[#171933]/70 mt-1">{n.body.split(/(\/events\/[a-z0-9-]+)/i).map((x,i)=>i%2?<a key={i} className="underline" href={x}>{x}</a>:x)}</p>
              </div>
            ))}
            {notifications.length === 0 && <p className="text-xs text-[#171933]/55">No notifications yet.</p>}
          </div>
        </div>
        {/* Reject Stall Confirmation Modal (requires reason sent to vendor) */}
        {rejectTarget && (
          <div
            onClick={() => setRejectTarget(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0F1020]/75 p-4 backdrop-blur-sm"
          >
            <form
              onSubmit={confirmRejectStall}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-[#D4A037]/40 bg-[#FBF6EC] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-2 text-red-700">
                <XCircle className="h-5 w-5" />
                <h3 className="font-serif-editorial text-xl font-bold">Confirm Stall Rejection</h3>
              </div>
              <p className="text-xs text-[#171933]/80">
                Are you sure you want to permanently reject <strong>{rejectTarget.stall_name}</strong> for <strong>{rejectTarget.event_title}</strong>? Once rejected, this stall cannot be approved again.
              </p>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#171933]/65 mb-1">
                  Reason for Rejection (sent to vendor) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Duplicate category, incomplete GST/Udyam details, or no matching space..."
                  className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-full border border-[#171933]/20 px-5 py-2 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-red-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-red-700"
                >
                  Confirm Reject &amp; Notify Vendor
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
