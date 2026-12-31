import { useEffect, useState } from 'react';
import type { FestivalEvent, User } from '../types';
import { apiFetch } from '../api';
import { getErrorMessage } from '../utils/errors';

type Props = {
  events: FestivalEvent[];
  users: User[];
  manager: User;
  reload: () => void;
  toast: (msg: string, type?: 'error' | 'success') => void;
};
type Ticket = { id: number; full_name: string; message: string; response: string; closed: number };
const card = 'space-y-3 rounded-2xl bg-white p-5 shadow-sm';
const action = 'rounded-lg border px-3 py-2 font-bold text-emerald-800';

export function Operations({ events, users, manager, reload, toast }: Props) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState('');
  const [group, setGroup] = useState<'city' | 'state'>('city');
  const permission = (key: string) =>
    manager.admin_access_level === 'SUPER_ADMIN' || manager.permissions?.includes(key);
  const load = () => {
    if (permission('MANAGE_USERS'))
      apiFetch<{ tickets: Ticket[] }>('/api/v1/admin/support')
        .then((d) => setTickets(d.tickets))
        .catch((e: unknown) => toast(getErrorMessage(e), 'error'));
  };
  useEffect(load, []);
  async function change(path: string, body: object) {
    try {
      await apiFetch('/api/v1/admin/' + path, { method: 'PATCH', body: JSON.stringify(body) });
      toast('Updated');
      reload();
      load();
    } catch (e: unknown) {
      toast(getErrorMessage(e), 'error');
    }
  }
  const totals = new Map<string, { events: number; stalls: number; passes: number }>();
  for (const e of events.filter((e) => e.visibility === 'PUBLIC')) {
    const row = totals.get(e[group]) || { events: 0, stalls: 0, passes: 0 };
    row.events++;
    row.stalls += e.approved_stalls || 0;
    row.passes += e.passes_issued || 0;
    totals.set(e[group], row);
  }
  return (
    <div className="space-y-6 text-sm">
      <h1 className="font-serif-editorial text-3xl font-bold">Marketplace operations</h1>
      {permission('MANAGE_EVENTS') && (
        <section className={card}>
          <h2 className="text-lg font-bold">Festival publication</h2>
          <p>Turn on review in UI &amp; Visibility for new submissions.</p>
          {events
            .filter((e) => e.visibility === 'REVIEW' || e.visibility === 'PUBLIC')
            .sort((a, b) => Number(b.visibility === 'REVIEW') - Number(a.visibility === 'REVIEW'))
            .map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-3 border-t pt-3">
                <details className="min-w-52 flex-1">
                  <summary className="cursor-pointer font-bold">
                    {e.title} · {e.visibility}
                  </summary>
                  <p>
                    {e.organizer_name} · {e.venue}, {e.city} · {e.start_date} – {e.end_date}
                  </p>
                  <p>
                    {e.category} · {e.total_stalls} stalls · {e.description}
                  </p>
                  <img className="mt-2 w-40 rounded-xl" src={e.image_url} alt="Festival cover" />
                </details>
                {e.visibility === 'REVIEW' ? (
                  <>
                    <button
                      className={action}
                      onClick={() => change('publication/' + e.id, { action: 'approve' })}
                    >
                      Approve
                    </button>
                    <button
                      className={action}
                      onClick={() => {
                        const note = prompt('What should the organizer revise?');
                        if (note) change('publication/' + e.id, { action: 'return', note });
                      }}
                    >
                      Return for edits
                    </button>
                  </>
                ) : (
                  <button
                    className={action}
                    onClick={() => change('publication/' + e.id, { action: 'feature', featured: !e.featured })}
                  >
                    {e.featured ? 'Remove feature' : 'Feature'}
                  </button>
                )}
              </div>
            ))}
        </section>
      )}
      {permission('MANAGE_USERS') && (
        <>
          <section className={card}>
            <h2 className="text-lg font-bold">Organizer and maker review</h2>
            <input
              className="w-full rounded-xl border p-2"
              placeholder="Search profiles"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            {users
              .filter(
                (u) =>
                  ['VENDOR', 'ORGANIZER'].includes(u.role) &&
                  [u.full_name, u.business_name, u.organization_name, u.city, u.role]
                    .join(' ')
                    .toLowerCase()
                    .includes(filter.toLowerCase()),
              )
              .map((u) => (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-2" key={u.id}>
                  <div>
                    <b>{u.business_name || u.organization_name || u.full_name}</b> · {u.role}
                    <p>
                      {u.full_name} · {u.city} · {u.gst_or_udyam || 'No registration details'}
                    </p>
                    {u.role === 'VENDOR' && (
                      <a className="underline" target="_blank" rel="noreferrer" href={'/makers/' + u.id}>
                        Review portfolio
                      </a>
                    )}
                  </div>
                  <select
                    className={action}
                    value={u.review_state}
                    onChange={(e) => change('review/' + u.id, { state: e.target.value })}
                  >
                    <option>UNREVIEWED</option>
                    <option>VERIFIED</option>
                    <option>DECLINED</option>
                  </select>
                </div>
              ))}
          </section>
          <section className={card}>
            <h2 className="text-lg font-bold">Reports and disputes</h2>
            {!tickets.length && <p>No reports received.</p>}
            {tickets.map((t) => (
              <div key={t.id} className="space-y-2 border-t pt-2">
                <p>
                  #{t.id} · {t.full_name} · {t.message}
                </p>
                {t.closed ? (
                  <p>Resolved · {t.response}</p>
                ) : (
                  <button
                    className={action}
                    onClick={() => {
                      const response = prompt('Resolution to send to the reporter');
                      if (response) change('support/' + t.id, { response });
                    }}
                  >
                    Reply and resolve
                  </button>
                )}
              </div>
            ))}
          </section>
        </>
      )}
      <section className={card}>
        <h2 className="text-lg font-bold">Published festivals by area</h2>
        <select value={group} className={action} onChange={(e) => setGroup(e.target.value as 'state' | 'city')}>
          <option value="city">City</option>
          <option value="state">State</option>
        </select>
        {Array.from(totals).map(([area, row]) => (
          <p key={area}>
            <b>{area}</b> · {row.events} festivals · {row.stalls} approved stalls · {row.passes} active passes
          </p>
        ))}
      </section>
    </div>
  );
}
