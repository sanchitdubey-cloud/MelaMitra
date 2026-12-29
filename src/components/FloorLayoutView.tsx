import { Compass, MapPin, Sparkles } from 'lucide-react';
import type { EventLayout, StallRegistration } from '../types';

interface FloorLayoutViewProps {
  layout?: EventLayout;
  stalls?: StallRegistration[];
  totalStalls: number;
}

export function FloorLayoutView({ layout, stalls = [], totalStalls }: FloorLayoutViewProps) {
  if (!layout || !layout.zones?.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D4A037]/50 bg-[#FBF6EC] p-6 text-center text-xs text-[#171933]/65">
        Venue floor layout has not been customized yet. Total capacity: <strong>{totalStalls} stalls</strong>.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#D4A037]/35 bg-[#0F1020] p-5 text-[#FBF6EC] shadow-inner space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#F4D06F]">
          <Compass className="h-4 w-4" /> Live Organizer Floor Layout
        </span>
        <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white/80">
          {totalStalls} Total Slots
        </span>
      </div>

      {/* Stage */}
      <div className="rounded-xl border border-[#F4D06F]/40 bg-gradient-to-r from-[#E85D04]/30 via-[#D4A037]/30 to-[#E85D04]/30 py-2 text-center text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#F4D06F]">
        <Sparkles className="inline h-3.5 w-3.5 mr-1.5" />
        {layout.stageLabel || 'Main Cultural Stage'}
      </div>

      {/* Zones */}
      <div className="grid gap-3 sm:grid-cols-3">
        {layout.zones.map((z) => (
          <div
            key={z.id}
            className="rounded-xl p-3 border border-white/15 bg-white/5"
            style={{ borderTopColor: z.color, borderTopWidth: '4px' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white truncate">{z.name}</span>
              <span className="text-[10px] font-mono-code font-bold text-[#F4D06F] shrink-0">
                {z.slots} slots
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-5 gap-1">
              {Array.from({ length: Math.min(10, Math.max(2, z.slots)) }).map((_, i) => {
                const isOccupied = i < Math.min(stalls.length, 2);
                return (
                  <div
                    key={i}
                    className="h-3 rounded-sm"
                    style={{
                      backgroundColor: isOccupied ? z.color : 'rgba(255,255,255,0.12)',
                      opacity: isOccupied ? 0.95 : 0.7,
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Entry Gate */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-900/35 border border-emerald-500/35 px-4 py-2 text-xs text-emerald-200">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <MapPin className="h-3.5 w-3.5" /> Entry: {layout.entryGate || 'Main Heritage Arch'}
        </span>
        {stalls.length > 0 && (
          <span className="text-[10px] font-bold uppercase tracking-wider">
            {stalls.length} Confirmed Vendors
          </span>
        )}
      </div>

      {layout.notes && (
        <p className="text-[11px] text-white/65 italic">{layout.notes}</p>
      )}
    </div>
  );
}
