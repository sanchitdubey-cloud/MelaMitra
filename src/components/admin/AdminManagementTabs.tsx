import { useState } from 'react';
import { Ban, CheckCircle2, Trash2, XCircle } from 'lucide-react';
import { apiFetch } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import type { FestivalEvent, FestivalPass, StallRegistration, User } from '../../types';

type ToastFn = (msg: string, type?: 'success' | 'error') => void;

export function AdminEventsTab({
  events,
  onReload,
  onToast,
}: {
  events: FestivalEvent[];
  onReload: () => void;
  onToast: ToastFn;
}) {
  const handleUpdateEventStatus = async (ev: FestivalEvent, status: string) => {
    try {
      await apiFetch(`/api/v1/admin/events/${ev.id}`, { method: 'PUT', body: JSON.stringify({ status }) });
      onToast(`Event marked ${status}.`, 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteEvent = async (id: number) => {
    if (!confirm('Archive this festival? Records will be kept and the festival will become read only.')) return;
    try {
      await apiFetch(`/api/v1/admin/events/${id}`, { method: 'DELETE' });
      onToast('Event archived.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm overflow-x-auto">
      <h1 className="font-display text-2xl mb-4">Events Management ({events.length})</h1>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b text-[#171933]/55 uppercase">
            <th className="py-2 pr-3">Title</th>
            <th className="py-2 pr-3">Organizer</th>
            <th className="py-2 pr-3">City</th>
            <th className="py-2 pr-3">Slots</th>
            <th className="py-2 pr-3">Status</th>
            <th className="py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {events.map((ev) => (
            <tr key={ev.id} className="border-b border-[#F2E8D5]">
              <td className="py-3 pr-3 font-bold">{ev.title}</td>
              <td className="py-3 pr-3">{ev.organizer_name}</td>
              <td className="py-3 pr-3">{ev.city}</td>
              <td className="py-3 pr-3">
                {ev.approved_stalls || 0}/{ev.total_stalls}
              </td>
              <td className="py-3 pr-3">
                <span>{ev.visibility} </span>
                <select
                  disabled={ev.visibility !== 'PUBLIC'}
                  value={ev.status}
                  onChange={(e) => handleUpdateEventStatus(ev, e.target.value)}
                  className="rounded-lg border border-[#D4A037]/40 px-2 py-1 text-[11px]"
                >
                  <option>OPEN</option>
                  <option>UPCOMING</option>
                  <option>COMPLETED</option>
                  <option>CANCELLED</option>
                </select>
              </td>
              <td className="py-3">
                <button
                  disabled={ev.visibility === 'ARCHIVED'}
                  title="Archive event"
                  onClick={() => handleDeleteEvent(ev.id)}
                  className="text-red-600 hover:text-red-800"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminUsersTab({
  users,
  currentUserId,
  onReload,
  onToast,
}: {
  users: User[];
  currentUserId: number;
  onReload: () => void;
  onToast: ToastFn;
}) {
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const filteredUsers = users.filter((u) => userRoleFilter === 'ALL' || u.role === userRoleFilter);

  const handleToggleUser = async (id: number) => {
    try {
      const r = await apiFetch<{ active: number }>(`/api/v1/admin/users/${id}/toggle`, { method: 'PATCH' });
      onToast(r.active ? 'User enabled.' : 'User disabled.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteUser = async (id: number) => {
    try {
      await apiFetch(`/api/v1/admin/users/${id}`, { method: 'DELETE' });
      onToast('User deleted.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm overflow-x-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl">Users Management ({filteredUsers.length})</h1>
        <div className="flex gap-1.5">
          {['ALL', 'ORGANIZER', 'VENDOR', 'CUSTOMER', 'ADMIN'].map((r) => (
            <button
              key={r}
              onClick={() => setUserRoleFilter(r)}
              className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                userRoleFilter === r ? 'bg-[#171933] text-[#F4D06F]' : 'bg-[#F2E8D5]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b text-[#171933]/55 uppercase">
            <th className="py-2 pr-3">Name</th>
            <th className="py-2 pr-3">Email</th>
            <th className="py-2 pr-3">Role</th>
            <th className="py-2 pr-3">Status</th>
            <th className="py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {filteredUsers.map((u) => (
            <tr key={u.id} className="border-b border-[#F2E8D5]">
              <td className="py-2.5 pr-3 font-bold">{u.full_name}</td>
              <td className="py-2.5 pr-3">{u.email}</td>
              <td className="py-2.5 pr-3 font-bold text-[#E85D04]">{u.role}</td>
              <td className="py-2.5 pr-3">
                {u.active === 0 ? (
                  <span className="text-red-600 font-bold">DISABLED</span>
                ) : (
                  <span className="text-emerald-700 font-bold">ACTIVE</span>
                )}
              </td>
              <td className="py-2.5 flex gap-2">
                {u.id !== currentUserId && (
                  <>
                    <button
                      onClick={() => handleToggleUser(u.id)}
                      title="Enable/Disable"
                      className="rounded bg-[#171933] p-1 text-[#F4D06F]"
                    >
                      <Ban className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteUser(u.id)}
                      title="Delete"
                      className="rounded bg-red-600 p-1 text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminRegistrationsTab({
  stalls,
  passes,
  onReload,
  onToast,
}: {
  stalls: StallRegistration[];
  passes: FestivalPass[];
  onReload: () => void;
  onToast: ToastFn;
}) {
  const handleStallStatus = async (id: number, status: string) => {
    const reason =
      status === 'REJECTED' || stalls.find((s) => s.id === id)?.status === 'REJECTED'
        ? prompt('Decision reason for the vendor')
        : '';
    if (reason === null) return;
    try {
      await apiFetch(`/api/v1/admin/stalls/${id}`, { method: 'PATCH', body: JSON.stringify({ status, reason }) });
      onToast(`Stall updated -> ${status}.`, 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handlePassStatus = async (id: number, payload: { status?: string; checkedIn?: boolean }) => {
    try {
      await apiFetch(`/api/v1/admin/passes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      onToast('Pass updated.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm overflow-x-auto">
        <h2 className="font-serif-editorial text-xl font-bold mb-3">Stall Registrations ({stalls.length})</h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b text-[#171933]/55 uppercase">
              <th className="py-2 pr-3">Stall</th>
              <th className="py-2 pr-3">Event</th>
              <th className="py-2 pr-3">Vendor</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {stalls.map((s) => (
              <tr key={s.id} className="border-b border-[#F2E8D5]">
                <td className="py-2.5 pr-3 font-bold">{s.stall_name}</td>
                <td className="py-2.5 pr-3">{s.event_title}</td>
                <td className="py-2.5 pr-3">{s.vendor_name}</td>
                <td className="py-2.5 pr-3 font-bold">{s.status}</td>
                <td className="py-2.5 flex gap-1.5">
                  <button
                    onClick={() => handleStallStatus(s.id, 'APPROVED')}
                    className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => handleStallStatus(s.id, 'REVOKED')}
                    className="rounded bg-amber-600 px-2 py-1 text-[10px] font-bold text-white"
                  >
                    Revoke
                  </button>
                  <button
                    onClick={() => handleStallStatus(s.id, 'REJECTED')}
                    className="rounded bg-red-600 px-2 py-1 text-[10px] font-bold text-white"
                  >
                    Reject
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm overflow-x-auto">
        <h2 className="font-serif-editorial text-xl font-bold mb-3">Customer Passes ({passes.length})</h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b text-[#171933]/55 uppercase">
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3">Holder</th>
              <th className="py-2 pr-3">Event</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {passes.map((p) => (
              <tr key={p.id} className="border-b border-[#F2E8D5]">
                <td className="py-2.5 pr-3 font-mono-code font-bold">{p.pass_code}</td>
                <td className="py-2.5 pr-3">{p.holder_name}</td>
                <td className="py-2.5 pr-3">{p.event_title}</td>
                <td className="py-2.5 pr-3">
                  {p.status || 'ACTIVE'} {p.checked_in ? '· IN' : ''}
                </td>
                <td className="py-2.5 flex gap-1.5">
                  <button
                    disabled={!!p.checked_in || p.status === 'CANCELLED'}
                    onClick={() => handlePassStatus(p.id, { checkedIn: true })}
                    className="rounded bg-[#0D7A5F] p-1 text-white"
                    title="Check In"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    disabled={!!p.admitted || p.status === 'CANCELLED'}
                    onClick={() => handlePassStatus(p.id, { status: 'CANCELLED' })}
                    className="rounded bg-red-600 p-1 text-white"
                    title="Cancel"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
