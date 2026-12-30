import { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Calendar, MapPin, ShieldCheck, Sparkles, Store, Ticket, Users } from 'lucide-react';
import { FloatingPetals } from './FloatingPetals';
import { TiltCard } from './TiltCard';
import type { FestivalEvent, PageView, SiteSettings } from '../types';

interface HeroProps {
  settings: SiteSettings | null;
  stats: { totalEvents: number; totalStalls: number; totalPasses: number; totalStates: number };
  featuredEvents: FestivalEvent[];
  onExplore: () => void;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  onSelectEvent: (ev: FestivalEvent) => void;
  setView: (v: PageView) => void;
}

function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let start = 0;
    const duration = 900;
    const startTime = performance.now();
    let frame:number;
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      start = Math.round(eased * value);
      setDisplay(start);
      if (p < 1) frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  }, [value]);
  return (
    <span>
      {display.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}

const MARQUEE_TAGS = [
  'Banarasi Silk',
  'Jaipur Blue Pottery',
  'Kutch Bandhani',
  'Channapatna Toys',
  'Assam Bamboo Craft',
  'Malabar Organic Spices',
  'Bastar Dokra Brass',
  'Khadi Gramodyog',
  'Kanjeevaram Weaves',
  'Madhubani Folk Art',
  'Kashmiri Saffron',
  'Make in India',
];

const ROLE_PILLARS = [
  {
    icon: Calendar,
    title: 'For Organizers',
    accent: 'from-[#E85D04] to-[#FF8A00]',
    tag: 'HOST & CURATE',
    desc: 'Launch multi-state brand festivals, set stall fees, approve artisan applications, track revenue live, and export CSV manifests.',
    cta: 'Host an Event',
  },
  {
    icon: Store,
    title: 'For Small Business Owners',
    accent: 'from-[#C9184A] to-[#FF4D6D]',
    tag: 'STALL & SHOWCASE',
    desc: 'Discover curated cultural courtyards, apply for stalls in 60 seconds, receive instant approval emails & assigned stall numbers.',
    cta: 'Register Your Stall',
  },
  {
    icon: Ticket,
    title: 'For Festival Visitors',
    accent: 'from-[#0D7A5F] to-[#10B981]',
    tag: 'QR ID CARD PASS',
    desc: 'Book General, Family, or VIP Artisan passes and receive a holographic 3D Digital ID Card with your unique scannable QR code.',
    cta: 'Claim Your Pass',
  },
];

export function HeroSection({
  settings,
  stats,
  featuredEvents,
  onExplore,
  onOpenAuth,
  onSelectEvent,
  setView,
}: HeroProps) {
  const heroRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.04, 1.18]);
  const textY = useTransform(scrollYProgress, [0, 1], ['0%', '30%']);
  const mandalaRot = useTransform(scrollYProgress, [0, 1], [0, 90]);

  return (
    <div>
      {/* ---------------- HERO COURTYARD ---------------- */}
      <section
        ref={heroRef}
        className="relative min-h-[96vh] flex items-center justify-center overflow-hidden bg-royal-night pt-24 pb-20"
      >
        {/* Parallax hero photo */}
        <motion.div
          style={{ y: bgY, scale: bgScale }}
          className="absolute inset-0 will-change-transform"
        >
          <img
            src={settings?.hero_banner_url || '/images/melamitra-hero.jpg'}
            alt="MelaMitra Grand Indian Heritage Courtyard Festival"
            className="h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0F1020]/82 via-[#0F1020]/55 to-[#0F1020]" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(255,159,28,0.22) 0%, transparent 58%)',
            }}
          />
        </motion.div>

        {/* Rotating subtle Mandala watermark */}
        <motion.svg
          style={{ rotate: mandalaRot }}
          viewBox="0 0 400 400"
          className="pointer-events-none absolute w-[680px] h-[680px] opacity-[0.11] text-[#F4D06F]"
          aria-hidden="true"
        >
          <circle cx="200" cy="200" r="185" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="6 8" />
          <circle cx="200" cy="200" r="145" fill="none" stroke="currentColor" strokeWidth="1.2" />
          {Array.from({ length: 16 }).map((_, i) => (
            <ellipse
              key={i}
              cx="200"
              cy="65"
              rx="18"
              ry="48"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              transform={`rotate(${i * 22.5} 200 200)`}
            />
          ))}
        </motion.svg>

        {/* Floating marigold petals & gold dust */}
        <FloatingPetals className="absolute inset-0 z-10 h-full w-full" />

        {/* Hero Copy */}
        <motion.div
          style={{ y: textY }}
          className="relative z-20 mx-auto max-w-5xl px-6 text-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="inline-flex items-center gap-2.5 rounded-full border border-[#F4D06F]/45 bg-[#0F1020]/65 px-5 py-2 text-xs font-bold uppercase tracking-[0.26em] text-[#F4D06F] backdrop-blur-md shadow-lg"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#FF8A00]" />
            {settings?.hero_badge || 'MAKE IN INDIA · SWADESHI BRAND FESTIVAL'}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 34 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-7 font-display text-4xl sm:text-6xl lg:text-7xl font-black leading-[1.08] tracking-tight text-[#FBF6EC] drop-shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
          >
            {settings?.hero_title || (
              <>
                Open the Gate to <span className="text-brass-gradient">India’s Finest Makers</span>
              </>
            )}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.34 }}
            className="mx-auto mt-6 max-w-2xl text-base sm:text-xl leading-relaxed text-[#FBF6EC]/85"
          >
            {settings?.hero_subtitle ||
              'Where small businesses, master artisans, event organizers, and curious shoppers unite inside living heritage courtyards.'}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.46 }}
            className="mt-9 flex flex-wrap items-center justify-center gap-4"
          >
            <button
              onClick={onExplore}
              className="group inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#E85D04] via-[#FF8A00] to-[#F4D06F] px-8 py-4 text-sm sm:text-base font-extrabold text-[#0F1020] shadow-[0_12px_36px_rgba(232,93,4,0.45)] transition-all hover:scale-[1.04] hover:shadow-[0_16px_44px_rgba(255,138,0,0.6)]"
            >
              Explore Festivals
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
            <button
              onClick={() => onOpenAuth('signup')}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#F4D06F]/60 bg-[#0F1020]/55 px-8 py-4 text-sm sm:text-base font-bold text-[#FBF6EC] backdrop-blur-md transition-all hover:border-[#F4D06F] hover:bg-[#F4D06F]/15"
            >
              <Store className="h-4 w-4 text-[#F4D06F]" />
              Host Event or Stall
            </button>
          </motion.div>

          {settings?.show_stats!=='false' &&
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.6 }}
            className="mt-14 mx-auto max-w-3xl grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 rounded-3xl border border-[#D4A037]/30 bg-[#0F1020]/68 p-4 sm:p-5 backdrop-blur-xl shadow-2xl"
          >
            {[
              { label: 'Live Festivals', value: stats.totalEvents, suffix: '+', icon: Calendar },
              { label: 'Artisan Stalls', value: stats.totalStalls, suffix: '+', icon: Store },
              { label: 'Indian States', value: stats.totalStates, suffix: '', icon: MapPin },
              { label: 'QR Passes Issued', value: stats.totalPasses, suffix: '+', icon: Users },
            ].map((stat) => (
              <div key={stat.label} className="text-center py-1">
                <stat.icon className="mx-auto h-4 w-4 text-[#F4D06F] mb-1.5 opacity-90" />
                <div className="font-serif-editorial text-2xl sm:text-3xl font-bold text-white">
                  <AnimatedNumber value={stat.value} suffix={stat.suffix} />
                </div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FBF6EC]/60 mt-0.5">
                  {stat.label}
                </div>
              </div>
            ))}
          </motion.div>}
        </motion.div>
      </section>

      {/* ---------------- INFINITE CRAFT MARQUEE ---------------- */}
      <div className="relative overflow-hidden border-y border-[#D4A037]/40 bg-gradient-to-r from-[#C9184A] via-[#E85D04] to-[#B45309] py-3.5 text-[#FFF8E7]">
        <div className="animate-marquee flex items-center gap-8">
          {[...MARQUEE_TAGS, ...MARQUEE_TAGS].map((tag, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-4 text-xs sm:text-sm font-bold uppercase tracking-[0.22em] whitespace-nowrap"
            >
              <span>{tag}</span>
              <span className="text-[#F4D06F]">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* ---------------- ROLE PILLARS (float up on scroll) ---------------- */}
      <section className="bg-jali py-24 px-6">
        <div className="mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-2xl mx-auto"
          >
            <span className="text-xs font-extrabold uppercase tracking-[0.28em] text-[#E85D04]">
              One Courtyard · Three Journeys
            </span>
            <h2 className="mt-3 font-serif-editorial text-3xl sm:text-5xl font-bold text-[#171933]">
              Built for India’s Entire <span className="text-saffron-gradient">Festival Ecosystem</span>
            </h2>
          </motion.div>

          <div className="mt-14 grid gap-7 md:grid-cols-3">
            {ROLE_PILLARS.map((pillar, idx) => (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.65, delay: idx * 0.12 }}
              >
                <TiltCard className="h-full rounded-3xl">
                  <div className="h-full rounded-3xl border border-[#D4A037]/25 bg-white/90 p-8 shadow-[0_18px_50px_rgba(23,25,51,0.08)] flex flex-col">
                    <div
                      className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${pillar.accent} text-white shadow-lg`}
                    >
                      <pillar.icon className="h-7 w-7" />
                    </div>
                    <span className="mt-6 text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#0D7A5F]">
                      {pillar.tag}
                    </span>
                    <h3 className="mt-2 font-serif-editorial text-2xl font-bold text-[#171933]">
                      {pillar.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#171933]/72 flex-1">
                      {pillar.desc}
                    </p>
                    <button
                      onClick={() => (idx === 2 ? onExplore() : onOpenAuth('signup'))}
                      className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-[#E85D04] hover:text-[#C9184A] transition"
                    >
                      {pillar.cta}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </TiltCard>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {settings?.show_featured!=='false' && featuredEvents.length>0 &&
      <section className="py-20 px-6 bg-[#F2E8D5]/65 border-t border-[#D4A037]/20">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.65 }}
            >
              <span className="text-xs font-extrabold uppercase tracking-[0.28em] text-[#C9184A]">
                Curated Swadeshi Editions
              </span>
              <h2 className="mt-2 font-serif-editorial text-3xl sm:text-5xl font-bold text-[#171933]">
                Featured Brand Festivals
              </h2>
            </motion.div>
            <button
              onClick={() => setView('events')}
              className="inline-flex items-center gap-2 self-start rounded-full border border-[#171933]/20 bg-white px-5 py-2.5 text-sm font-bold text-[#171933] shadow-sm hover:border-[#E85D04] hover:text-[#E85D04] transition"
            >
              View All Festivals <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {featuredEvents.slice(0, 3).map((ev, idx) => (
              <motion.div
                key={ev.id}
                initial={{ opacity: 0, y: 45 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.6, delay: idx * 0.1 }}
              >
                <TiltCard className="h-full rounded-3xl">
                  <article
                    onClick={() => onSelectEvent(ev)}
                    className="group cursor-pointer h-full overflow-hidden rounded-3xl border border-[#D4A037]/25 bg-white shadow-[0_18px_45px_rgba(23,25,51,0.09)] flex flex-col"
                  >
                    <div className="relative h-56 overflow-hidden">
                      <img
                        src={ev.image_url}
                        alt={ev.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0F1020]/75 via-transparent to-transparent" />
                      <span className="absolute top-4 left-4 rounded-full bg-[#0F1020]/75 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F4D06F] backdrop-blur-md">
                        {ev.category}
                      </span>
                      <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <MapPin className="h-3.5 w-3.5 text-[#FF9F1C]" />
                        {ev.city}, {ev.state}
                      </span>
                    </div>
                    <div className="p-6 flex flex-col flex-1">
                      <h3 className="font-serif-editorial text-xl font-bold text-[#171933] group-hover:text-[#E85D04] transition">
                        {ev.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#171933]/68 line-clamp-2 flex-1">
                        {ev.tagline}
                      </p>
                      <div className="mt-5 pt-4 border-t border-[#D4A037]/20 flex items-center justify-between text-xs font-bold">
                        <span className="text-[#0D7A5F]">Pass from ₹{ev.pass_price}</span>
                        <span className="text-[#E85D04]">Stall ₹{ev.stall_fee.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </article>
                </TiltCard>
              </motion.div>
            ))}
          </div>
        </div>
      </section>}

      {/* ---------------- MAKE IN INDIA BANNER ---------------- */}
      <section className="relative overflow-hidden bg-royal-night py-20 px-6 text-center text-[#FBF6EC]">
        <div className="pointer-events-none absolute inset-0 bg-jali opacity-30" />
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="relative mx-auto max-w-3xl"
        >
          <ShieldCheck className="mx-auto h-11 w-11 text-[#F4D06F]" />
          <h2 className="mt-4 font-display text-3xl sm:text-5xl text-brass-gradient">
            Vocal for Local. Proudly Made in India.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#FBF6EC]/78 leading-relaxed">
            Every stall hosted on MelaMitra empowers an independent Indian maker, weaver, potter,
            wellness founder, or family enterprise. Step through the gate and discover authentic craft.
          </p>
          <button
            onClick={() => onOpenAuth('signup')}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#F4D06F] px-8 py-3.5 text-sm font-extrabold text-[#0F1020] shadow-[0_10px_30px_rgba(244,208,111,0.35)] transition hover:scale-105"
          >
            Open Your Digital Gate Today <ArrowRight className="h-4 w-4" />
          </button>
        </motion.div>
      </section>
    </div>
  );
}
