import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { apiFetch } from '../api';
import { todayIST } from '../utils/date';
import { getErrorMessage } from '../utils/errors';
import { MakerPage } from './Community';
import { EventCard } from './events/EventCard';
import { EventFiltersBar } from './events/EventFiltersBar';
import { EventDetailModal } from './events/EventDetailModal';
import { Button, EmptyState, ErrorState, SkeletonGrid } from './ui';
import type { FestivalEvent, FestivalPass, SiteSettings, StallRegistration, User } from '../types';

interface EventsExplorerProps {
  user: User | null;
  initialEvent?: FestivalEvent | null;
  onClearInitial?: () => void;
  onRequireAuth: (mode?: 'login' | 'signup', role?: 'VENDOR' | 'CUSTOMER') => void;
  onChanged: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

function canApply(event: FestivalEvent) {
  const today = todayIST();
  return !!(
    event.accepting &&
    !event.inventory_review &&
    !event.application &&
    (!event.deadline || event.deadline >= today)
  );
}

interface EventsListResponse {
  events: FestivalEvent[];
  filters: { states: string[]; categories: string[] };
  pagination: { totalPages: number };
}

export function EventsExplorer({
  user,
  initialEvent,
  onClearInitial,
  onRequireAuth,
  onChanged,
  onToast,
}: EventsExplorerProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const initial = new URLSearchParams(location.search);

  const [from, setFrom] = useState(initial.get('from') || '');
  const [to, setTo] = useState(initial.get('to') || '');
  const [available, setAvailable] = useState(initial.get('available') === '1');
  const [near, setNear] = useState<GeolocationCoordinates | null>(null);
  const [failure, setFailure] = useState('');
  const [detailError, setDetailError] = useState('');
  const intent = useRef<'pass' | 'stall' | null>(null);
  const [hi, setHi] = useState(localStorage.getItem('mm-language') === 'hi');
  const t = (en: string, hindi: string) => (hi ? hindi : en);

  const closeEvent = () => {
    setActiveEvent(null);
    navigate('/events' + location.search);
  };
  const openEvent = (event: FestivalEvent) => navigate('/events/' + event.slug + location.search);

  const [catalog, setCatalog] = useState<string[]>([]);
  useEffect(() => {
    apiFetch<{ settings: SiteSettings }>('/api/v1/settings')
      .then((d) => setCatalog(d.settings.categories?.split(',').map((c) => c.trim()).filter(Boolean) || []))
      .catch(() => {});
  }, []);

  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [q, setQ] = useState(initial.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(initial.get('q') || '');
  const [stateFilter, setStateFilter] = useState(initial.get('state') || 'ALL');
  const [categoryFilter, setCategoryFilter] = useState(initial.get('category') || 'ALL');
  const [sort, setSort] = useState(initial.get('sort') || 'date_asc');
  const [page, setPage] = useState(Math.max(1, Number(initial.get('page')) || 1));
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
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    if (!activeEvent) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeEvent();
    };
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = oldOverflow;
      window.removeEventListener('keydown', onKey);
    };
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

