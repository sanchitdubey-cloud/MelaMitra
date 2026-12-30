import { useEffect, useRef, useState, FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, CheckCircle2, MapPin, Search, SlidersHorizontal, Store, Ticket, X } from 'lucide-react';
import { apiFetch } from '../api';
import { TiltCard } from './TiltCard';
import { FloorLayoutView } from './FloorLayoutView';
import { PassIdCard } from './PassIdCard';
import type { FestivalEvent, FestivalPass, StallRegistration, User } from '../types';

import { MakerPage } from './Community';
interface EventsExplorerProps {
  user: User | null;
  initialEvent?: FestivalEvent | null;
  onClearInitial?: () => void;
  onRequireAuth: (mode?: 'login' | 'signup',role?:'VENDOR'|'CUSTOMER') => void;
  onChanged: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

function canApply(event:FestivalEvent) {
  const today=new Date(Date.now()+330*60000).toISOString().slice(0,10);
  return event.accepting && !event.inventory_review && !event.application && (!event.deadline || event.deadline>=today);
}

export function EventsExplorer({
  user,
  initialEvent,
  onClearInitial,
  onRequireAuth, onChanged,
  onToast,
}: EventsExplorerProps) {
  const initial=new URLSearchParams(location.search);
  const [from,setFrom]=useState(initial.get('from')||'');
  const [to,setTo]=useState(initial.get('to')||'');
  const [available,setAvailable]=useState(initial.get('available')==='1');
  const [near,setNear]=useState<GeolocationCoordinates|null>(null);
  const [failure,setFailure]=useState('');
  const [detailError,setDetailError]=useState('');
  const [path,setPath]=useState(location.pathname);
  const intent=useRef<'pass'|'stall'|null>(null);
  const [hi,setHi]=useState(localStorage.getItem('mm-language')==='hi');
  const t=(en:string,hindi:string)=>hi?hindi:en;
  const days=(offset:number)=>new Date(Date.now()+330*60000+offset*86400000).toISOString().slice(0,10);
  function range(day:number) {
    const weekday=new Date(days(0)).getUTCDay();
    const start=day===2 ? weekday===0?0:6-weekday : day;
    setFrom(day<0?'':days(start));setTo(day<0?'':days(start+(day===2 && weekday!==0?1:0))); setPage(1);
  }
  function go(next:string) {
    if(next!==location.pathname) history.pushState(null,'',next+location.search);
    setPath(next);
  }
  const closeEvent=()=>{setActiveEvent(null);go('/events');};
  const openEvent=(event:FestivalEvent)=>go('/events/'+event.slug);
  const [catalog,setCatalog]=useState<string[]>([]);
  useEffect(()=>{apiFetch('/api/v1/settings').then(d=>setCatalog(d.settings.categories?.split(',').map((c:string)=>c.trim()).filter(Boolean)||[])).catch(()=>{});},[]);
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [q, setQ] = useState(initial.get('q')||'');
  const [debouncedQ, setDebouncedQ] = useState(initial.get('q')||'');
  const [stateFilter, setStateFilter] = useState(initial.get('state')||'ALL');
  const [categoryFilter, setCategoryFilter] = useState(initial.get('category')||'ALL');
  const [sort, setSort] = useState(initial.get('sort')||'date_asc');
  const [page, setPage] = useState(Math.max(1,Number(initial.get('page')) || 1));
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Detail modal
  const [activeEvent, setActiveEvent] = useState<FestivalEvent | null>(initialEvent || null);
  const [approvedStalls, setApprovedStalls] = useState<StallRegistration[]>([]);
  const [modalTab, setModalTab] = useState<'overview' | 'pass' | 'stall'>('overview');
  const [issuedPass, setIssuedPass] = useState<FestivalPass | null>(null);

  // Pass booking form
  const [passType, setPassType] = useState<'GENERAL' | 'FAMILY' | 'VIP_ARTISAN'>('GENERAL');
  const [holderName, setHolderName] = useState(user?.full_name || '');
  const [holderPhone, setHolderPhone] = useState(user?.phone || '');
  const [submitting, setSubmitting] = useState(false);

  // Stall registration form
  const [stallName, setStallName] = useState(user?.business_name || '');
  const [stallCat, setStallCat] = useState(user?.category_focus || 'Handloom & Textiles');
  const [stallDesc, setStallDesc] = useState('');
  const [spaceSize, setSpaceSize] = useState('10x10 ft');
  const [preferredFloor, setPreferredFloor] = useState('');
  const [needsPower, setNeedsPower] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (!activeEvent) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeEvent(); };
    const oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow=oldOverflow;window.removeEventListener('keydown', onKey); };
  }, [activeEvent]);

  useEffect(() => {
    if (user) {
      setHolderName((v) => v || user.full_name);
      setHolderPhone((v) => v || user.phone);
      setStallName((v) => v || user.business_name || '');
    }
  }, [user]);

  useEffect(() => {
    if (initialEvent) {
      openEvent(initialEvent);
      onClearInitial?.();
    }
  }, [initialEvent]);

  useEffect(()=>{
    const pop=()=>setPath(location.pathname);
    window.addEventListener('popstate',pop);
    return ()=>window.removeEventListener('popstate',pop);
  },[]);

  useEffect(()=>{
    const abort=new AbortController();
    setLoading(true); setFailure('');
    const params=new URLSearchParams({q:debouncedQ,state:stateFilter,category:categoryFilter,sort,page:String(page),from,to,available:available?'1':'0'});
    const filters=new URLSearchParams(params);
    for(const [key,val] of params) {
      if(!val || (['state','category'].includes(key) && val==='ALL') || key==='sort' && val==='date_asc' ||
        key==='page' && val==='1' || key==='available' && val==='0') filters.delete(key);
    }
    if (location.pathname.startsWith('/events')) history.replaceState(null,'',location.pathname+(filters.size?'?'+filters:''));
    if(location.pathname.startsWith('/makers/')) return;
    params.set('limit','6');
    if (near) {params.set('lat',String(near.latitude));params.set('lng',String(near.longitude));}
    apiFetch('/api/v1/events?'+params,{signal:abort.signal}).then(data=>{
      if(abort.signal.aborted) return;
      setEvents(data.events); setStates(data.filters.states); setCategories(data.filters.categories);
      setTotalPages(data.pagination.totalPages);
    }).catch(e=>{if(!abort.signal.aborted) setFailure(e.message);})
      .finally(()=>{if(!abort.signal.aborted)setLoading(false);});
    return ()=>abort.abort();
  },[debouncedQ,stateFilter,categoryFilter,sort,page,from,to,available,near,user?.id]);

  useEffect(()=>{
    setActiveEvent(null);setApprovedStalls([]);setIssuedPass(null);setDetailError('');
    setPreferredFloor('');setSpaceSize('10x10 ft');setNeedsPower(true);setStallDesc('');setPassType('GENERAL');
    const slug=path.match(/^\/events\/([^/]+)/)?.[1];
    if(!slug) {intent.current=null;return;}
    const abort=new AbortController();
    apiFetch('/api/v1/events/'+slug,{signal:abort.signal}).then(data=>{
      if(abort.signal.aborted) return;
      setActiveEvent(data.event);setApprovedStalls(data.stalls);
      const requested=intent.current;
      setModalTab(data.event.accepting && ((requested==='stall' && user?.role==='VENDOR' && canApply(data.event)) ||
        (requested==='pass' && user?.role==='CUSTOMER')) ? requested : 'overview');
      intent.current=null;
      if(user?.role==='VENDOR') {
        setStallCat(user.category_focus || 'Handloom & Textiles');
        setStallName(user.business_name || '');
        setStallDesc(user.bio || '');
      }
    }).catch(e=>{if(!abort.signal.aborted)setDetailError(e.message);});
    return ()=>abort.abort();
  },[path,user?.id]);

  const signIn=(action:'stall'|'pass')=>{
    intent.current=action;
    onRequireAuth('login',action==='stall'?'VENDOR':'CUSTOMER');
  };
  const handleBookPass = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return signIn('pass');
    if (!activeEvent) return;
    setSubmitting(true);
    try {
      const data = await apiFetch<{ pass: FestivalPass }>('/api/v1/passes', {
        method: 'POST',
        body: JSON.stringify({ eventId: activeEvent.id, passType, holderName, holderPhone }),
      });
      onChanged();
      if (location.pathname===path) setIssuedPass(data.pass);
      onToast(`Pass ${data.pass.pass_code} issued!`, 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterStall = async (e: FormEvent, quick = false) => {
    e.preventDefault();
    if (!user) return signIn('stall');
    if (!activeEvent || submitting || !canApply(activeEvent)) return;
    const fields = quick
      ? { stallName: user.business_name, category: user.category_focus, description: user.bio,
          spaceSize: '10x10 ft', needsPower: true, preferredFloor: '' }
      : { stallName, category: stallCat, description: stallDesc, spaceSize, needsPower, preferredFloor };
    setSubmitting(true);
    try {
      const { stall } = await apiFetch<{stall: StallRegistration}>('/api/v1/stalls', {
        method: 'POST',
        body: JSON.stringify({ eventId: activeEvent.id, ...fields }),
      });
      onChanged();
      const status = stall.stage === 'WAITLISTED' ? 'You are on the waitlist.' : 'Pending organizer approval.';
      onToast('Application recorded. ' + status, 'success');
      if (location.pathname === path) {
        setActiveEvent(current => current?.id === activeEvent.id ? {...current, application: stall} : current);
        setModalTab('overview');
      }
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const makerId=path.match(/^\/makers\/(\d+)/)?.[1];
  if(makerId) return <MakerPage id={makerId} key={makerId} user={user} toast={onToast} login={()=>onRequireAuth('login','CUSTOMER')}/>;

  return (
    <section className="min-h-screen bg-jali pt-28 pb-24 px-6">
      <div className="mx-auto max-w-7xl">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="text-center max-w-3xl mx-auto">
          <span className="text-xs font-extrabold uppercase tracking-[0.28em] text-[#E85D04]">
            {t('Pan-India Festival Directory','भारत के मेले')}
          </span>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl text-[#171933]">
            {t('Discover Living Brand Festivals','अपने शहर के मेले खोजें')}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#171933]/70">
            {t('Filter by state, craft category, or date. Book your holographic QR pass or register your small business stall.','राज्य, शिल्प या तारीख के अनुसार खोजें। पास बुक करें या स्टॉल के लिए आवेदन दें।')}
          </p>
        </motion.div>

        {/* Search & Filter Bar */}
        <div className="mt-10 rounded-3xl border border-[#D4A037]/30 bg-white/90 p-4 sm:p-5 shadow-[0_14px_40px_rgba(23,25,51,0.07)] grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#171933]/45" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder={t('Search festivals, makers, products or cities','मेले, कारीगर, उत्पाद या शहर खोजें')}
              className="w-full rounded-xl border border-[#D4A037]/35 bg-[#FBF6EC] pl-10 pr-4 py-2.5 text-sm focus:border-[#E85D04] focus:outline-none"
            />
          </div>
          <select
            value={stateFilter}
            onChange={(e) => { setStateFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-[#D4A037]/35 bg-[#FBF6EC] px-3.5 py-2.5 text-sm"
          >
            <option value="ALL">{t('All States','सभी राज्य')}</option>
            {states.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-[#D4A037]/35 bg-[#FBF6EC] px-3.5 py-2.5 text-sm"
          >
            <option value="date_asc">{t('Soonest First','पहले शुरू होने वाले')}</option>
            <option value="price_asc">{t('Pass Price: Low → High','पास की कीमत · कम से अधिक')}</option>
            <option value="price_desc">{t('Pass Price: High → Low','पास की कीमत · अधिक से कम')}</option>
            <option value="stalls_desc">{t('Most Stalls','सबसे अधिक स्टॉल')}</option>
          </select>
        </div>

        <div className="my-4 flex flex-wrap items-center gap-2 text-xs font-bold">
          {[t('Any date','सभी दिन'),t('Today','आज'),t('Tomorrow','कल'),t('This weekend','इस सप्ताहांत')].map((label,i)=>
            <button key={label} className="rounded-full border bg-white px-3 py-2" onClick={()=>range(i-1)}>{label}</button>)}
          <input className="rounded-xl border bg-white p-2" type="date" aria-label="From" value={from} onChange={e=>{setFrom(e.target.value);setPage(1);}}/>
          <input className="rounded-xl border bg-white p-2" type="date" aria-label="Until" min={from} value={to} onChange={e=>{setTo(e.target.value);setPage(1);}}/>
          <button className="rounded-full bg-[#0D6956] px-3 py-2 text-white" onClick={()=>near?setNear(null):navigator.geolocation.getCurrentPosition(p=>{setNear(p.coords);setPage(1);},()=>onToast('Location unavailable. Search by city.','error'))}>
            {near?'Within 50 km ×':t('Near me','मेरे पास')}</button>
          <label><input type="checkbox" checked={available} onChange={e=>{setAvailable(e.target.checked);setPage(1);}}/> {t('Open stalls','खाली स्टॉल')}</label>
          <button className="ml-auto rounded-full border px-3 py-2" onClick={()=>{localStorage.setItem('mm-language',hi?'en':'hi');setHi(!hi);}}>{hi?'English':'हिन्दी'}</button>
        </div>
        {detailError && <p role="alert">{detailError} <button onClick={closeEvent}>Close</button></p>}

        {/* Category Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#E85D04] mr-1" />
          {['ALL', ...categories].map((cat) => (
            <button
              key={cat}
              onClick={() => { setCategoryFilter(cat); setPage(1); }}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                categoryFilter === cat
                  ? 'bg-[#171933] text-[#F4D06F] shadow'
                  : 'bg-white/80 text-[#171933]/75 border border-[#D4A037]/25 hover:border-[#E85D04]'
              }`}
            >
              {cat === 'ALL' ? t('All Crafts','सभी शिल्प') : cat}
            </button>
          ))}
        </div>

        {/* Events Grid */}
        {failure ? <p role="alert">{failure} <button onClick={()=>location.reload()}>Retry</button></p> : loading ? (
          <div className="mt-16 text-center text-sm font-semibold text-[#171933]/60">{t('Loading heritage courtyards...','मेले खोज रहे हैं…')}</div>
        ) : events.length === 0 ? (
          <div className="mt-16 rounded-3xl border border-dashed border-[#D4A037] bg-white/70 p-14 text-center">
            <p className="font-serif-editorial text-xl font-bold">{t('No matching festivals found','कोई मेला नहीं मिला')}</p>
            <p className="text-sm text-[#171933]/60 mt-1">{t('Try clearing your search or choosing another state.','दूसरा राज्य चुनें या खोज बदलें।')}</p>
          </div>
        ) : (
          <div className="mt-10 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev, i) => (
              <motion.div
                key={ev.id}
                initial={{ opacity: 0, y: 32 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: i * 0.05 }}
              >
                <TiltCard className="h-full rounded-3xl">
                  <article
                    role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter')openEvent(ev);}} onClick={() => openEvent(ev)}
                    className="group cursor-pointer h-full overflow-hidden rounded-3xl border border-[#D4A037]/25 bg-white shadow-[0_16px_42px_rgba(23,25,51,0.08)] flex flex-col"
                  >
                    <div className="relative h-52 overflow-hidden">
                      <img src={ev.image_url} alt={ev.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0F1020]/75 via-transparent to-transparent" />
                      <span className="absolute top-3.5 left-3.5 rounded-full bg-[#0F1020]/80 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F4D06F]">
                        {ev.category}
                      </span>
                      <span className={`absolute top-3.5 right-3.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${ev.status === 'OPEN' ? 'bg-[#0D7A5F] text-white' : 'bg-[#D4A037] text-[#0F1020]'}`}>
                        {ev.status}
                      </span>
                      <span className="absolute bottom-3 left-4 inline-flex items-center gap-1 text-xs font-semibold text-white">
                        <MapPin className="h-3.5 w-3.5 text-[#FF9F1C]" /> {ev.city}, {ev.state}
                      </span>
                    </div>
                    <div className="p-5 flex flex-col flex-1">
                      <div className="flex items-center gap-2 text-[11px] font-bold text-[#171933]/55">
                        <Calendar className="h-3.5 w-3.5 text-[#E85D04]" />
                        {ev.start_date} — {ev.end_date}
                      </div>
                      <h3 className="mt-2 font-serif-editorial text-xl font-bold text-[#171933] group-hover:text-[#E85D04] transition">
                        {ev.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-[#171933]/65 line-clamp-2 flex-1">{ev.tagline}</p>
                      <div className="mt-4 pt-3.5 border-t border-[#D4A037]/20 flex items-center justify-between text-xs font-bold">
                        <span className="text-[#0D7A5F]">Pass ₹{ev.pass_price}</span>
                        <span className="text-[#E85D04]">{ev.booked_stalls || 0}/{ev.total_stalls} Stalls</span>
                      </div>
                    </div>
                  </article>
                </TiltCard>
              </motion.div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex justify-center gap-2">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setPage(i + 1)}
                className={`h-9 w-9 rounded-full text-xs font-bold transition ${
                  page === i + 1 ? 'bg-[#171933] text-[#F4D06F]' : 'bg-white border border-[#D4A037]/30'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* EVENT DETAIL MODAL */}
      <AnimatePresence>
        {activeEvent && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeEvent}
            className="fixed inset-0 z-[85] flex items-center justify-center bg-[#0F1020]/75 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.93, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              role="dialog" aria-modal="true" aria-label={activeEvent.title} onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-[28px] border border-[#D4A037]/40 bg-[#FBF6EC] shadow-2xl"
            >
              <button
                aria-label="Close festival" onClick={closeEvent}
                className="absolute top-4 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#0F1020]/80 text-white hover:bg-[#E85D04] transition"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative h-56 sm:h-64 overflow-hidden">
                <img src={activeEvent.image_url} alt={activeEvent.title} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F1020] via-[#0F1020]/30 to-transparent" />
                <div className="absolute bottom-5 left-6 right-6 text-white">
                  <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F4D06F]">
                    {activeEvent.heritage_theme}
                  </span>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl">{activeEvent.title}</h2>
                  <p className="mt-1 text-xs text-white flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#FF9F1C]" />{activeEvent.venue}, {activeEvent.city}</span>
                    <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-[#FF9F1C]" />{activeEvent.start_date} – {activeEvent.end_date}</span>
                  </p>
                </div>
              </div>

              <div className="mx-6 mt-4 flex flex-wrap items-center gap-3 text-xs font-bold text-emerald-800">
                <a target="_blank" rel="noreferrer" href={'https://wa.me/?text='+encodeURIComponent(activeEvent.title+' '+location.origin+path)}>WhatsApp</a>
                <button onClick={()=>navigator.clipboard.writeText(location.origin+path).then(()=>onToast('Link copied')).catch(()=>onToast('Copy the URL in the address bar.','error'))}>{t('Copy link','लिंक कॉपी करें')}</button>
                <a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(activeEvent.latitude!=null && activeEvent.longitude!=null ? activeEvent.latitude+','+activeEvent.longitude : activeEvent.venue+', '+activeEvent.city)}>{t('Directions','रास्ता देखें')}</a>
                {activeEvent.accepting && <a target="_blank" rel="noreferrer" href={'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:activeEvent.title,location:activeEvent.venue+', '+activeEvent.city,dates:activeEvent.start_date.replaceAll('-','')+'/'+new Date(Date.parse(activeEvent.end_date)+86400000).toISOString().slice(0,10).replaceAll('-','')})}>{t('Add to calendar','कैलेंडर में जोड़ें')}</a>}
                {activeEvent.accepting && user?.role==='CUSTOMER' && <button onClick={async()=>{
                  try {
                    const {saved}=await apiFetch('/api/v1/saved/'+activeEvent.id,{method:'PUT',body:JSON.stringify({save:!activeEvent.saved})});
                    setActiveEvent(prev=>prev?.id===activeEvent.id?{...prev,saved}:prev);
                    onToast(saved?'Saved. We’ll remind you the day before.':'Removed from saved events.');
                  } catch(e:any){onToast(e.message,'error');}
                }}>{activeEvent.saved?t('Saved · Remove','सहेजा · हटाएँ'):t('Save & remind me','सहेजें और याद दिलाएँ')}</button>}
                <span>{activeEvent.organizer_org || activeEvent.organizer_name} {activeEvent.organizer_review==='VERIFIED' && '· Profile reviewed'}</span>
                {activeEvent.deadline && <span>Exhibitor deadline · {activeEvent.deadline}</span>}
                {canApply(activeEvent) && !user && <button onClick={()=>signIn('stall')}>{t('Exhibit here','स्टॉल लगाएँ')}</button>}
                {!activeEvent.accepting && <strong className="text-red-700">{activeEvent.status==='CANCELLED'?'Festival cancelled':'Registration closed'}</strong>}
              </div>

              {/* Role-isolated Tabs */}
              <div className="flex gap-1 bg-[#F2E8D5] p-1.5 mx-6 mt-5 rounded-full">
                <button
                  onClick={() => setModalTab('overview')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
                    modalTab === 'overview' ? 'bg-[#171933] text-[#F4D06F]' : 'text-[#171933]/70'
                  }`}
                >
                  {t('Overview & layout','विवरण और नक्शा')}
                </button>
                {activeEvent.accepting && (!user || user.role === 'CUSTOMER') && (
                  <button
                    onClick={() => setModalTab('pass')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
                      modalTab === 'pass' ? 'bg-[#171933] text-[#F4D06F]' : 'text-[#171933]/70'
                    }`}
                  >
                    <Ticket className="h-3.5 w-3.5" />
                    {t('Book QR Pass','पास बुक करें')}
                  </button>
                )}
                {canApply(activeEvent) && user?.role === 'VENDOR' && (
                  <button
                    onClick={() => setModalTab('stall')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
                      modalTab === 'stall' ? 'bg-[#171933] text-[#F4D06F]' : 'text-[#171933]/70'
                    }`}
                  >
                    <Store className="h-3.5 w-3.5" />
                    Book My Stall
                  </button>
                )}
              </div>

              <div className="p-6">
                {modalTab === 'overview' && (
                  <div className="space-y-5">
                    <p className="text-sm leading-relaxed text-[#171933]/80">{activeEvent.description}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div className="rounded-2xl bg-white p-3 border border-[#D4A037]/20">
                        <div className="text-[10px] uppercase font-bold text-[#171933]/55">{t('Entry Pass','प्रवेश पास')}</div>
                        <div className="font-serif-editorial text-xl font-bold text-[#0D7A5F]">₹{activeEvent.pass_price}</div>
                      </div>
                      <div className="rounded-2xl bg-white p-3 border border-[#D4A037]/20">
                        <div className="text-[10px] uppercase font-bold text-[#171933]/55">{t('Stall Fee','स्टॉल शुल्क')}</div>
                        <div className="font-serif-editorial text-xl font-bold text-[#E85D04]">₹{activeEvent.stall_fee.toLocaleString('en-IN')}</div>
                      </div>
                      <div className="rounded-2xl bg-white p-3 border border-[#D4A037]/20">
                        <div className="text-[10px] uppercase font-bold text-[#171933]/55">{t('Stall Slots','कुल स्टॉल')}</div>
                        <div className="font-serif-editorial text-xl font-bold text-[#171933]">{activeEvent.booked_stalls || 0}/{activeEvent.total_stalls}</div>
                      </div>
                      <div className="rounded-2xl bg-white p-3 border border-[#D4A037]/20">
                        <div className="text-[10px] uppercase font-bold text-[#171933]/55">{t('Active passes','सक्रिय पास')}</div>
                        <div className="font-serif-editorial text-xl font-bold text-[#C9184A]">
                          {activeEvent.customer_count_hidden ? 'Hidden' : (activeEvent.passes_issued ?? 0)}
                        </div>
                      </div>
                    </div>

                    {/* Live Organizer Floor Layout visible to both Customers & Vendors */}
                    <FloorLayoutView
                      layout={activeEvent.layout}
                      booths={activeEvent.booths}
                      totalStalls={activeEvent.total_stalls}
                    />

                    {/* Primary Booking CTAs directly on FIRST tab! */}
                    <div className="flex flex-wrap gap-3 pt-1">
                      {activeEvent.accepting && (!user || user.role === 'CUSTOMER') && (
                        <button
                          type="button"
                          onClick={() => (user ? setModalTab('pass') : signIn('pass'))}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0D7A5F] to-[#10B981] py-3.5 px-5 text-sm font-extrabold text-white shadow-lg hover:brightness-105 transition"
                        >
                          <Ticket className="h-4 w-4" />
                          {t('Book QR Pass','पास बुक करें')} (₹{activeEvent.pass_price})
                        </button>
                      )}
                      {canApply(activeEvent) && user?.role === 'VENDOR' && (
                        <button
                          type="button"
                          onClick={() => setModalTab('stall')}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E85D04] to-[#C9184A] py-3.5 px-5 text-sm font-extrabold text-white shadow-lg hover:brightness-105 transition"
                        >
                          <Store className="h-4 w-4" />
                          Apply for a stall (₹{activeEvent.stall_fee.toLocaleString('en-IN')})
                        </button>
                      )}
                    </div>
                    {activeEvent.application && user?.role === 'VENDOR' && (
                      <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm">
                        <strong>Your application · {(activeEvent.application.stage || activeEvent.application.status).replaceAll('_',' ')}</strong>
                        {activeEvent.application.stall_number && <p>Stall {activeEvent.application.stall_number}</p>}
                        {activeEvent.application.rejection_reason && <p>{activeEvent.application.rejection_reason}</p>}
                      </div>
                    )}
                    {canApply(activeEvent) && user?.role === 'VENDOR' && user.business_name && user.category_focus &&
                      activeEvent.booths?.some(b=>!b.blocked && !b.registration_id && b.power && (!b.size || b.size==='10x10 ft')) && (
                      <div className="rounded-xl bg-white p-4 text-sm">
                        <p>{user.business_name} · {user.category_focus} · 10x10 ft with power · Any floor</p>
                        <button type="button" disabled={submitting} onClick={e=>handleRegisterStall(e,true)}
                          className="mt-2 font-bold text-emerald-800 underline">Apply now with my storefront</button>
                      </div>
                    )}
                    {approvedStalls.length > 0 && (
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#171933]/65 mb-2.5">
                          {t('Confirmed Artisan Stalls','पुष्टि किए गए स्टॉल')} ({approvedStalls.length})
                        </h4>
                        <div className="grid sm:grid-cols-2 gap-2.5">
                          {approvedStalls.map((s) => (
                            <div key={s.id} className="rounded-xl bg-white border border-[#D4A037]/20 p-3 text-xs">
                              <div className="flex justify-between font-bold">
                                <a className="text-emerald-800 underline" href={'/makers/'+s.vendor_id}>{s.stall_name}</a>
                                <span className="font-mono-code text-[#0D7A5F]">{s.stall_number}</span>
                              </div>
                              <div className="text-[#171933]/60 mt-0.5">{s.category} · {s.vendor_city}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {modalTab === 'pass' && (
                  issuedPass ? (
                    <div className="flex flex-col items-center">
                      <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" /> Your Digital ID Pass is Ready! Click card to flip.
                      </div>
                      <PassIdCard pass={issuedPass} />
                    </div>
                  ) : (
                    <form onSubmit={handleBookPass} className="space-y-4">
                      <div className="grid sm:grid-cols-3 gap-3">
                        {[
                          { id: 'GENERAL' as const, label: t('General Entry','सामान्य प्रवेश'), mult: 1 },
                          { id: 'FAMILY' as const, label: t('Family (4x)','परिवार (4 सदस्य)'), mult: 3 },
                          { id: 'VIP_ARTISAN' as const, label: 'VIP Artisan', mult: 4.5 },
                        ].map((tier) => (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => setPassType(tier.id)}
                            className={`rounded-2xl border-2 p-3 text-left transition ${
                              passType === tier.id ? 'border-[#E85D04] bg-[#E85D04]/10' : 'border-[#D4A037]/25 bg-white'
                            }`}
                          >
                            <div className="text-xs font-extrabold">{tier.label}</div>
                            <div className="font-serif-editorial text-lg font-bold text-[#0D7A5F]">
                              ₹{Math.round(activeEvent.pass_price * tier.mult)}
                            </div>
                          </button>
                        ))}
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <input required value={holderName} onChange={(e) => setHolderName(e.target.value)} placeholder={t('Full Name on ID Card *','पास पर पूरा नाम *')} className="rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm" />
                        <div className="flex items-center rounded-xl border border-[#D4A037]/35 bg-white overflow-hidden">
                          <span className="px-3 py-2.5 text-xs font-extrabold text-[#171933]/70 bg-[#F2E8D5] border-r border-[#D4A037]/30 select-none">+91</span>
                          <input
                            type="tel"
                            inputMode="numeric"
                            pattern="[0-9]{10}"
                            maxLength={10}
                            value={holderPhone.replace(/^\+91\s*/, '').replace(/\D/g, '').slice(0, 10)}
                            onChange={(e) => setHolderPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            placeholder="10-digit Mobile"
                            className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none font-mono-code"
                          />
                        </div>
                      </div>
                      <button
                        disabled={submitting}
                        className="w-full rounded-xl bg-gradient-to-r from-[#0D7A5F] to-[#10B981] py-3.5 text-sm font-extrabold text-white shadow-lg"
                      >
                        {user ? (submitting ? 'Generating QR Pass...' : t('Confirm & Generate Digital ID Card','पास की पुष्टि करें')) : t('Sign In to Book Pass','पास के लिए लॉग इन करें')}
                      </button>
                    </form>
                  )
                )}

                {modalTab === 'stall' && (
                  <form onSubmit={handleRegisterStall} className="space-y-4">
                    {user && user.role !== 'VENDOR' && user.role !== 'ADMIN' && (
                      <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs text-amber-800 font-semibold">
                        Tip: Stall registrations require a Vendor account. Sign up as a Vendor to showcase your brand!
                      </div>
                    )}
                    <div className="grid sm:grid-cols-2 gap-3">
                      <input required value={stallName} onChange={(e) => setStallName(e.target.value)} placeholder="Shop / Brand Name *" className="rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm" />
                      <select value={stallCat} onChange={(e) => setStallCat(e.target.value)} className="rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm">
                        {Array.from(new Set([...catalog,stallCat])).map(c=><option key={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <select value={spaceSize} onChange={(e) => setSpaceSize(e.target.value)} className="rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm">
                        <option>8x8 ft</option>
                        <option>10x10 ft</option>
                        <option>12x12 ft Corner</option>
                      </select>
                      <label className="flex items-center gap-2 rounded-xl bg-white border border-[#D4A037]/35 px-4 py-2.5 text-xs font-semibold cursor-pointer">
                        <input type="checkbox" checked={needsPower} onChange={(e) => setNeedsPower(e.target.checked)} className="accent-[#E85D04]" />
                        Include Power & Lighting Point
                      </label>
                    </div>
                    {activeEvent.layout?.floors && activeEvent.layout.floors.length > 0 && (
                      <select
                        value={preferredFloor}
                        onChange={(e) => setPreferredFloor(e.target.value)}
                        className="w-full rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm"
                      >
                        <option value="">Preferred Floor (Optional)</option>
                        {activeEvent.layout.floors.map((f, i) => (
                          <option key={f.id || i} value={f.id}>
                            F{i + 1}: {f.name} ({f.stalls} stalls)
                          </option>
                        ))}
                      </select>
                    )}
                    <textarea value={stallDesc} onChange={(e) => setStallDesc(e.target.value)} rows={3} placeholder="Tell visitors about your handmade / Make in India products..." className="w-full rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm" />
                    <button
                      disabled={submitting}
                      className="w-full rounded-xl bg-gradient-to-r from-[#E85D04] to-[#C9184A] py-3.5 text-sm font-extrabold text-white shadow-lg"
                    >
                      {submitting ? 'Submitting...' : `Submit Stall Application (₹${activeEvent.stall_fee.toLocaleString('en-IN')})`}
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
