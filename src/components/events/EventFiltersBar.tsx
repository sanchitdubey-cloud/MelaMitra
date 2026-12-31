import { Search, SlidersHorizontal } from 'lucide-react';
import { daysFromTodayIST } from '../../utils/date';

interface EventFiltersBarProps {
  q: string;
  onQChange: (v: string) => void;
  stateFilter: string;
  onStateChange: (v: string) => void;
  states: string[];
  sort: string;
  onSortChange: (v: string) => void;
  from: string;
  onFromChange: (v: string) => void;
  to: string;
  onToChange: (v: string) => void;
  near: GeolocationCoordinates | null;
  onToggleNear: () => void;
  available: boolean;
  onAvailableChange: (v: boolean) => void;
  hi: boolean;
  onToggleHi: () => void;
  categories: string[];
  categoryFilter: string;
  onCategoryChange: (v: string) => void;
  onResetPage: () => void;
  t: (en: string, hindi: string) => string;
}

export function EventFiltersBar({
  q,
  onQChange,
  stateFilter,
  onStateChange,
  states,
  sort,
  onSortChange,
  from,
  onFromChange,
  to,
  onToChange,
  near,
  onToggleNear,
  available,
  onAvailableChange,
  hi,
  onToggleHi,
  categories,
  categoryFilter,
  onCategoryChange,
  onResetPage,
  t,
}: EventFiltersBarProps) {
  function applyDatePreset(day: number) {
    const weekday = new Date(daysFromTodayIST(0)).getUTCDay();
    const start = day === 2 ? (weekday === 0 ? 0 : 6 - weekday) : day;
    onFromChange(day < 0 ? '' : daysFromTodayIST(start));
    onToChange(day < 0 ? '' : daysFromTodayIST(start + (day === 2 && weekday !== 0 ? 1 : 0)));
    onResetPage();
  }

  return (
    <>
      {/* Search & Filter Bar */}
      <div className="mt-10 rounded-3xl border border-[#D4A037]/30 bg-white/90 p-4 sm:p-5 shadow-[0_14px_40px_rgba(23,25,51,0.07)] grid gap-3 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#171933]/45" />
          <input
            value={q}
            onChange={(e) => {
              onQChange(e.target.value);
              onResetPage();
            }}
            placeholder={t('Search festivals, makers, products or cities', 'मेले, कारीगर, उत्पाद या शहर खोजें')}
            className="w-full rounded-xl border border-[#D4A037]/35 bg-[#FBF6EC] pl-10 pr-4 py-2.5 text-sm focus:border-[#E85D04] focus:outline-none"
          />
        </div>
        <select
          value={stateFilter}
          onChange={(e) => {
            onStateChange(e.target.value);
            onResetPage();
          }}
          className="rounded-xl border border-[#D4A037]/35 bg-[#FBF6EC] px-3.5 py-2.5 text-sm"
        >
          <option value="ALL">{t('All States', 'सभी राज्य')}</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => onSortChange(e.target.value)}
          className="rounded-xl border border-[#D4A037]/35 bg-[#FBF6EC] px-3.5 py-2.5 text-sm"
        >
          <option value="date_asc">{t('Soonest First', 'पहले शुरू होने वाले')}</option>
          <option value="price_asc">{t('Pass Price: Low → High', 'पास की कीमत · कम से अधिक')}</option>
          <option value="price_desc">{t('Pass Price: High → Low', 'पास की कीमत · अधिक से कम')}</option>
          <option value="stalls_desc">{t('Most Stalls', 'सबसे अधिक स्टॉल')}</option>
        </select>
      </div>

      <div className="my-4 flex flex-wrap items-center gap-2 text-xs font-bold">
        {[t('Any date', 'सभी दिन'), t('Today', 'आज'), t('Tomorrow', 'कल'), t('This weekend', 'इस सप्ताहांत')].map(
          (label, i) => (
            <button key={label} className="rounded-full border bg-white px-3 py-2" onClick={() => applyDatePreset(i - 1)}>
              {label}
            </button>
          ),
        )}
        <input
          className="rounded-xl border bg-white p-2"
          type="date"
          aria-label="From"
          value={from}
          onChange={(e) => {
            onFromChange(e.target.value);
            onResetPage();
          }}
        />
        <input
          className="rounded-xl border bg-white p-2"
          type="date"
          aria-label="Until"
          min={from}
          value={to}
          onChange={(e) => {
            onToChange(e.target.value);
            onResetPage();
          }}
        />
        <button className="rounded-full bg-[#0D6956] px-3 py-2 text-white" onClick={onToggleNear}>
          {near ? 'Within 50 km ×' : t('Near me', 'मेरे पास')}
        </button>
        <label>
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => {
              onAvailableChange(e.target.checked);
              onResetPage();
            }}
          />{' '}
          {t('Open stalls', 'खाली स्टॉल')}
        </label>
        <button className="ml-auto rounded-full border px-3 py-2" onClick={onToggleHi}>
          {hi ? 'English' : 'हिन्दी'}
        </button>
      </div>

      {/* Category Pills */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <SlidersHorizontal className="h-4 w-4 text-[#E85D04] mr-1" />
        {['ALL', ...categories].map((cat) => (
          <button
            key={cat}
            onClick={() => {
              onCategoryChange(cat);
              onResetPage();
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              categoryFilter === cat
                ? 'bg-[#171933] text-[#F4D06F] shadow'
                : 'bg-white/80 text-[#171933]/75 border border-[#D4A037]/25 hover:border-[#E85D04]'
            }`}
          >
            {cat === 'ALL' ? t('All Categories', 'सभी श्रेणियां') : cat}
          </button>
        ))}
      </div>
    </>
  );
}
