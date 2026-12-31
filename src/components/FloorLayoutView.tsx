import { useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import type { Booth, EventLayout } from '../types';
import { apiFetch } from '../api';
import { getErrorMessage } from '../utils/errors';

interface Props {
  layout?: EventLayout;
  booths?: Booth[];
  highlight?: string | null;
  totalStalls?: number;
  editEvent?: number;
  onUpdate?: (items: Booth[]) => void;
}

export function FloorLayoutView({ layout, booths = [], highlight, totalStalls, editEvent, onUpdate }: Props) {
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState('');
  const [list, setList] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState('');
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(100);
  const floors = layout?.floors || [];
  const chosen = booths.find((b) => b.label === selected);
  const hi = localStorage.getItem('mm-language') === 'hi';
  const total = booths.filter((b) => b.stall_name).length;
  const exact = booths.some((b) => b.label.toLowerCase() === q.trim().toLowerCase());
  const show = (b: Booth) =>
    exact
      ? b.label.toLowerCase() === q.trim().toLowerCase()
      : [b.label, b.stall_name, b.category].join(' ').toLowerCase().includes(q.trim().toLowerCase());
  async function update(label: string, body: object) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await apiFetch<{ booths: Booth[] }>(
        '/api/v1/events/' + editEvent + '/booths/' + encodeURIComponent(label),
        {
          method: 'PATCH',
          body: JSON.stringify(body),
        },
      );
      onUpdate?.(data.booths);
    } catch (e: unknown) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  if (!floors.length) return <p>Layout pending · {totalStalls} stalls</p>;
  return (
    <section className="space-y-4 rounded-2xl bg-[#F9F5EA] p-4 text-left text-[#171933]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-serif-editorial text-xl font-bold">{hi ? 'स्थल का नक्शा' : 'Venue guide'}</h4>
        <span className="text-xs font-bold">
          {total} {hi ? 'प्रदर्शक' : total === 1 ? 'exhibitor' : 'exhibitors'} ·{' '}
          {floors.reduce((n, f) => n + f.stalls, 0)} {hi ? 'स्टॉल' : 'stalls'}
        </span>
      </div>
      <div className="flex gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-white px-3">
          <Search size={16} />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={hi ? 'स्टॉल या ब्रांड खोजें' : 'Find a stall, startup or brand'}
            className="min-w-0 flex-1 py-2 text-sm outline-none"
          />
        </label>
        <button
          type="button"
          onClick={() => setList(!list)}
          className="rounded-xl bg-[#171933] px-3 text-xs font-bold text-white"
        >
          {hi ? (list ? 'नक्शा' : 'सूची') : list ? 'Grid view' : 'List view'}
        </button>
      </div>
      <div className="flex flex-wrap gap-4 text-xs font-semibold">
        <span className="inline-flex items-center gap-1">
          <MapPin size={15} />
          {layout?.entryGate}
        </span>
        <span>{layout?.stageLabel}</span>
      </div>
      {editEvent && (
        <p className="text-xs">
          Drag stalls within a floor to swap their positions. Select a stall to edit its facilities. These changes
          save immediately. Save floor edits first.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3" role="list" aria-label="Stall availability legend">
          <span role="listitem" className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded-sm bg-white border border-[#171933]/35" aria-hidden="true" />
            {hi ? 'उपलब्ध' : 'Available'}
          </span>
          <span role="listitem" className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded-sm bg-[#0D7A5F]" aria-hidden="true" />
            {hi ? 'आवंटित' : 'Assigned'}
          </span>
          <span role="listitem" className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded-sm bg-[#E85D04]" aria-hidden="true" />
            {hi ? 'चयनित' : 'Selected'}
          </span>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg bg-white p-0.5 border border-[#171933]/15">
          <button
            type="button"
            aria-label="Zoom out venue map"
            onClick={() => setZoom((z) => Math.max(80, z - 15))}
            className="min-h-[28px] min-w-[28px] rounded px-1.5 font-bold hover:bg-[#F2E8D5]"
          >
            −
          </button>
          <span className="px-1 font-mono-code text-[11px]">{zoom}%</span>
          <button
            type="button"
            aria-label="Zoom in venue map"
            onClick={() => setZoom((z) => Math.min(130, z + 15))}
            className="min-h-[28px] min-w-[28px] rounded px-1.5 font-bold hover:bg-[#F2E8D5]"
          >
            +
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div style={{ zoom: `${zoom}%` }} className="space-y-4">
      {floors.map((f) => {
        const cells = booths.filter((b) => b.floor_id === f.id && show(b));
        return (
          <div key={f.id} className="space-y-2 border-l-4 pl-3" style={{ borderColor: f.color }}>
            <div className="text-sm font-bold">
              {f.name} · {f.stalls}
            </div>
            <div className={list ? 'grid gap-1' : 'grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-6'}>
              {cells.map((b) => (
                <button
                  key={b.label}
                  type="button"
                  draggable={!!editEvent}
                  onDragStart={() => setDrag(b.label)}
                  onDragEnd={() => setDrag('')}
                  onDragOver={(e) => {
                    if (editEvent) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (drag && drag !== b.label) update(drag, { swap: b.label });
                  }}
                  onClick={() => setSelected(b.label)}
                  className={
                    'flex min-w-0 gap-1 rounded-lg px-2 py-2 text-left text-xs ' +
                    (list ? 'items-center ' : 'flex-col ') +
                    (b.label === selected || b.label === highlight ? 'ring-2 ring-orange-500 ' : '') +
                    (b.blocked
                      ? 'bg-stone-200 text-stone-600'
                      : b.stall_name
                        ? 'bg-[#0D6956] text-white'
                        : 'bg-white text-slate-600')
                  }
                >
                  <b>{b.label}</b>
                  <span className="block w-full truncate">
                    {b.stall_name || (b.blocked ? (hi ? 'बंद' : 'Closed') : hi ? 'खाली' : 'Open')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      </div>
      </div>
      {q && !booths.some(show) && <p className="text-sm">No matching stalls on this plan.</p>}
      {chosen && (
        <div className="space-y-2 rounded-xl bg-white p-3 text-sm">
          <b>
            {chosen.label} · {chosen.stall_name || (chosen.blocked ? 'Closed' : 'Available')}
          </b>
          <p>
            {floors.find((f) => f.id === chosen.floor_id)?.name} ·{' '}
            {chosen.category || chosen.size || 'Flexible size'} · {chosen.power ? 'Power available' : 'No power'}
          </p>
          {editEvent && (
            <>
              {!chosen.registration_id && (
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label="Booth size"
                    value={chosen.size}
                    onChange={(e) => update(selected, { ...chosen, size: e.target.value })}
                  >
                    <option value="">Flexible size</option>
                    <option>8x8 ft</option>
                    <option>10x10 ft</option>
                    <option>12x12 ft Corner</option>
                  </select>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!chosen.power}
                      onChange={(e) => update(selected, { ...chosen, power: e.target.checked })}
                    />{' '}
                    Power
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!chosen.blocked}
                      onChange={(e) => update(selected, { ...chosen, blocked: e.target.checked })}
                    />{' '}
                    Block stall
                  </label>
                </div>
              )}
              <select
                aria-label="Swap stall position"
                value=""
                onChange={(e) => update(selected, { swap: e.target.value })}
              >
                <option value="" disabled>
                  Swap position with…
                </option>
                {booths
                  .filter((b) => b.floor_id === chosen.floor_id && b.label !== selected)
                  .map((b) => (
                    <option key={b.label}>{b.label}</option>
                  ))}
              </select>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {layout?.notes && <p className="text-xs">{layout.notes}</p>}
    </section>
  );
}
