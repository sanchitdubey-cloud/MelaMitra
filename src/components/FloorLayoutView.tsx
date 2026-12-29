import { Compass, Layers, MapPin, Sparkles } from 'lucide-react';
import type { EventLayout, StallRegistration } from '../types';

interface FloorLayoutViewProps {
  layout?: EventLayout;
  stalls?: StallRegistration[];
  totalStalls?: number;
}

export function FloorLayoutView({ layout, stalls = [], totalStalls }: FloorLayoutViewProps) {
  const floors = layout?.floors?.length
    ? layout.floors
    : (layout?.zones || []).map((z, i) => ({
        id: z.id || `F-${i + 1}`,
        name: z.name || `Floor ${i + 1}`,
        color: z.color || '#E85D04',
        stalls: Math.max(1, z.slots || 1),
      }));

  const computedTotal = floors.reduce((sum, f) => sum + Math.max(1, Number(f.stalls || 1)), 0) || totalStalls || 0;

  if (!floors.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D4A037]/50 bg-[#FBF6EC] p-6 text-center text-xs text-[#171933]/65">
        Venue floor layout is not configured yet. Total capacity: <strong>{totalStalls || 0} stalls</strong>.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#D4A037]/35 bg-[#0F1020] p-5 text-[#FBF6EC] shadow-inner space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#F4D06F]">
          <Compass className="h-4 w-4" /> Live Multi-Floor Venue Layout
        </span>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#D4A037]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F4D06F]">
            <Layers className="inline h-3 w-3 mr-1" />
            {floors.length} {floors.length === 1 ? 'Floor' : 'Floors'}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white/85">
            {computedTotal} Stalls
          </span>
        </div>
      </div>

      {/* Stage */}
      <div className="rounded-xl border border-[#F4D06F]/40 bg-gradient-to-r from-[#E85D04]/30 via-[#D4A037]/30 to-[#E85D04]/30 py-2 text-center text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#F4D06F]">
        <Sparkles className="inline h-3.5 w-3.5 mr-1.5" />
        {layout?.stageLabel || 'Main Cultural Stage'}
      </div>

      {/* Floors Stack */}
      <div className="space-y-3">
        {floors.map((floor, idx) => (
          <div
            key={floor.id || idx}
            className="rounded-xl p-3.5 border border-white/15 bg-white/5"
            style={{ borderLeftColor: floor.color, borderLeftWidth: '5px' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-extrabold text-white"
                  style={{ backgroundColor: floor.color }}
                >
                  F{idx + 1}
                </span>
                <span className="text-xs sm:text-sm font-bold text-white">{floor.name}</span>
              </div>
              <span className="text-[11px] font-mono-code font-bold text-[#F4D06F]">
                {floor.stalls} {floor.stalls === 1 ? 'Stall' : 'Stalls'}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {Array.from({ length: Math.min(24, Math.max(1, floor.stalls)) }).map((_, sIdx) => (
                <div
                  key={sIdx}
                  className="h-5 w-7 rounded border border-white/15 flex items-center justify-center text-[8px] font-mono-code text-white/85"
                  style={{ backgroundColor: `${floor.color}55` }}
                >
                  {idx + 1}-{sIdx + 1}
                </div>
              ))}
              {floor.stalls > 24 && (
                <span className="self-center text-[10px] font-bold text-white/60 ml-1">
                  +{floor.stalls - 24} more
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Entry Gate */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-900/35 border border-emerald-500/35 px-4 py-2 text-xs text-emerald-200">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <MapPin className="h-3.5 w-3.5" /> Entry: {layout?.entryGate || 'Main Heritage Arch'}
        </span>
        {stalls.length > 0 && (
          <span className="text-[10px] font-bold uppercase tracking-wider">
            {stalls.length} Confirmed Vendors
          </span>
        )}
      </div>

      {layout?.notes && (
        <p className="text-[11px] text-white/65 italic">{layout.notes}</p>
      )}
    </div>
  );
}
