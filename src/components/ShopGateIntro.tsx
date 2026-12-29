import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface ShopGateIntroProps {
  open: boolean;
  onComplete: () => void;
}

/**
 * Signature opening choreography:
 * An ornate carved Indian haveli shop-gate framed by antique brass & marigold garlands
 * unlocks its glowing lotus medallion and swings open in 3D as the festival world pops forward.
 */
export function ShopGateIntro({ open, onComplete }: ShopGateIntroProps) {
  const [phase, setPhase] = useState<'sealed' | 'unlock' | 'swing' | 'done'>('sealed');

  useEffect(() => {
    if (!open) {
      setPhase('done');
      return;
    }
    setPhase('sealed');
    const t1 = setTimeout(() => setPhase('unlock'), 550);
    const t2 = setTimeout(() => setPhase('swing'), 1150);
    const t3 = setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 2450);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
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
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden perspective-1200"
        >
          {/* Radiant golden light bursting from behind the opening gate */}
          <motion.div
            animate={{
              opacity: phase === 'swing' ? 1 : phase === 'unlock' ? 0.5 : 0,
              scale: phase === 'swing' ? 1.5 : 0.7,
            }}
            transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(255,215,120,0.92) 0%, rgba(232,93,4,0.45) 32%, rgba(15,16,32,0) 68%)',
            }}
          />

          {/* Marigold Toran Garland across top arch */}
          <motion.div
            animate={{ y: phase === 'swing' ? -140 : 0, opacity: phase === 'swing' ? 0 : 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed top-0 left-0 right-0 z-30 flex justify-around px-2"
          >
            {Array.from({ length: 18 }).map((_, i) => (
              <div
                key={i}
                className="animate-sway flex flex-col items-center"
                style={{ animationDelay: `${i * 0.14}s` }}
              >
                <div className="h-5 w-1 bg-[#1e5f36]/80" />
                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-[#FFB703] via-[#FB8500] to-[#E85D04] shadow-[0_0_16px_rgba(255,140,0,0.65)] -mt-1" />
                <div className="h-4 w-4 rounded-full bg-gradient-to-br from-[#FFE066] to-[#F59E0B] -mt-1" />
                {i % 2 === 0 && <div className="h-3 w-3 rounded-full bg-[#C9184A] -mt-1 shadow-md" />}
              </div>
            ))}
          </motion.div>

          {/* Left Carved Haveli Door */}
          <motion.div
            initial={{ rotateY: 0, x: 0 }}
            animate={{
              rotateY: phase === 'swing' ? -105 : 0,
              x: phase === 'swing' ? '-10%' : '0%',
            }}
            transition={{ duration: 1.25, ease: [0.65, 0, 0.2, 1] }}
            style={{ transformOrigin: 'left center' }}
            className="gate-wood-panel absolute inset-y-0 left-0 w-1/2 z-20 border-r-4 border-[#D4A037]/80 flex items-center justify-end pr-6 sm:pr-12"
          >
            {/* Ornamental recessed arch frame */}
            <div className="absolute inset-4 sm:inset-10 rounded-l-none rounded-r-[48px] border-2 border-[#D4A037]/35 pointer-events-none" />
            <div className="absolute inset-8 sm:inset-16 rounded-r-[36px] border border-[#F4D06F]/20 pointer-events-none" />
            {/* Brass studs */}
            <div className="hidden sm:grid grid-cols-1 gap-8 mr-6 opacity-80">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-3.5 w-3.5 rounded-full bg-gradient-to-br from-[#F4D06F] to-[#8C6214] shadow-md" />
              ))}
            </div>
            {/* Left Brass Door Handle */}
            <div className="relative h-24 w-7 rounded-full border-2 border-[#F4D06F] bg-gradient-to-b from-[#D4A037] via-[#7A5110] to-[#D4A037] shadow-[0_0_25px_rgba(244,208,111,0.4)]" />
          </motion.div>

          {/* Right Carved Haveli Door */}
          <motion.div
            initial={{ rotateY: 0, x: 0 }}
            animate={{
              rotateY: phase === 'swing' ? 105 : 0,
              x: phase === 'swing' ? '10%' : '0%',
            }}
            transition={{ duration: 1.25, ease: [0.65, 0, 0.2, 1] }}
            style={{ transformOrigin: 'right center' }}
            className="gate-wood-panel absolute inset-y-0 right-0 w-1/2 z-20 border-l-4 border-[#D4A037]/80 flex items-center justify-start pl-6 sm:pl-12"
          >
            <div className="absolute inset-4 sm:inset-10 rounded-l-[48px] border-2 border-[#D4A037]/35 pointer-events-none" />
            <div className="absolute inset-8 sm:inset-16 rounded-l-[36px] border border-[#F4D06F]/20 pointer-events-none" />
            <div className="relative h-24 w-7 rounded-full border-2 border-[#F4D06F] bg-gradient-to-b from-[#D4A037] via-[#7A5110] to-[#D4A037] shadow-[0_0_25px_rgba(244,208,111,0.4)]" />
            <div className="hidden sm:grid grid-cols-1 gap-8 ml-6 opacity-80">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-3.5 w-3.5 rounded-full bg-gradient-to-br from-[#F4D06F] to-[#8C6214] shadow-md" />
              ))}
            </div>
          </motion.div>

          {/* Center Brass Lotus Medallion Lock */}
          <motion.div
            animate={{
              scale: phase === 'swing' ? 1.75 : phase === 'unlock' ? 1.15 : 1,
              rotate: phase === 'unlock' ? 180 : phase === 'swing' ? 320 : 0,
              opacity: phase === 'swing' ? 0 : 1,
            }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-30 flex flex-col items-center pointer-events-none"
          >
            <div className="relative flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-full border-4 border-[#F4D06F] bg-gradient-to-br from-[#2B140E] via-[#431B12] to-[#170907] shadow-[0_0_70px_rgba(244,208,111,0.6)]">
              <svg viewBox="0 0 120 120" className="h-28 w-28 sm:h-32 sm:w-32">
                <circle cx="60" cy="60" r="52" fill="none" stroke="#F4D06F" strokeWidth="1.5" strokeDasharray="4 4" />
                {Array.from({ length: 12 }).map((_, i) => (
                  <ellipse
                    key={i}
                    cx="60"
                    cy="28"
                    rx="8"
                    ry="20"
                    fill="none"
                    stroke="#F4D06F"
                    strokeWidth="2"
                    transform={`rotate(${i * 30} 60 60)`}
                  />
                ))}
                <circle cx="60" cy="60" r="14" fill="#E85D04" stroke="#F4D06F" strokeWidth="2.5" />
                <circle cx="60" cy="60" r="6" fill="#FFE699" />
              </svg>
            </div>
            <div className="mt-5 flex flex-col items-center">
              <img
                src="/images/melamitra-logo-light.svg"
                alt="MelaMitra"
                className="h-12 sm:h-14 w-auto drop-shadow-[0_6px_22px_rgba(244,208,111,0.4)]"
              />
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#F4D06F]/85">
                Opening the Gate to Make in India
              </p>
            </div>
          </motion.div>

          {/* Skip button */}
          <button
            onClick={handleSkip}
            className="fixed bottom-6 right-6 z-40 rounded-full border border-[#F4D06F]/50 bg-[#0F1020]/70 px-4 py-1.5 text-xs font-semibold tracking-wider text-[#F4D06F] backdrop-blur-md transition hover:bg-[#D4A037] hover:text-[#0F1020]"
          >
            Skip Intro →
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
