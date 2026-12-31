import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Image as ImageIcon } from 'lucide-react';
import { apiFetch } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import { PincodeFields } from '../PincodeFields';
import { BannerHelperNote, handleFileToDataUrl, smoothScrollTo } from './shared';
import type { User } from '../../types';

interface HostEventFormProps {
  user: User;
  catalog: string[];
  onSaved: () => void;
  onCancel: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const makeInitialForm = (user: User) => ({
  title: '',
  tagline: '',
  category: 'Handloom & Textiles',
  description: '',
  pincode: '',
  city: user.city || '',
  state: user.state || 'Rajasthan',
  venue: '',
  startDate: '',
  endDate: '',
  totalStalls: '50',
  stallFee: '4500',
  passPrice: '199',
  imageUrl: '/images/event-textiles.jpg',
  heritageTheme: 'Rising Indian Brands',
});

export function HostEventForm({ user, catalog, onSaved, onCancel, onToast }: HostEventFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [evForm, setEvForm] = useState(() => makeInitialForm(user));

  useEffect(() => {
    smoothScrollTo(formRef.current);
  }, []);

  const handleHostEvent = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const submitter = (e.nativeEvent as SubmitEvent).submitter;
      await apiFetch('/api/v1/events', {
        method: 'POST',
        body: JSON.stringify({
          ...evForm,
          draft: submitter?.getAttribute('value') === 'draft',
        }),
      });
      onToast('Festival saved.', 'success');
      setEvForm(makeInitialForm(user));
      onSaved();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <motion.form
      ref={formRef}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={handleHostEvent}
      className="scroll-mt-24 rounded-3xl border-2 border-[#E85D04]/40 bg-white p-6 sm:p-8 shadow-xl space-y-4"
    >
      <h2 className="font-serif-editorial text-2xl font-bold text-[#171933]">Host a New Brand Festival</h2>
      <div className="grid sm:grid-cols-2 gap-3.5">
        <input
          required
          value={evForm.title}
          onChange={(e) => setEvForm({ ...evForm, title: e.target.value })}
          placeholder="Festival Title *"
          className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm"
        />
        <input
          value={evForm.tagline}
          onChange={(e) => setEvForm({ ...evForm, tagline: e.target.value })}
          placeholder="Short Tagline"
          className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm"
        />
        <select
          value={evForm.category}
          onChange={(e) => setEvForm({ ...evForm, category: e.target.value })}
          className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm"
        >
          {Array.from(new Set([...catalog, evForm.category])).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input
          required
          value={evForm.venue}
          onChange={(e) => setEvForm({ ...evForm, venue: e.target.value })}
          placeholder="Venue Name *"
          className="rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm"
        />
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
          <input
            type="date"
            required
            value={evForm.startDate}
            onChange={(e) => setEvForm({ ...evForm, startDate: e.target.value })}
            className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm"
          />
          <input
            type="date"
            required
            min={evForm.startDate || undefined}
            value={evForm.endDate}
            onChange={(e) => setEvForm({ ...evForm, endDate: e.target.value })}
            className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm"
          />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:col-span-2">
          <input
            type="number"
            min={1}
            value={evForm.totalStalls}
            onChange={(e) => setEvForm({ ...evForm, totalStalls: e.target.value })}
            placeholder="Total Slots"
            className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm"
          />
          <input
            type="number"
            min={0}
            value={evForm.stallFee}
            onChange={(e) => setEvForm({ ...evForm, stallFee: e.target.value })}
            placeholder="Stall Fee (₹)"
            className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm"
          />
          <input
            type="number"
            min={0}
            value={evForm.passPrice}
            onChange={(e) => setEvForm({ ...evForm, passPrice: e.target.value })}
            placeholder="Pass Price (₹)"
            className="rounded-xl border border-[#D4A037]/40 px-3 py-2.5 text-sm"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <label className="text-xs font-extrabold uppercase tracking-wider text-[#171933]/70 inline-flex items-center gap-1.5">
          <ImageIcon className="h-4 w-4 text-[#E85D04]" /> Event Banner &amp; Cover Photo
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            value={evForm.imageUrl}
            onChange={(e) => setEvForm({ ...evForm, imageUrl: e.target.value })}
            placeholder="Paste image URL or upload below"
            className="rounded-xl border border-[#D4A037]/40 px-3.5 py-2 text-sm"
          />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleFileToDataUrl(e, (url) => setEvForm((prev) => ({ ...prev, imageUrl: url })), onToast)}
            className="rounded-xl border border-dashed border-[#D4A037] px-3 py-1.5 text-xs bg-[#FBF6EC]"
          />
        </div>
        <BannerHelperNote />
      </div>

      <textarea
        value={evForm.description}
        onChange={(e) => setEvForm({ ...evForm, description: e.target.value })}
        rows={3}
        placeholder="Describe the festival highlights..."
        className="w-full rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm"
      />
      <div className="flex gap-3">
        <button className="rounded-full bg-[#171933] px-6 py-2.5 text-sm font-bold text-[#F4D06F]">
          Publish Festival
        </button>
        <button value="draft" className="rounded-full border px-4 text-sm font-bold">
          Save private draft
        </button>
        <button type="button" onClick={onCancel} className="rounded-full border px-6 py-2.5 text-sm font-bold">
          Cancel
        </button>
      </div>
    </motion.form>
  );
}
