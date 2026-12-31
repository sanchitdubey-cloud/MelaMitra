import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Image as ImageIcon, Layers, Layout, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import { FloorLayoutView } from '../FloorLayoutView';
import { PincodeFields } from '../PincodeFields';
import { BannerHelperNote, FLOOR_COLORS, handleFileToDataUrl, smoothScrollTo } from './shared';
import type { EventLayout, FestivalEvent } from '../../types';

interface EditEventFormProps {
  initialEvent: FestivalEvent;
  onSaved: () => void;
  onReload: () => void;
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function EditEventForm({ initialEvent, onSaved, onReload, onClose, onToast }: EditEventFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [editingEvent, setEditingEvent] = useState<FestivalEvent>(initialEvent);
  const [editPincode, setEditPincode] = useState('');
  const [editCity, setEditCity] = useState(initialEvent.city);
  const [editState, setEditState] = useState(initialEvent.state);
  const [editVenue, setEditVenue] = useState(initialEvent.venue);
  const [editFee, setEditFee] = useState(initialEvent.stall_fee);
  const [editPassPrice, setEditPassPrice] = useState(initialEvent.pass_price);
  const [editStatus, setEditStatus] = useState<FestivalEvent['status']>(initialEvent.status);
  const [editImageUrl, setEditImageUrl] = useState(initialEvent.image_url);
  const [editLayout, setEditLayout] = useState<EventLayout>(() => ({
    cols: initialEvent.layout?.cols || 6,
    entryGate: initialEvent.layout?.entryGate || 'Gate A — Main Arch',
    stageLabel: initialEvent.layout?.stageLabel || 'Main Cultural Stage',
    floors: initialEvent.layout?.floors?.length
      ? initialEvent.layout.floors
      : [{ id: 'F-1', name: 'Ground Floor — Main Courtyard', color: '#E85D04', stalls: Math.max(1, initialEvent.total_stalls) }],
    notes: initialEvent.layout?.notes || '',
  }));

  useEffect(() => {
    smoothScrollTo(formRef.current);
  }, []);

  const addFloor = () => {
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
    if (editLayout.floors.length <= 1) return;
    setEditLayout({
      ...editLayout,
      floors: editLayout.floors.filter((_, i) => i !== idx),
    });
  };

  const totalEditStalls = editLayout.floors.reduce((sum, f) => sum + Math.max(1, Number(f.stalls || 1)), 0);

  const staff = async (remove: boolean) => {
    const email = prompt('Email of another registered organizer for gate duty');
    if (!email) return;
    try {
      await apiFetch('/api/v1/events/' + editingEvent.id + '/staff', {
        method: 'POST',
        body: JSON.stringify({ email, remove }),
      });
      onToast(remove ? 'Gate access removed' : 'Gate staff added');
    } catch (e: unknown) {
      onToast(getErrorMessage(e), 'error');
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const submitter = (e.nativeEvent as SubmitEvent).submitter;
      await apiFetch(`/api/v1/events/${editingEvent.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editingEvent.title,
          category: editingEvent.category,
          description: editingEvent.description,
          startDate: editingEvent.start_date,
          endDate: editingEvent.end_date,
          publish: submitter?.getAttribute('value') === 'publish',
          venue: editVenue,
          city: editCity,
          state: editState,
          latitude: editingEvent.latitude,
          longitude: editingEvent.longitude,
          publishAt: editingEvent.publish_at || null,
          setup_time: editingEvent.setup_time,
          teardown_time: editingEvent.teardown_time,
          deadline: editingEvent.deadline,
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
      onSaved();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSaveEdit}
      className="scroll-mt-24 rounded-3xl border-2 border-[#0D7A5F] bg-white p-6 sm:p-8 shadow-xl space-y-5"
    >
      <div className="flex items-center justify-between">
        <h3 className="font-serif-editorial text-2xl font-bold inline-flex items-center gap-2">
          <Layout className="h-5 w-5 text-[#0D7A5F]" /> Editing: {editingEvent.title}
        </h3>
        <button type="button" onClick={onClose} className="text-xs font-bold text-[#171933]/60 hover:text-red-600">
          Close
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(['title', 'category', 'start_date', 'end_date', 'description'] as const).map((key) => (
          <label key={key} className="text-xs font-bold capitalize">
            {key.replace('_', ' ')}
            <input
              required={key !== 'description'}
              type={key.endsWith('date') ? 'date' : 'text'}
              className="mt-1 w-full rounded-xl border p-3"
              value={editingEvent[key]}
              onChange={(e) => setEditingEvent((prev) => ({ ...prev, [key]: e.target.value }))}
            />
          </label>
        ))}
      </div>
      <div className="flex gap-3 text-sm">
        <button type="button" className="font-bold text-emerald-800" onClick={() => staff(false)}>
          Add gate staff
        </button>
        <button type="button" onClick={() => staff(true)}>
          Remove gate staff
        </button>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        {(['latitude', 'longitude'] as const).map((k) => (
          <label key={k} className="capitalize">
            Venue {k}
            <input
              className="ml-2 w-32 rounded-xl border p-2"
              type="number"
              step="any"
              min={k === 'latitude' ? -90 : -180}
              max={k === 'latitude' ? 90 : 180}
              value={editingEvent[k] ?? ''}
              onChange={(e) =>
                setEditingEvent((prev) => ({ ...prev, [k]: e.target.value === '' ? null : Number(e.target.value) }))
              }
            />
          </label>
        ))}
        <button
          type="button"
          className="font-bold text-emerald-800"
          onClick={() =>
            navigator.geolocation?.getCurrentPosition(
              (p) => setEditingEvent((prev) => ({ ...prev, latitude: p.coords.latitude, longitude: p.coords.longitude })),
              () => onToast('Location unavailable. Enter venue coordinates.', 'error'),
            )
          }
        >
          Use my location for this venue
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(['setup_time', 'teardown_time', 'deadline'] as const).map((k) => (
          <label key={k} className="text-xs font-bold">
            {k === 'deadline' ? 'Application deadline' : k === 'setup_time' ? 'Vendor setup (IST)' : 'Dismantling (IST)'}
            <input
              className="block w-full rounded-xl border p-2"
              type={k === 'deadline' ? 'date' : 'datetime-local'}
              value={editingEvent[k] || ''}
              onChange={(e) => setEditingEvent((prev) => ({ ...prev, [k]: e.target.value }))}
            />
          </label>
        ))}
        {editingEvent.visibility === 'DRAFT' && (
          <label className="text-xs font-bold">
            Publish at (optional, local time)
            <input
              type="datetime-local"
              className="block w-full rounded-xl border p-2"
              defaultValue={
                editingEvent.publish_at
                  ? new Date(Date.parse(editingEvent.publish_at) - new Date().getTimezoneOffset() * 60000)
                      .toISOString()
                      .slice(0, 16)
                  : ''
              }
              onChange={(e) =>
                setEditingEvent((prev) => ({
                  ...prev,
                  publish_at: e.target.value ? new Date(e.target.value).toISOString() : '',
                }))
              }
            />
          </label>
        )}
      </div>

      <div className="space-y-2">
        <label className="text-xs font-extrabold uppercase tracking-wider text-[#171933]/70 inline-flex items-center gap-1.5">
          <ImageIcon className="h-4 w-4 text-[#E85D04]" /> Event Banner Image
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            value={editImageUrl}
            onChange={(e) => setEditImageUrl(e.target.value)}
            placeholder="Image URL"
            className="rounded-xl border px-3 py-2 text-xs"
          />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleFileToDataUrl(e, setEditImageUrl, onToast)}
            className="rounded-xl border border-dashed border-[#D4A037] px-3 py-1.5 text-xs bg-[#FBF6EC]"
          />
        </div>
        <BannerHelperNote />
      </div>

      <div className="space-y-2.5">
        <input
          required
          value={editVenue}
          onChange={(e) => setEditVenue(e.target.value)}
          placeholder="Venue Name *"
          className="w-full rounded-xl border border-[#D4A037]/40 px-3.5 py-2.5 text-sm"
        />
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
          <input
            type="number"
            min={0}
            value={editFee}
            onChange={(e) => setEditFee(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-[#171933]/60">Pass Price (₹)</label>
          <input
            type="number"
            min={0}
            value={editPassPrice}
            onChange={(e) => setEditPassPrice(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-[#171933]/60">Status</label>
          <select
            value={editStatus}
            onChange={(e) => setEditStatus(e.target.value as FestivalEvent['status'])}
            className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
          >
            <option>OPEN</option>
            <option>UPCOMING</option>
            <option>COMPLETED</option>
            <option>CANCELLED</option>
          </select>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <input
          value={editLayout.stageLabel}
          onChange={(e) => setEditLayout({ ...editLayout, stageLabel: e.target.value })}
          placeholder="Stage Label"
          className="rounded-xl border px-3 py-2 text-sm"
        />
        <input
          required
          value={editLayout.entryGate}
          onChange={(e) => setEditLayout({ ...editLayout, entryGate: e.target.value })}
          placeholder="Entry Gate Label"
          className="rounded-xl border px-3 py-2 text-sm"
        />
      </div>

      <label className="block text-xs font-bold">
        Maximum exhibitors per category · 0 for no limit
        <input
          className="ml-3 w-24 rounded-xl border p-2"
          type="number"
          min={0}
          value={editingEvent.category_cap || 0}
          onChange={(e) => setEditingEvent((prev) => ({ ...prev, category_cap: Number(e.target.value) }))}
        />
      </label>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#171933]/70 inline-flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-[#0D7A5F]" /> Floors &amp; Stalls ({editLayout.floors.length}{' '}
            {editLayout.floors.length === 1 ? 'Floor' : 'Floors'})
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
            <span className="col-span-1 text-center font-mono-code text-xs font-bold text-[#171933]/60">
              F{idx + 1}
            </span>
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

      <FloorLayoutView
        key={editingEvent.id}
        editEvent={editingEvent.id}
        booths={editingEvent.booths}
        onUpdate={(booths) => {
          setEditingEvent((prev) => ({ ...prev, booths }));
          onReload();
        }}
        layout={editLayout}
        totalStalls={totalEditStalls}
      />

      <button className="rounded-full bg-[#0D7A5F] px-7 py-2.5 text-sm font-extrabold text-white shadow-lg">
        Save changes
      </button>
      {editingEvent.visibility === 'DRAFT' && (
        <button value="publish" className="rounded-full bg-[#0D7A5F] px-6 py-3 font-bold text-white">
          Publish draft
        </button>
      )}
    </form>
  );
}
