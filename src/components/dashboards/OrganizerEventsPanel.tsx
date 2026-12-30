import { lazy, Suspense } from 'react';
import { Copy, Edit3, Trash2 } from 'lucide-react';
import { apiFetch } from '../../api';
import { todayIST } from '../../utils/date';
import { getErrorMessage } from '../../utils/errors';
import type { FestivalEvent } from '../../types';

const OrganizerChart = lazy(() => import('./OrganizerChart').then((m) => ({ default: m.OrganizerChart })));

interface OrganizerEventsPanelProps {
  events: FestivalEvent[];
  onEdit: (ev: FestivalEvent) => void;
  onReload: () => Promise<void> | void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function OrganizerEventsPanel({ events, onEdit, onReload, onToast }: OrganizerEventsPanelProps) {
  const previousEditions = new Map(events.map((event) => [event.id, event]));
  const today = todayIST();

  const outreach = async (id: number, kind: string) => {
    const returning = kind === 'returning';
    if (
      returning &&
      !confirm(
        'Invite up to 100 approved exhibitors from the prior edition? Vendors who already applied or received an invite will be skipped.',
      )
    ) {
      return;
    }
    const message = returning
      ? 'Invitation'
      : prompt(kind === 'invite' ? 'Registered vendor emails, separated by commas' : 'Message for all participants');
    if (!message?.trim()) return;
    try {
      const d = await apiFetch<{ invited?: number }>('/api/v1/events/' + id + '/outreach', {
        method: 'POST',
        body: JSON.stringify({ kind, message, emails: kind === 'invite' ? message.split(',') : undefined }),
      });
      if (returning || kind === 'invite') {
        onToast((d.invited ?? 0) + ' new invitations');
        await onReload();
      } else {
        onToast('Update sent');
      }
    } catch (e: unknown) {
      onToast(getErrorMessage(e), 'error');
    }
  };

  const handleDuplicateEvent = async (id: number) => {
    try {
      await apiFetch(`/api/v1/events/${id}/duplicate`, { method: 'POST' });
      onToast('Private draft created. Choose new dates before publishing.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteEvent = async (id: number) => {
    if (!confirm('Archive this festival? Records will be kept and the festival will become read only.')) return;
    try {
      await apiFetch(`/api/v1/events/${id}`, { method: 'DELETE' });
      onToast('Event archived.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md">
        <h3 className="font-serif-editorial text-xl font-bold mb-4">My Hosted Festivals ({events.length})</h3>
        <div className="space-y-3">
          {events.map((ev) => {
            const previous = ev.previous_event_id ? previousEditions.get(ev.previous_event_id) : undefined;
            const total = previous?.approved_stalls || 0;
            const returning = ev.returning_vendors || 0;
            return (
              <div
                key={ev.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#D4A037]/25 bg-[#FBF6EC] p-4"
              >
                <div>
                  {ev.visibility === 'PUBLIC' &&
                    ['OPEN', 'UPCOMING'].includes(ev.status) &&
                    ev.end_date >= today && (
                      <div className="mb-2 flex flex-wrap gap-3 text-xs font-bold text-emerald-800">
                        <button onClick={() => outreach(ev.id, 'invite')}>Invite vendors</button>
                        {!!ev.previous_event_id && (
                          <button onClick={() => outreach(ev.id, 'returning')}>Invite previous exhibitors</button>
                        )}
                        <button onClick={() => outreach(ev.id, 'notice')}>Announce</button>
                        <button onClick={() => outreach(ev.id, 'urgent')} className="text-red-800">
                          Urgent update
                        </button>
                      </div>
                    )}
                  {!!ev.invited && (
                    <p className="mb-1 text-xs">
                      {ev.invited_applied} of {ev.invited} invited makers applied
                    </p>
                  )}
                  {!!ev.inventory_review && (
                    <p className="text-sm text-red-700">
                      Review existing stall assignments, then save the floor layout to reopen applications.
                    </p>
                  )}
                  <div className="font-bold text-[#171933]">{ev.title}</div>
                  <div className="text-xs text-[#171933]/65">
                    {ev.visibility} · {ev.status} · {ev.start_date} · {ev.city}, {ev.state} · Floors:{' '}
                    <strong>{ev.layout?.floors?.length || 1}</strong> · Stalls:{' '}
                    <strong>
                      {ev.approved_stalls || 0}/{ev.total_stalls}
                    </strong>{' '}
                    · Passes: <strong>{ev.passes_issued || 0}</strong> · Admitted:{' '}
                    <strong>{ev.arrivals || 0}</strong>
                  </div>
                  {previous && (
                    <div className="mt-2 text-xs text-emerald-900">
                      <p>
                        Compared with {previous.title} · {previous.start_date}
                      </p>
                      <p>
                        Admissions {previous.arrivals || 0} then, {ev.arrivals || 0} now
                      </p>
                      {total > 0 && (
                        <p>
                          {returning} of {total} previous exhibitors approved again (
                          {Math.round((100 * returning) / total)}%)
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 self-start sm:self-center">
                  <button
                    disabled={ev.visibility === 'ARCHIVED'}
                    onClick={async () => {
                      if (['SCHEDULED', 'REVIEW'].includes(ev.visibility)) {
                        if (!confirm('Withdraw this edition to drafts to make changes?')) return;
                        try {
                          await apiFetch('/api/v1/events/' + ev.id, {
                            method: 'PUT',
                            body: JSON.stringify({ withdraw: true }),
                          });
                          await onReload();
                          onEdit({ ...ev, visibility: 'DRAFT' });
                        } catch (e: unknown) {
                          onToast(getErrorMessage(e), 'error');
                        }
                      } else onEdit(ev);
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
                    disabled={ev.visibility === 'ARCHIVED'}
                    onClick={() => handleDeleteEvent(ev.id)}
                    title="Archive event"
                    className="inline-flex items-center justify-center rounded-full border border-red-200 bg-white px-2.5 py-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {events.length === 0 && <p className="text-xs text-[#171933]/60">You have not hosted any events yet.</p>}
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex items-center justify-center rounded-3xl border border-[#D4A037]/25 bg-white p-6 text-xs text-[#171933]/55 shadow-md">
            Loading chart…
          </div>
        }
      >
        <OrganizerChart events={events} />
      </Suspense>
    </div>
  );
}