  useEffect(() => {
    if (path.startsWith('/makers/')) return;
    const abort = new AbortController();
    setLoading(true);
    setFailure('');
    const params = new URLSearchParams({
      q: debouncedQ,
      state: stateFilter,
      category: categoryFilter,
      sort,
      page: String(page),
      from,
      to,
      available: available ? '1' : '0',
    });
    const filters = new URLSearchParams(params);
    for (const [key, val] of params) {
      if (
        !val ||
        (['state', 'category'].includes(key) && val === 'ALL') ||
        (key === 'sort' && val === 'date_asc') ||
        (key === 'page' && val === '1') ||
        (key === 'available' && val === '0')
      ) {
        filters.delete(key);
      }
    }
    const nextSearch = filters.size ? '?' + filters : '';
    if (path.startsWith('/events') && location.search !== nextSearch) {
      navigate(path + nextSearch, { replace: true });
    }
    params.set('limit', '6');
    if (near) {
      params.set('lat', String(near.latitude));
      params.set('lng', String(near.longitude));
    }
    apiFetch<EventsListResponse>('/api/v1/events?' + params, { signal: abort.signal })
      .then((data) => {
        if (abort.signal.aborted) return;
        setEvents(data.events);
        setStates(data.filters.states);
        setCategories(data.filters.categories);
        setTotalPages(data.pagination.totalPages);
      })
      .catch((e: unknown) => {
        if (!abort.signal.aborted) setFailure(getErrorMessage(e));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [debouncedQ, stateFilter, categoryFilter, sort, page, from, to, available, near, user?.id, path]);

  useEffect(() => {
    setActiveEvent(null);
    setApprovedStalls([]);
    setIssuedPass(null);
    setDetailError('');
    setPreferredFloor('');
    setSpaceSize('10x10 ft');
    setNeedsPower(true);
    setStallDesc('');
    setPassType('GENERAL');
    const slug = path.match(/^\/events\/([^/]+)/)?.[1];
    if (!slug) {
      intent.current = null;
      return;
    }
    const abort = new AbortController();
    apiFetch<{ event: FestivalEvent; stalls: StallRegistration[] }>('/api/v1/events/' + encodeURIComponent(slug), {
      signal: abort.signal,
    })
      .then((data) => {
        if (abort.signal.aborted) return;
        setActiveEvent(data.event);
        setApprovedStalls(data.stalls);
        const requested = intent.current;
        setModalTab(
          data.event.accepting &&
            ((requested === 'stall' && user?.role === 'VENDOR' && canApply(data.event)) ||
              (requested === 'pass' && user?.role === 'CUSTOMER'))
            ? requested
            : 'overview',
        );
        intent.current = null;
        if (user?.role === 'VENDOR') {
          setStallCat(user.category_focus || 'Handloom & Textiles');
          setStallName(user.business_name || '');
          setStallDesc(user.bio || '');
        }
      })
      .catch((e: unknown) => {
        if (!abort.signal.aborted) setDetailError(getErrorMessage(e));
      });
    return () => abort.abort();
  }, [path, user?.id]);

  const signIn = (action: 'stall' | 'pass') => {
    intent.current = action;
    onRequireAuth('login', action === 'stall' ? 'VENDOR' : 'CUSTOMER');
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
      setIssuedPass(data.pass);
      onToast(`Pass ${data.pass.pass_code} issued!`, 'success');
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterStall = async (e: FormEvent, quick = false) => {
    e.preventDefault();
    if (!user) return signIn('stall');
    if (!activeEvent || submitting || !canApply(activeEvent)) return;
    const fields = quick
      ? {
          stallName: user.business_name,
          category: user.category_focus,
          description: user.bio,
          spaceSize: '10x10 ft',
          needsPower: true,
          preferredFloor: '',
        }
      : { stallName, category: stallCat, description: stallDesc, spaceSize, needsPower, preferredFloor };
    setSubmitting(true);
    try {
      const { stall } = await apiFetch<{ stall: StallRegistration }>('/api/v1/stalls', {
        method: 'POST',
        body: JSON.stringify({ eventId: activeEvent.id, ...fields }),
      });
      onChanged();
      const status = stall.stage === 'WAITLISTED' ? 'You are on the waitlist.' : 'Pending organizer approval.';
      onToast('Application recorded. ' + status, 'success');
      setActiveEvent((current) => (current?.id === activeEvent.id ? { ...current, application: stall } : current));
      setModalTab('overview');
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const makerId = path.match(/^\/makers\/(\d+)/)?.[1];
  if (makerId) {
    return (
      <MakerPage id={makerId} key={makerId} user={user} toast={onToast} login={() => onRequireAuth('login', 'CUSTOMER')} />
    );
  }

  return (
    <section className="min-h-screen bg-jali pt-28 pb-24 px-6">
      <div className="mx-auto max-w-7xl">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="text-center max-w-3xl mx-auto">
          <span className="text-xs font-extrabold uppercase tracking-[0.28em] text-[#E85D04]">
            {t('Pan-India Festival Directory', 'भारत के मेले')}
          </span>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl text-[#171933]">
            {t('Discover Living Brand Festivals', 'अपने शहर के मेले खोजें')}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#171933]/70">
            {t(
              'Filter by state, industry category, or date. Book your holographic QR pass or register your growing startup or brand stall.',
              'राज्य, श्रेणी या तारीख के अनुसार खोजें। पास बुक करें या अपने ब्रांड स्टॉल के लिए आवेदन दें।',
            )}
          </p>
        </motion.div>

        <EventFiltersBar
          q={q}
          onQChange={setQ}
          stateFilter={stateFilter}
          onStateChange={setStateFilter}
          states={states}
          sort={sort}
          onSortChange={setSort}
          from={from}
          onFromChange={setFrom}
          to={to}
          onToChange={setTo}
          near={near}
          onToggleNear={() =>
            near
              ? setNear(null)
              : navigator.geolocation?.getCurrentPosition(
                  (p) => {
                    setNear(p.coords);
                    setPage(1);
                  },
                  () => onToast('Location unavailable. Search by city.', 'error'),
                )
          }
          available={available}
          onAvailableChange={setAvailable}
          hi={hi}
          onToggleHi={() => {
            localStorage.setItem('mm-language', hi ? 'en' : 'hi');
            setHi(!hi);
          }}
          categories={categories}
          categoryFilter={categoryFilter}
          onCategoryChange={setCategoryFilter}
          onResetPage={() => setPage(1)}
          t={t}
        />

        {detailError && (
          <p role="alert">
            {detailError} <button onClick={closeEvent}>Close</button>
          </p>
        )}

        {/* Events Grid */}
        {failure ? (
          <div className="mt-10">
            <ErrorState message={failure} onRetry={() => window.location.reload()} />
          </div>
        ) : loading ? (
          <div className="mt-10">
            <SkeletonGrid count={6} />
          </div>
        ) : events.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              title={t('No matching festivals found', 'कोई मेला नहीं मिला')}
              description={t(
                'Try clearing your search or choosing another state or category.',
                'दूसरा राज्य चुनें या खोज बदलें।',
              )}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQ('');
                    setDebouncedQ('');
                    setStateFilter('ALL');
                    setCategoryFilter('ALL');
                    setFrom('');
                    setTo('');
                    setAvailable(false);
                    setNear(null);
                    setPage(1);
                  }}
                >
                  {t('Clear all filters', 'सभी फ़िल्टर हटाएँ')}
                </Button>
              }
            />
          </div>
        ) : (
          <div className="mt-10 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev, i) => (
              <EventCard key={ev.id} event={ev} index={i} onOpen={openEvent} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex justify-center gap-2">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i + 1}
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

      <EventDetailModal
        activeEvent={activeEvent}
        approvedStalls={approvedStalls}
        catalog={catalog}
        modalTab={modalTab}
        onTabChange={setModalTab}
        issuedPass={issuedPass}
        passType={passType}
        onPassTypeChange={setPassType}
        holderName={holderName}
        onHolderNameChange={setHolderName}
        holderPhone={holderPhone}
        onHolderPhoneChange={setHolderPhone}
        stallName={stallName}
        onStallNameChange={setStallName}
        stallCat={stallCat}
        onStallCatChange={setStallCat}
        stallDesc={stallDesc}
        onStallDescChange={setStallDesc}
        spaceSize={spaceSize}
        onSpaceSizeChange={setSpaceSize}
        preferredFloor={preferredFloor}
        onPreferredFloorChange={setPreferredFloor}
        needsPower={needsPower}
        onNeedsPowerChange={setNeedsPower}
        submitting={submitting}
        user={user}
        path={path}
        canApply={canApply}
        onClose={closeEvent}
        onSignIn={signIn}
        onBookPass={handleBookPass}
        onRegisterStall={handleRegisterStall}
        onUpdateEvent={setActiveEvent}
        onToast={onToast}
        t={t}
      />
    </section>
  );
}
