import { useState } from 'react';
import { Calendar, Check, CheckCircle2, Copy, MapPin, Printer, RotateCw, ShieldCheck } from 'lucide-react';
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

function CardFront({ pass, tier, copied, onCopy }: { pass: FestivalPass; tier: { badge: string; gradient: string }; copied: boolean; onCopy: (e: React.MouseEvent) => void }) {
  return (
    <div
      className={`rounded-[26px] overflow-hidden border-2 border-[#F4D06F]/65 bg-gradient-to-br ${tier.gradient} text-[#FBF6EC] shadow-[0_24px_60px_rgba(15,16,32,0.45)] flex flex-col w-full h-full`}
    >
      {/* Lanyard slot */}
      <div className="flex justify-center pt-3">
        <div className="h-2.5 w-16 rounded-full bg-[#0F1020]/60 border border-white/25" />
      </div>

      {/* Header */}
      <div className="px-5 pt-3.5 pb-3 flex items-center justify-between gap-2 border-b border-white/15">
        <div className="min-w-0">
          <img src="/images/melamitra-logo-light.svg" alt="MelaMitra" className="h-7 w-auto" />
          <div className="text-[9px] font-bold uppercase tracking-[0.22em] text-white/70 mt-0.5">
            Official Festival ID Card
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-[#F4D06F] px-3 py-1 text-[9.5px] font-extrabold uppercase tracking-wider text-[#0F1020]">
          {tier.badge}
        </span>
      </div>

      {/* QR Code spotlight */}
      <div className="px-5 pt-4 flex flex-col items-center">
        <div className="rounded-2xl bg-[#FBF6EC] p-2.5 shadow-[0_0_30px_rgba(244,208,111,0.35)] border-2 border-[#D4A037]">
          {pass.qrDataUrl ? (
            <img src={pass.qrDataUrl} alt={`QR Code for ${pass.pass_code}`} className="h-32 w-32 sm:h-36 sm:w-36" />
          ) : (
            <div className="h-32 w-32 flex items-center justify-center text-xs text-[#171933]">QR Ready</div>
          )}
        </div>
        <div className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-black/35 border border-[#F4D06F]/35 px-3 py-1">
          <span className="font-mono-code text-xs font-bold tracking-[0.14em] text-[#F4D06F]">
            {pass.pass_code}
          </span>
          <button
            type="button"
            onClick={onCopy}
            title="Copy Pass ID"
            className="print:hidden inline-flex items-center gap-1 rounded-full bg-[#F4D06F]/20 hover:bg-[#F4D06F] hover:text-[#0F1020] px-2 py-0.5 text-[10px] font-bold text-[#F4D06F] transition"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Attendee & Event Details (no cramped clipping!) */}
      <div className="mt-auto px-5 pb-5 pt-3.5">
        <div className="rounded-2xl bg-black/30 backdrop-blur-md p-4 border border-white/12 space-y-2">
          <div>
            <div className="text-[9.5px] uppercase tracking-[0.22em] text-white/60">Pass Holder</div>
            <div className="font-serif-editorial text-lg font-bold text-white leading-snug break-words">
              {pass.holder_name}
            </div>
          </div>
          <div className="text-xs sm:text-sm font-semibold text-[#F4D06F] leading-snug break-words">
            {pass.event_title}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/85">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 text-[#FF9F1C] shrink-0" />
              {pass.city || 'India'}{pass.state ? `, ${pass.state}` : ''}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3 text-[#FF9F1C] shrink-0" />
              {pass.start_date}
            </span>
          </div>
          <div className="flex items-start justify-between gap-2 pt-2 border-t border-white/15 text-[11px]">
            <span className="text-white/80 leading-tight break-words">{pass.entry_gate}</span>
            {pass.checked_in ? (
              <span className="shrink-0 inline-flex items-center gap-1 text-emerald-300 font-bold">
                <CheckCircle2 className="h-3.5 w-3.5" /> Checked In
              </span>
            ) : (
              <span className="shrink-0 text-[#F4D06F] font-bold">₹{pass.amount_paid}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CardBack({ pass }: { pass: FestivalPass }) {
  return (
    <div className="rounded-[26px] overflow-hidden border-2 border-[#D4A037] bg-[#FBF6EC] text-[#171933] shadow-[0_24px_60px_rgba(15,16,32,0.4)] flex flex-col p-6 w-full h-full">
      <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#E85D04] via-[#F4D06F] to-[#0D7A5F] mb-4" />
      <div className="flex items-center gap-2 text-[#E85D04]">
        <ShieldCheck className="h-5 w-5 shrink-0" />
        <span className="text-[11px] font-extrabold uppercase tracking-[0.22em]">MelaMitra Festival Pass</span>
      </div>
      <h4 className="mt-2.5 font-serif-editorial text-xl font-bold leading-snug break-words">{pass.event_title}</h4>
      <p className="mt-1 text-xs text-[#171933]/75 break-words">{pass.venue}{pass.city ? `, ${pass.city}` : ''}</p>

      <div className="mt-4 space-y-2.5 rounded-2xl bg-[#F2E8D5]/80 p-4 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-[#171933]/65 shrink-0">Organizer Name</span>
          <span className="font-semibold text-right break-words">
            {pass.organizer_name || 'MelaMitra Host'}{pass.organizer_org ? ` (${pass.organizer_org})` : ''}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#171933]/65 shrink-0">Organizer ID</span>
          <span className="font-mono-code font-bold text-[#E85D04] text-right">
            {pass.organizer_id ? `MM-ORG-${String(pass.organizer_id).padStart(4, '0')}` : '—'}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#171933]/65 shrink-0">Holder</span>
          <span className="font-semibold text-right break-words">{pass.holder_name}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#171933]/65 shrink-0">Email</span>
          <span className="font-semibold text-right break-all">{pass.holder_email}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#171933]/65 shrink-0">Dates</span>
          <span className="font-semibold text-right">{pass.start_date} → {pass.end_date}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#171933]/65 shrink-0">Entry Gate</span>
          <span className="font-semibold text-right break-words">{pass.entry_gate}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#171933]/65 shrink-0">Theme</span>
          <span className="font-semibold text-[#0D7A5F] text-right">{pass.heritage_theme || 'Swadeshi'}</span>
        </div>
      </div>

      <div className="mt-4 text-[11px] leading-relaxed text-[#171933]/75 space-y-1">
        <p>• Present this QR ID card at the assigned heritage entry gate.</p>
        <p>• Valid for re-entry across all festival days with valid photo ID.</p>
        <p>• Every visit directly supports independent Indian makers &amp; artisans.</p>
      </div>

      <div className="mt-auto pt-3 border-t border-[#D4A037]/30 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#171933]/55">
        <span>MelaMitra Pass Registry</span>
        <span className="print:hidden">Click to flip</span>
      </div>
    </div>
  );
}

export function PassIdCard({ pass }: PassIdCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const tier = TIER_STYLES[pass.pass_type] || TIER_STYLES.GENERAL;

  if (!pass.qrDataUrl || pass.status==='CANCELLED' || pass.checked_in) {
    return <div className="rounded-2xl border bg-stone-100 p-5 text-left">
      <strong>{pass.event_title}</strong><p>{pass.start_date} · {pass.venue}</p>
      <p className="mt-2 font-bold">{pass.status==='CANCELLED' || pass.event_status==='CANCELLED'?'Cancelled':pass.checked_in?'Already used':'Event closed'}</p>
    </div>;
  }
  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(pass.pass_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePrint = () => {
    setIsPrinting(true);
    const cleanup = () => {
      setIsPrinting(false);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  return (
    <div className="flex flex-col items-center w-full max-w-[395px]">
      {/* INTERACTIVE 3D FLIP VIEW (Screen only) */}
      <div
        onClick={() => setFlipped((f) => !f)}
        className="print:hidden perspective-1200 w-full h-[575px] cursor-pointer select-none"
      >
        <div
          className={`relative h-full w-full preserve-3d transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          <div className="backface-hidden absolute inset-0">
            <CardFront pass={pass} tier={tier} copied={copied} onCopy={handleCopy} />
          </div>
          <div className="backface-hidden rotate-y-180 absolute inset-0">
            <CardBack pass={pass} />
          </div>
        </div>
      </div>

      {/* PRINT BOTH SIDES VIEW — ONLY mounted for the clicked card so it prints EXACTLY 1 landscape page! */}
      {isPrinting && (
        <div className="print-pass-area flex flex-row items-stretch justify-center gap-6 p-4 w-full">
          <div className="w-[335px] h-[535px]">
            <CardFront pass={pass} tier={tier} copied={false} onCopy={() => {}} />
          </div>
          <div className="w-[335px] h-[535px]">
            <CardBack pass={pass} />
          </div>
        </div>
      )}

      <div className="text-center text-sm print:hidden">
        {pass.pass_type === 'FAMILY' && <p>{4-(pass.admitted || 0)} of 4 entries remaining</p>}
        <a className="font-bold text-emerald-800 underline" href={pass.qrDataUrl} download={pass.pass_code+'.png'}>Download QR for offline entry</a>
      </div>
      {/* Action Buttons */}
      <div className="mt-4 flex flex-wrap justify-center items-center gap-2.5 print:hidden">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#D4A037]/50 bg-white px-4 py-2 text-xs font-bold text-[#171933] shadow-sm hover:border-[#E85D04] hover:text-[#E85D04] transition"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'ID Copied!' : 'Copy Pass ID'}
        </button>
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#D4A037]/50 bg-white px-4 py-2 text-xs font-bold text-[#171933] shadow-sm hover:border-[#E85D04] hover:text-[#E85D04] transition"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Flip Card
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#171933] px-4 py-2 text-xs font-bold text-[#F4D06F] shadow-sm hover:bg-[#E85D04] hover:text-white transition"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Both Sides
        </button>
      </div>
    </div>
  );
}
