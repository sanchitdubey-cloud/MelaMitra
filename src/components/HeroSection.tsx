import { ArrowRight, Calendar, MapPin, Search, ShieldCheck, Store, Ticket, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TiltCard } from './TiltCard';
import { FloatingPetals } from './FloatingPetals';
import { Button } from './ui';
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

const CATEGORIES = [
  { label: 'Fashion & Apparel', value: 'Handloom & Textiles', desc: 'Emerging labels, D2C wearables & contemporary Indian style' },
  { label: 'Home & Lifestyle', value: 'Pottery & Decor', desc: 'Modern decor, ceramics, furnishings & design-led brands' },
  { label: 'Food & Wellness', value: 'Spices & Wellness', desc: 'Gourmet foods, nutrition, skincare & wellness startups' },
  { label: 'Eco & Sustainable', value: 'Eco & Bamboo', desc: 'Conscious packaging, clean living & green consumer brands' },
  { label: 'Jewellery & Accessories', value: 'Jewellery & Art', desc: 'Independent designers, watches, bags & fine accessories' },
  { label: 'Flagship Brand Expos', value: 'Multi-Craft Festival', desc: 'Pan-India startup showcases, pop-ups & launch events' },
];

const JOURNEYS = [
  {
    icon: Ticket,
    title: 'For Visitors',
    tag: 'Discover & book',
    desc: 'Find curated brand expos near you, discover India’s fastest-growing startups, and claim QR digital entry passes.',
    cta: 'Browse exhibitions',
    action: 'explore' as const,
  },
  {
    icon: Store,
    title: 'For Startups & Brands',
    tag: 'Exhibitor opportunities',
    desc: 'Launch products and meet customers face-to-face at curated venues, pick floor slots, and manage bookings in one place.',
    cta: 'Register your brand',
    action: 'auth' as const,
  },
  {
    icon: Calendar,
    title: 'For Organizers',
    tag: 'Host an exhibition',
    desc: 'Publish exhibitions, edit multi-floor booth layouts live, review brand applications, and verify QR passes at the gate.',
    cta: 'Host an exhibition',
    action: 'auth' as const,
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
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/events?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      onExplore();
    }
  };

  return (
    <div className="bg-[var(--khadi)] text-[var(--indigo-soft)]">
      {/* 1. Hero Banner (steady background + gentle mandala & sparkles) */}
      <section className="relative min-h-[76vh] sm:min-h-[82vh] flex items-center overflow-hidden bg-royal-night pt-24 sm:pt-28 pb-14 sm:pb-16 px-4 sm:px-6">
        <img
          src={settings?.hero_banner_url || '/images/melamitra-hero.jpg'}
          alt="MelaMitra Indian startup and brand exhibition venue"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F1020]/78 via-[#0F1020]/58 to-[#0F1020]/90" />

        {/* Spinning Mandala Wheel (respects prefers-reduced-motion) */}
        <svg
          viewBox="0 0 400 400"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] sm:w-[620px] sm:h-[620px] opacity-[0.14] text-[#F4D06F] animate-slow-spin"
          aria-hidden="true"
        >
          <circle cx="200" cy="200" r="185" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 8" />
          <circle cx="200" cy="200" r="145" fill="none" stroke="currentColor" strokeWidth="1.4" />
          {Array.from({ length: 16 }).map((_, i) => (
            <ellipse
              key={i}
              cx="200"
              cy="65"
              rx="18"
              ry="48"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.1"
              transform={`rotate(${i * 22.5} 200 200)`}
            />
          ))}
        </svg>

        {/* Floating Marigold Petals & Gold Dust Sparkles */}
        <FloatingPetals className="absolute inset-0 z-[5] h-full w-full" />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mx-auto max-w-5xl w-full text-center"
        >
          <p className="inline-flex items-center gap-2 rounded-full border border-[#F4D06F]/40 bg-[#0F1020]/65 px-4 py-1.5 text-xs font-semibold tracking-wide text-[#F4D06F]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
            {settings?.hero_badge || 'Powering Growing Indian Startups & Make in India'}
          </p>

          <h1 className="mt-5 sm:mt-6 font-display text-3xl sm:text-6xl font-black leading-[1.12] tracking-tight text-[#FFFDF8]">
            {settings?.hero_title || (
              <>
                Open the Gate to <span className="text-brass-gradient">India’s Rising Brands</span>
              </>
            )}
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-[#FBF6EC]/85">
            {settings?.hero_subtitle ||
              'Discover India’s fastest-growing startups, emerging D2C brands, and flagship pop-up exhibitions across the country.'}
          </p>

          {/* Immediate Search Bar */}
          <form
            onSubmit={handleSearch}
            className="mx-auto mt-8 max-w-2xl flex flex-col sm:flex-row gap-2 rounded-2xl sm:rounded-full bg-white p-2 shadow-xl"
            role="search"
            aria-label="Search exhibitions"
          >
            <label htmlFor="hero-search" className="sr-only">
              Search exhibitions, startups, brands, or cities
            </label>
            <div className="relative flex-1 flex items-center">
              <Search className="h-4 w-4 text-[var(--muted)] ml-3.5 shrink-0" aria-hidden="true" />
              <input
                id="hero-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by exhibition, city, category, or brand..."
                className="w-full bg-transparent px-3 py-2.5 text-sm text-[var(--indigo-soft)] placeholder:text-[var(--muted)] focus:outline-none"
              />
            </div>
            <Button type="submit" size="md" className="shrink-0">
              Explore Exhibitions
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>

          {/* Live Platform Stats */}
          <dl className="mx-auto mt-11 max-w-2xl grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-white/15 pt-7 text-[#FFFDF8]">
            {[
              { label: 'Exhibitions', value: stats.totalEvents, icon: Calendar },
              { label: 'Brand Stalls', value: stats.totalStalls, icon: Store },
              { label: 'States', value: stats.totalStates, icon: MapPin },
              { label: 'Active Passes', value: stats.totalPasses, icon: Users },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <dt className="text-xs font-medium text-[#FBF6EC]/70">{s.label}</dt>
                <dd className="mt-1 font-serif-editorial text-2xl sm:text-3xl font-bold text-[#F4D06F]">
                  {s.value.toLocaleString('en-IN')}
                </dd>
              </div>
            ))}
          </dl>
        </motion.div>
      </section>

      {/* 2. Upcoming Exhibitions (Real Links + 3D TiltCard + Scroll Float-Up) */}
      <section className="mx-auto max-w-7xl px-6 py-16 sm:py-20">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 'some' }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--saffron)]">
              Curated calendar
            </p>
            <h2 className="mt-1.5 font-serif-editorial text-3xl sm:text-4xl font-bold text-[var(--indigo-soft)]">
              Upcoming Exhibitions
            </h2>
          </div>
          <Button variant="secondary" onClick={() => setView('events')}>
            View all exhibitions
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </motion.div>

        <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {featuredEvents.slice(0, 3).map((ev, idx) => (
            <motion.div
              key={ev.id}
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: false, amount: 'some' }}
              transition={{ duration: 0.55, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
            <TiltCard className="h-full rounded-3xl">
              <article className="group h-full overflow-hidden rounded-3xl border border-[var(--brass)]/25 bg-white shadow-[0_16px_42px_rgba(23,25,51,0.08)] flex flex-col">
                <Link
                  to={`/events/${ev.slug || ev.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectEvent(ev);
                  }}
                  className="flex flex-col h-full text-left"
                >
                  <div className="relative h-52 overflow-hidden bg-[var(--khadi-deep)]">
                    <img
                      src={ev.image_url}
                      alt={ev.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <span className="absolute top-3.5 left-3.5 rounded-full bg-[#0F1020]/80 px-3 py-1 text-xs font-semibold text-[#F4D06F]">
                      {ev.category}
                    </span>
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                      <MapPin className="h-3.5 w-3.5 text-[var(--saffron)]" aria-hidden="true" />
                      {ev.city}, {ev.state}
                    </p>
                    <h3 className="mt-1.5 font-serif-editorial text-xl font-bold text-[var(--indigo-soft)] group-hover:text-[var(--saffron)] transition-colors">
                      {ev.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[var(--muted)] line-clamp-2 flex-1">{ev.tagline}</p>
                    <div className="mt-4 pt-3.5 border-t border-[var(--khadi-deep)] flex items-center justify-between text-xs font-bold">
                      <span className="text-[var(--emerald-heritage)]">Pass from ₹{ev.pass_price}</span>
                      <span className="text-[var(--saffron)]">Stall ₹{ev.stall_fee.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </Link>
              </article>
            </TiltCard>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3. Explore by Category (Deep-links into filtered /events?category=...) */}
      <section className="border-y border-[var(--brass)]/15 bg-[var(--ivory)] py-16 px-6">
        <div className="mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 'some' }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl mb-10"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--emerald-heritage)]">
              Explore by industry
            </p>
            <h2 className="mt-1.5 font-serif-editorial text-3xl sm:text-4xl font-bold text-[var(--indigo-soft)]">
              Categories Powering Growing Indian Brands
            </h2>
          </motion.div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((cat, idx) => (
              <motion.div
                key={cat.label}
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: false, amount: 'some' }}
                transition={{ duration: 0.45, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
              >
              <Link
                to={`/events?category=${encodeURIComponent(cat.value)}`}
                className="group block text-left rounded-2xl border border-[var(--brass)]/25 bg-white p-5 transition-all hover:border-[var(--saffron)] hover:-translate-y-0.5 hover:shadow-md"
              >
                <h3 className="font-serif-editorial text-lg font-bold text-[var(--indigo-soft)] group-hover:text-[var(--saffron)] transition-colors">
                  {cat.label}
                </h3>
                <p className="mt-1 text-sm text-[var(--muted)]">{cat.desc}</p>
              </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Role Journeys (Visitors, Exhibitors, Organizers) */}
      <section className="mx-auto max-w-7xl px-6 py-16 sm:py-20">
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 'some' }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-2xl mb-10"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--saffron)]">
            How MelaMitra works
          </p>
          <h2 className="mt-1.5 font-serif-editorial text-3xl sm:text-4xl font-bold text-[var(--indigo-soft)]">
            One platform for visitors, vendors, and organizers
          </h2>
        </motion.div>

        <div className="grid gap-6 md:grid-cols-3">
          {JOURNEYS.map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 36, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: false, amount: 'some' }}
              transition={{ duration: 0.55, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-[var(--brass)]/25 bg-white p-6 flex flex-col shadow-sm"
            >
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--khadi-deep)] text-[var(--saffron)]">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-4 text-xs font-semibold text-[var(--emerald-heritage)]">{item.tag}</p>
              <h3 className="mt-1 font-serif-editorial text-2xl font-bold text-[var(--indigo-soft)]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] flex-1">{item.desc}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-6 self-start"
                onClick={() => (item.action === 'explore' ? onExplore() : onOpenAuth('signup'))}
              >
                {item.cta}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
