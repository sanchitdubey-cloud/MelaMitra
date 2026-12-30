import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Layers, Store, XCircle } from 'lucide-react';
import { apiFetch } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import { FloorLayoutView } from '../FloorLayoutView';
import { smoothScrollTo } from './shared';
import type { FestivalEvent, StallRegistration, User } from '../../types';

interface StallApplicationsTableProps {
  user: User;
  events: FestivalEvent[];
  stalls: StallRegistration[];
  onReload: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function StallApplicationsTable({ user, events, stalls, onReload, onToast }: StallApplicationsTableProps) {
  const vendorLayoutRef = useRef<HTMLDivElement | null>(null);
  const [choices, setChoices] = useState<Record<number, string>>({});
  const [applicationFilter, setApplicationFilter] = useState('');
  const [powerOnly, setPowerOnly] = useState(false);
  const [openStallLayoutId, setOpenStallLayoutId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<StallRegistration | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (openStallLayoutId !== null) smoothScrollTo(vendorLayoutRef.current);
  }, [openStallLayoutId]);

  const handleStallDecision = async (
    id: number,
    status: 'APPROVED' | 'REJECTED' | 'REVOKED' | 'PENDING',
    reason?: string,
    stage?: string,
  ) => {
    try {
      await apiFetch(`/api/v1/stalls/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason, stage, stallNumber: choices[id] }),
      });
      setChoices({});
      onToast(`Decision saved · ${stage || status}`, 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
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

  const handleWithdrawStall = async (id: number) => {
    try {
      await apiFetch(`/api/v1/stalls/${id}`, { method: 'DELETE' });
      onToast('Pending stall application withdrawn.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const chosen = openStallLayoutId ? stalls.find((st) => st.id === openStallLayoutId) : undefined;

  return (
    <>
      <div className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md overflow-x-auto space-y-4">
        <div className="flex items-center gap-2">
          <Store className="h-5 w-5 text-[#E85D04]" />
          <h3 className="font-serif-editorial text-xl font-bold">
            {user.role === 'VENDOR'
              ? 'My Booked Stalls & Live Venue Layouts'
              : 'Stall Permissions (Approve / Revoke / Reject)'}
          </h3>
        </div>
        <input
          type="search"
          placeholder="Filter by event, brand, category, size or status"
          value={applicationFilter}
          onChange={(e) => setApplicationFilter(e.target.value)}
          className="my-4 w-full rounded-xl border p-3 text-sm"
        />
        {user.role === 'ORGANIZER' && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={powerOnly} onChange={(e) => setPowerOnly(e.target.checked)} />
            Only applications requiring power
          </label>
        )}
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
            {stalls
              .filter(
                (s) =>
                  (!powerOnly || !!s.needs_power) &&
                  [s.event_title, s.category, s.stall_name, s.space_size, s.status, s.stage, s.preferred_floor]
                    .join(' ')
                    .toLowerCase()
                    .includes(applicationFilter.toLowerCase()),
              )
              .map((s) => (
                <tr key={s.id} className="border-b border-[#F2E8D5]">
                  <td className="py-3 pr-4 font-bold">
                    {s.stall_name}
                    <details className="mt-1 min-w-36 max-w-60 text-xs font-normal">
                      <summary className="cursor-pointer font-bold text-[#0D7A5F]">Application details</summary>
                      <Link to={'/makers/' + s.vendor_id} className="underline">
                        Maker portfolio ↗
                      </Link>
                      <p>
                        {s.category} · {s.space_size} · {s.needs_power ? 'Power needed' : 'No power needed'}
                      </p>
                      {s.deadline && <p>Apply by {s.deadline}</p>}
                      <p>
                        {s.event_status} · Setup {s.setup_time || 'TBC'} · Dismantle {s.teardown_time || 'TBC'}
                      </p>
                      <p>
                        Floor preference ·{' '}
                        {(s.layout || events.find((ev) => ev.id === s.event_id)?.layout)?.floors.find(
                          (f) => f.id === s.preferred_floor,
                        )?.name ||
                          s.preferred_floor ||
                          'Any'}
                      </p>
                      <p className="whitespace-pre-wrap break-words">{s.description}</p>
                      <p>
                        {s.vendor_name} {s.vendor_phone}
                      </p>
                    </details>
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#171933]/75">{s.event_title}</td>
                  <td className="py-3 pr-4 font-mono-code text-xs font-bold text-[#0D7A5F]">
                    {s.stall_number || '—'}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        s.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : s.status === 'REVOKED'
                            ? 'bg-amber-100 text-amber-800'
                            : s.status === 'REJECTED'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {s.stage || s.status}
                    </span>
                    {s.rejection_reason && <p className="mt-1 text-xs">{s.rejection_reason}</p>}
                    {user.role === 'VENDOR' && ['OFFERED', 'NEEDS_INFO'].includes(s.stage || '') && (
                      <button
                        className="mt-2 rounded-lg border px-2 py-1"
                        onClick={async () => {
                          const message = prompt('Reply to the organizer');
                          if (!message) return;
                          try {
                            await apiFetch('/api/v1/stalls/' + s.id + '/respond', {
                              method: 'POST',
                              body: JSON.stringify({ message }),
                            });
                            onReload();
                          } catch (err: unknown) {
                            onToast(getErrorMessage(err), 'error');
                          }
                        }}
                      >
                        Reply
                      </button>
                    )}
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
                          <select
                            aria-label={'Assign stall for ' + s.stall_name}
                            value={choices[s.id] || ''}
                            className="min-w-36 rounded-lg border p-1 text-xs"
                            onChange={(e) => setChoices({ ...choices, [s.id]: e.target.value })}
                          >
                            <option value="">{s.stall_number || 'Auto assign'}</option>
                            {events
                              .find((ev) => ev.id === s.event_id)
                              ?.booths?.filter(
                                (b) =>
                                  !b.blocked &&
                                  !b.registration_id &&
                                  (!s.needs_power || b.power) &&
                                  (!b.size || b.size === s.space_size),
                              )
                              .map((b) => (
                                <option value={b.label} key={b.label}>
                                  {b.label} ·{' '}
                                  {events
                                    .find((ev) => ev.id === s.event_id)
                                    ?.layout?.floors.find((f) => f.id === b.floor_id)?.name}
                                </option>
                              ))}
                          </select>
                          {s.status === 'PENDING' &&
                            (['SHORTLISTED', 'WAITLISTED', 'NEEDS_INFO'] as const).map((stage, i) => (
                              <button
                                key={stage}
                                className="rounded-lg border px-2 py-1 text-xs"
                                onClick={() => {
                                  const reason =
                                    stage === 'NEEDS_INFO' ? prompt('What would you like to ask the vendor?') : '';
                                  if (reason !== null) handleStallDecision(s.id, 'PENDING', reason, stage);
                                }}
                              >
                                {['Shortlist', 'Waitlist', 'Request details'][i]}
                              </button>
                            ))}
                          {s.status === 'APPROVED' && choices[s.id] && (
                            <button onClick={() => handleStallDecision(s.id, 'APPROVED')} className="text-xs font-bold">
                              Move stall
                            </button>
                          )}
                          {s.status !== 'APPROVED' && (
                            <button
                              onClick={() => handleStallDecision(s.id, 'APPROVED')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Approve
                            </button>
                          )}
                          {s.status === 'APPROVED' && (
                            <button
                              onClick={() => handleStallDecision(s.id, 'REVOKED')}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-amber-700"
                            >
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
                          onClick={() => setOpenStallLayoutId((cur) => (cur === s.id ? null : s.id))}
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
            {stalls.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-xs text-[#171933]/55">
                  No stall records yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {user.role === 'VENDOR' && chosen && (
          <div ref={vendorLayoutRef} className="pt-2 scroll-mt-24">
            <div className="text-xs font-bold mb-2 text-[#171933]/75">
              Venue Floor Layout for <strong>{chosen.event_title}</strong>:
            </div>
            <FloorLayoutView
              highlight={chosen.stall_number}
              booths={chosen.booths}
              layout={chosen.layout}
              totalStalls={chosen.total_stalls}
            />
          </div>
        )}
      </div>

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
              Are you sure you want to permanently reject <strong>{rejectTarget.stall_name}</strong> for{' '}
              <strong>{rejectTarget.event_title}</strong>? Once rejected, this stall cannot be approved again.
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
    </>
  );
}
