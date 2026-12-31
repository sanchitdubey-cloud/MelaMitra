import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Plus, ShieldCheck } from 'lucide-react';
import { apiFetch, downloadCsv } from '../api';
import { getErrorMessage } from '../utils/errors';
import { CollectionPanel } from './Community';
import { HostEventForm } from './dashboards/HostEventForm';
import { EditEventForm } from './dashboards/EditEventForm';
import { OrganizerEventsPanel } from './dashboards/OrganizerEventsPanel';
import { StallApplicationsTable } from './dashboards/StallApplicationsTable';
import { CustomerPassesView } from './dashboards/CustomerPassesView';
import { NotificationsInbox } from './dashboards/NotificationsInbox';
import { smoothScrollTo } from './dashboards/shared';
import type { FestivalEvent, FestivalPass, NotificationItem, SiteSettings, StallRegistration, User } from '../types';

interface DashboardsProps {
  user: User;
  onToast: (msg: string, type?: 'success' | 'error') => void;
  onSettingsUpdated?: (s: SiteSettings) => void;
  scrollToNotifs?: number;
  onCountsChange?: (entityCount: number, notifCount: number) => void;
}

export function Dashboards({ user, onToast, scrollToNotifs = 0, onCountsChange }: DashboardsProps) {
  const notifSectionRef = useRef<HTMLDivElement | null>(null);
  const [events, setEvents] = useState<FestivalEvent[]>([]);
  const [stalls, setStalls] = useState<StallRegistration[]>([]);
  const [passes, setPasses] = useState<FestivalPass[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showHostForm, setShowHostForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<FestivalEvent | null>(null);
  const [catalog, setCatalog] = useState<string[]>([]);

  const loadData = async () => {
    try {
      const notifRes = await apiFetch<{ notifications: NotificationItem[]; unread: number }>(
        '/api/v1/notifications/mine',
      );
      setNotifications(notifRes.notifications);
      const nCount = notifRes.unread;

      if (user.role === 'CUSTOMER') {
        const passRes = await apiFetch<{ passes: FestivalPass[] }>('/api/v1/passes/mine');
        setPasses(passRes.passes);
        onCountsChange?.(passRes.passes.filter((p) => p.status === 'ACTIVE').length, nCount);
      } else if (user.role === 'VENDOR') {
        const stallRes = await apiFetch<{ stalls: StallRegistration[] }>('/api/v1/stalls/mine');
        setStalls(stallRes.stalls);
        onCountsChange?.(stallRes.stalls.filter((s) => ['PENDING', 'APPROVED'].includes(s.status)).length, nCount);
      } else if (user.role === 'ORGANIZER') {
        const orgRes = await apiFetch<{
          events: FestivalEvent[];
          stalls: StallRegistration[];
          passes: FestivalPass[];
        }>('/api/v1/organizer/overview');
        setEvents(orgRes.events);
        setStalls(orgRes.stalls);
        setPasses(orgRes.passes);
        onCountsChange?.(orgRes.events.filter((e) => e.visibility !== 'ARCHIVED').length, nCount);
      }
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id, user.role]);

  useEffect(() => {
    apiFetch<{ settings: SiteSettings }>('/api/v1/settings')
      .then((d) => setCatalog(d.settings.categories?.split(',').map((x) => x.trim()).filter(Boolean) || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (scrollToNotifs > 0) smoothScrollTo(notifSectionRef.current);
  }, [scrollToNotifs]);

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
            <h1 className="mt-2 font-display text-2xl sm:text-4xl text-brass-gradient">Namaste, {user.full_name}</h1>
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
              <button
                onClick={() => downloadCsv('stalls')}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D06F]/40 bg-white/5 px-4 py-2 text-xs font-bold text-[#F4D06F]"
              >
                <Download className="h-3.5 w-3.5" /> My Stalls CSV
              </button>
              <button
                onClick={() => downloadCsv('passes')}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D06F]/40 bg-white/5 px-4 py-2 text-xs font-bold text-[#F4D06F]"
              >
                <Download className="h-3.5 w-3.5" /> My Passes CSV
              </button>
            </div>
          )}
        </motion.div>

        <CollectionPanel user={user} toast={onToast} />

        {user.role === 'ORGANIZER' && showHostForm && (
          <HostEventForm
            user={user}
            catalog={catalog}
            onSaved={() => {
              setShowHostForm(false);
              loadData();
            }}
            onCancel={() => setShowHostForm(false)}
            onToast={onToast}
          />
        )}

        {user.role === 'ORGANIZER' && (
          <>
            <OrganizerEventsPanel
              events={events}
              onEdit={setEditingEvent}
              onReload={loadData}
              onToast={onToast}
            />
            {editingEvent && (
              <EditEventForm
                key={editingEvent.id}
                initialEvent={editingEvent}
                onSaved={() => {
                  setEditingEvent(null);
                  loadData();
                }}
                onReload={loadData}
                onClose={() => setEditingEvent(null)}
                onToast={onToast}
              />
            )}
          </>
        )}

        {(user.role === 'ORGANIZER' || user.role === 'VENDOR') && (
          <StallApplicationsTable
            user={user}
            events={events}
            stalls={stalls}
            onReload={loadData}
            onToast={onToast}
          />
        )}

        {user.role === 'CUSTOMER' && (
          <CustomerPassesView passes={passes} onReload={loadData} onToast={onToast} />
        )}

        <NotificationsInbox
          sectionRef={notifSectionRef}
          notifications={notifications}
          onReload={loadData}
          onToast={onToast}
        />
      </div>
    </section>
  );
}
