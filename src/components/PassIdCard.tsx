import { useState } from 'react';
import { Calendar, CheckCircle2, MapPin, Printer, RotateCw, ShieldCheck } from 'lucide-react';
import type { FestivalPass } from '../types';

interface PassIdCardProps {
  pass: FestivalPass;
}

const TIER_STYLES: Record<string, { badge: string; gradient: string }> = {
  GENERAL: {
    badge: 'General Entry',
    gradient: 'from-[#171933] via-[#23264f] to-[#0d7a5f]',
  },
  FAMILY: {
    badge: 'Family Pass · 4',
    gradient: 'from-[#1b1433] via-[#6b1d45] to-[#e85d04]',
  },
  VIP_ARTISAN: {
    badge: 'VIP Artisan Lounge',
    gradient: 'from-[#22150c] via-[#5e3410] to-[#d4a037]',
  },
};

export function PassIdCard({ pass }: PassIdCardProps) {
  const [flipped, setFlipped] = useState(false);
  const tier = TIER_STYLES[pass.pass_type] || TIER_STYLES.GENERAL;

  return (
    <div className="print-pass-area flex flex-col items-center">
      <div
        onClick={() => setFlipped((f) => !f)}
        className="perspective-1200 w-full max-w-[380px] h-[510px] cursor-pointer select-none"
      >
        <div
          className={`relative h-full w-full preserve-3d transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* FRONT OF ID CARD */}
          <div
            className={`backface-hidden absolute inset-0 rounded-[28px] overflow-hidden border-2 border-[#F4D06F]/65 bg-gradient-to-br ${tier.gradient} text-[#FBF6EC] shadow-[0_24px_60px_rgba(15,16,32,0.45)] flex flex-col`}
          >
            {/* Lanyard slot */}
            <div className="flex justify-center pt-3">
              <div className="h-2.5 w-16 rounded-full bg-[#0F1020]/60 border border-white/25" />
            </div>

            {/* Header */}
            <div className="px-6 pt-4 pb-3 flex items-center justify-between border-b border-white/15">
              <div>
                <img src="/images/melamitra-logo-light.svg" alt="MelaMitra" className="h-7 w-auto" />
                <div className="text-[9px] font-bold uppercase tracking-[0.24em] text-white/65 mt-0.5">
                  Official Festival ID Card
                </div>
              </div>
              <span className="rounded-full bg-[#F4D06F] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0F1020]">
                {tier.badge}
              </span>
            </div>

            {/* QR Code spotlight */}
            <div className="px-6 pt-5 flex flex-col items-center">
              <div className="rounded-2xl bg-[#FBF6EC] p-3 shadow-[0_0_35px_rgba(244,208,111,0.35)] border-2 border-[#D4A037]">
                {pass.qrDataUrl ? (
                  <img src={pass.qrDataUrl} alt={`QR Code for ${pass.pass_code}`} className="h-36 w-36" />
                ) : (
                  <div className="h-36 w-36 flex items-center justify-center text-xs text-[#171933]">QR Ready</div>
                )}
              </div>
              <div className="mt-3 font-mono-code text-xs font-bold tracking-[0.18em] text-[#F4D06F]">
                {pass.pass_code}
              </div>
            </div>

            {/* Attendee & Event Details */}
            <div className="mt-auto px-6 pb-6 pt-4">
              <div className="rounded-2xl bg-black/28 backdrop-blur-md p-4 border border-white/12">
                <div className="text-[10px] uppercase tracking-[0.22em] text-white/55">Pass Holder</div>
                <div className="font-serif-editorial text-xl font-bold text-white leading-tight mt-0.5">
                  {pass.holder_name}
                </div>
                <div className="mt-3 text-sm font-semibold text-[#F4D06F] truncate">
                  {pass.event_title}
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-white/80">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[#FF9F1C]" />
                    {pass.city || 'India'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-[#FF9F1C]" />
                    {pass.start_date}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between pt-2 border-t border-white/12 text-[11px]">
                  <span className="text-white/70 truncate">{pass.entry_gate}</span>
                  {pass.checked_in ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Checked In
                    </span>
                  ) : (
                    <span className="text-[#F4D06F] font-bold">₹{pass.amount_paid}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* BACK OF ID CARD */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 rounded-[28px] overflow-hidden border-2 border-[#D4A037] bg-[#FBF6EC] text-[#171933] shadow-[0_24px_60px_rgba(15,16,32,0.4)] flex flex-col p-6">
            <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#E85D04] via-[#F4D06F] to-[#0D7A5F] mb-5" />
            <div className="flex items-center gap-2 text-[#E85D04]">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-xs font-extrabold uppercase tracking-[0.22em]">Make in India Verified</span>
            </div>
            <h4 className="mt-3 font-serif-editorial text-2xl font-bold">{pass.event_title}</h4>
            <p className="mt-1 text-xs text-[#171933]/70">{pass.venue}</p>

            <div className="mt-5 space-y-2.5 rounded-2xl bg-[#F2E8D5]/70 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[#171933]/60">Unique Pass ID</span>
                <span className="font-mono-code font-bold">{pass.pass_code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#171933]/60">Email</span>
                <span className="font-semibold truncate max-w-[190px]">{pass.holder_email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#171933]/60">Dates</span>
                <span className="font-semibold">{pass.start_date} → {pass.end_date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#171933]/60">Entry Gate</span>
                <span className="font-semibold">{pass.entry_gate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#171933]/60">Theme</span>
                <span className="font-semibold text-[#0D7A5F]">{pass.heritage_theme || 'Swadeshi'}</span>
              </div>
            </div>

            <div className="mt-5 text-[11px] leading-relaxed text-[#171933]/70 space-y-1">
              <p>• Present this QR ID card at the assigned heritage entry gate.</p>
              <p>• Valid for re-entry across all festival days with valid photo ID.</p>
              <p>• Every visit directly supports independent Indian makers & artisans.</p>
            </div>

            <div className="mt-auto pt-4 border-t border-[#D4A037]/30 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#171933]/55">
              <span>MelaMitra Pass Registry</span>
              <span>Click to flip</span>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-4 flex items-center gap-3 print:hidden">
        <button
          onClick={() => setFlipped((f) => !f)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#D4A037]/50 bg-white px-4 py-2 text-xs font-bold text-[#171933] shadow-sm hover:border-[#E85D04] hover:text-[#E85D04] transition"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Flip Card
        </button>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#171933] px-4 py-2 text-xs font-bold text-[#F4D06F] shadow-sm hover:bg-[#E85D04] hover:text-white transition"
        >
          <Printer className="h-3.5 w-3.5" />
          Print / Save PDF
        </button>
      </div>
    </div>
  );
}
