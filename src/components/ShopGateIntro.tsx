import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface ShopGateIntroProps {
  open: boolean;
  onComplete: () => void;
}

/**
 * Redesigned Royal Haveli Shop-Gate Opening Animation:
 * Brushed-brass arch frame + swaying marigold/jasmine/rani toran + glowing lotus & diya seal
 * that unlocks and parts double rosewood doors in smooth 3D perspective.
 */
export function ShopGateIntro({ open, onComplete }: ShopGateIntroProps) {
  const [phase, setPhase] = useState<'sealed' | 'unlock' | 'swing' | 'done'>('sealed');

  useEffect(() => {
    if (!open) {
      setPhase('done');
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setPhase('done');
      onComplete();
      return;
    }
    setPhase('sealed');
    const t1 = window.setTimeout(() => setPhase('unlock'), 600);
    const t2 = window.setTimeout(() => setPhase('swing'), 1250);
    const t3 = window.setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 2600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [open, onComplete]);

  const handleSkip = () => {
    setPhase('done');
    onComplete();
  };

  return (
    <AnimatePresence>
      {open && phase !== 'done' && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="MelaMitra entrance animation"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden perspective-1200 bg-[#0c0d1b]/30"
        >
          {/* Radiant golden courtyard light */}
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{
              opacity: phase === 'swing' ? 1 : phase === 'unlock' ? 0.55 : 0,
              scale: phase === 'swing' ? 1.8 : 0.75,
            }}
            transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(255,228,150,0.95) 0%, rgba(232,93,4,0.48) 30%, rgba(15,16,32,0) 68%)',
            }}
          />

          {/* Top Marigold & Jasmine Toran */}
          <motion.div
            animate={{ y: phase === 'swing' ? -150 : 0, opacity: phase === 'swing' ? 0 : 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed top-0 inset-x-0 z-30 flex justify-around px-2"
            aria-hidden="true"
          >
            {Array.from({ length: 16 }).map((_, i) => (
              <div key={i} className="animate-sway flex flex-col items-center" style={{ animationDelay: `${i * 0.12}s` }}>
                <div className="h-5 w-[2px] bg-[#1e5f36]/90" />
                <div className="h-5 w-5 rounded-full bg-gradient-to-br from-[#FFD166] via-[#FF8A00] to-[#E85D04] shadow-[0_2px_14px_rgba(255,138,0,0.65)] -mt-0.5" />
                <div className="h-3.5 w-3.5 rounded-full bg-gradient-to-br from-[#FFFDF8] to-[#F4D06F] -mt-0.5" />
                {i % 2 === 0 && <div className="h-3 w-3 rounded-full bg-[#C9184A] -mt-0.5 shadow" />}
              </div>
            ))}
          </motion.div>

          {/* Outer Brass Frame */}
          <motion.div
            animate={{ opacity: phase === 'swing' ? 0 : 0.9, scale: phase === 'swing' ? 1.08 : 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-3 sm:inset-6 z-25 rounded-[36px] border border-[#F4D06F]/45"
            aria-hidden="true"
          />

          {/* Left Carved Door */}
          <motion.div
            initial={{ rotateY: 0, x: 0 }}
            animate={{ rotateY: phase === 'swing' ? -108 : 0, x: phase === 'swing' ? '-12%' : '0%' }}
            transition={{ duration: 1.3, ease: [0.76, 0, 0.24, 1] }}
            style={{ transformOrigin: 'left center' }}
            className="gate-wood-panel absolute inset-y-0 left-0 w-1/2 z-20 border-r-[3px] border-[#F4D06F]/85 flex items-center justify-end pr-5 sm:pr-12"
          >
            <div className="absolute inset-5 sm:inset-12 rounded-r-[64px] border-2 border-[#F4D06F]/30 pointer-events-none" />
            <div className="absolute inset-10 sm:inset-20 rounded-r-[48px] border border-[#F4D06F]/18 pointer-events-none" />
            <div className="hidden sm:flex flex-col gap-9 mr-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-3.5 w-3.5 rounded-full bg-gradient-to-br from-[#FFE699] via-[#D4A037] to-[#7A5110] shadow-md" />
              ))}
            </div>
            <div className="relative h-24 w-7 rounded-full border-2 border-[#F4D06F] bg-gradient-to-b from-[#F4D06F] via-[#7A5110] to-[#D4A037] shadow-[0_0_24px_rgba(244,208,111,0.45)]" />
          </motion.div>

          {/* Right Carved Door */}
          <motion.div
            initial={{ rotateY: 0, x: 0 }}
            animate={{ rotateY: phase === 'swing' ? 108 : 0, x: phase === 'swing' ? '12%' : '0%' }}
            transition={{ duration: 1.3, ease: [0.76, 0, 0.24, 1] }}
            style={{ transformOrigin: 'right center' }}
            className="gate-wood-panel absolute inset-y-0 right-0 w-1/2 z-20 border-l-[3px] border-[#F4D06F]/85 flex items-center justify-start pl-5 sm:pl-12"
          >
            <div className="absolute inset-5 sm:inset-12 rounded-l-[64px] border-2 border-[#F4D06F]/30 pointer-events-none" />
            <div className="absolute inset-10 sm:inset-20 rounded-l-[48px] border border-[#F4D06F]/18 pointer-events-none" />
            <div className="relative h-24 w-7 rounded-full border-2 border-[#F4D06F] bg-gradient-to-b from-[#F4D06F] via-[#7A5110] to-[#D4A037] shadow-[0_0_24px_rgba(244,208,111,0.45)]" />
            <div className="hidden sm:flex flex-col gap-9 ml-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-3.5 w-3.5 rounded-full bg-gradient-to-br from-[#FFE699] via-[#D4A037] to-[#7A5110] shadow-md" />
              ))}
            </div>
          </motion.div>

          {/* Center Lotus & Diya Medallion Seal */}
          <motion.div
            animate={{
              scale: phase === 'swing' ? 1.7 : phase === 'unlock' ? 1.12 : 1,
              rotate: phase === 'unlock' ? 180 : phase === 'swing' ? 300 : 0,
              opacity: phase === 'swing' ? 0 : 1,
            }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-30 flex flex-col items-center pointer-events-none"
          >
            <div className="relative flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-full border-[3px] border-[#F4D06F] bg-gradient-to-br from-[#2B140E] via-[#431B12] to-[#170907] shadow-[0_0_80px_rgba(244,208,111,0.65)]">
              <svg viewBox="0 0 120 120" className="h-28 w-28 sm:h-32 sm:w-32" aria-hidden="true">
                <circle cx="60" cy="60" r="52" fill="none" stroke="#F4D06F" strokeWidth="1.5" strokeDasharray="4 4" />
                {Array.from({ length: 12 }).map((_, i) => (
                  <ellipse
                    key={i}
                    cx="60"
                    cy="28"
                    rx="7.5"
                    ry="20"
                    fill="none"
                    stroke="#F4D06F"
                    strokeWidth="2"
                    transform={`rotate(${i * 30} 60 60)`}
                  />
                ))}
                <path
                  d="M60 40c5 8 10 12.5 10 19a10 10 0 1 1-20 0c0-6.5 5-11 10-19z"
                  fill="#E85D04"
                  stroke="#F4D06F"
                  strokeWidth="2"
                />
                <circle cx="60" cy="61" r="4.5" fill="#FFF3C4" />
              </svg>
            </div>
            <div className="mt-5 flex flex-col items-center">
              <img
                src="/images/melamitra-logo-light.svg"
                alt="MelaMitra"
                className="h-12 sm:h-14 w-auto drop-shadow-[0_6px_24px_rgba(244,208,111,0.45)]"
              />
              <p className="mt-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#F4D06F]">
                Celebrate Craft · Make in India
              </p>
            </div>
          </motion.div>

          <button
            type="button"
            onClick={handleSkip}
            className="fixed bottom-6 right-6 z-40 min-h-[40px] rounded-full border border-[#F4D06F]/60 bg-[#0F1020]/75 px-5 py-2 text-xs font-semibold tracking-wider text-[#F4D06F] backdrop-blur-md transition hover:bg-[#D4A037] hover:text-[#0F1020]"
          >
            Skip Intro →
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
