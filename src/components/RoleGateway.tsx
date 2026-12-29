import { motion } from 'framer-motion';
import { ArrowRight, Building2, Compass, ShieldCheck, Store, Ticket } from 'lucide-react';
import { FloatingPetals } from './FloatingPetals';
import { TiltCard } from './TiltCard';

export type PortalRole = 'ORGANIZER' | 'VENDOR' | 'CUSTOMER';

interface RoleGatewayProps {
  onSelectRole: (role: PortalRole) => void;
  onSkip: () => void;
}

const ROLES: {
  id: PortalRole;
  title: string;
  tag: string;
  desc: string;
  perks: string[];
  accent: string;
  btn: string;
  icon: typeof Building2;
}[] = [
  {
    id: 'ORGANIZER',
    title: 'Event Organizer',
    tag: 'HOST & CURATE',
    desc: 'Launch cultural brand festivals across India, review vendor stall applications, monitor live revenue & export CSV manifests.',
    perks: ['Host unlimited events', 'Approve & assign stalls', 'Analytics & CSV exports'],
    accent: 'from-[#E85D04] via-[#FF8A00] to-[#D4A037]',
    btn: 'Enter as Organizer',
    icon: Building2,
  },
  {
    id: 'VENDOR',
    title: 'Vendor / Stall Owner',
    tag: 'SHOWCASE BRAND',
    desc: 'Bring your small business or handcrafted products to packed heritage courtyards and get instant stall approval alerts.',
    perks: ['Register stalls in 60s', 'Get stall # & updates', 'Make in India badge'],
    accent: 'from-[#C9184A] via-[#E11D48] to-[#FF8A00]',
    btn: 'Enter as Vendor',
    icon: Store,
  },
  {
    id: 'CUSTOMER',
    title: 'Customer / Visitor',
    tag: 'EXPLORE & PASSES',
    desc: 'Discover vibrant Indian festivals near you and claim your holographic 3D Digital ID Card Pass with a unique scannable QR.',
    perks: ['Browse pan-India melas', 'Instant QR ID Card Pass', 'Print & gate check-in'],
    accent: 'from-[#0D7A5F] via-[#10B981] to-[#D4A037]',
    btn: 'Enter as Customer',
    icon: Ticket,
  },
];

export function RoleGateway({ onSelectRole, onSkip }: RoleGatewayProps) {
  return (
    <section className="relative min-h-screen overflow-hidden bg-royal-night flex items-center justify-center py-24 px-5">
      {/* Background photo */}
      <div className="absolute inset-0">
        <img
          src="/images/melamitra-hero.jpg"
          alt="MelaMitra Festival Courtyard"
          className="h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F1020]/90 via-[#0F1020]/75 to-[#0F1020]" />
      </div>

      <FloatingPetals className="absolute inset-0 h-full w-full z-10" />

      <div className="relative z-20 mx-auto max-w-6xl w-full text-center">
        {/* MelaMitra Logo */}
        <motion.div
          initial={{ opacity: 0, y: -18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex flex-col items-center"
        >
          <img
            src="/images/melamitra-logo-light.svg"
            alt="MelaMitra"
            className="h-14 sm:h-16 w-auto drop-shadow-[0_6px_28px_rgba(244,208,111,0.35)]"
          />
          <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#F4D06F]/40 bg-[#0F1020]/70 px-4 py-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-[0.26em] text-[#F4D06F] backdrop-blur-md">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0D7A5F]" />
            Make in India · Choose Your Gateway
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.12 }}
          className="mt-6 font-display text-3xl sm:text-5xl text-[#FBF6EC] leading-tight"
        >
          How Would You Like to <span className="text-brass-gradient">Enter MelaMitra?</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.22 }}
          className="mx-auto mt-3 max-w-2xl text-sm sm:text-base text-[#FBF6EC]/75"
        >
          Select your dedicated portal to sign in or create an account — or skip to explore all live festivals freely.
        </motion.p>

        {/* 3 Separate Role Options */}
        <div className="mt-11 grid gap-6 md:grid-cols-3 text-left">
          {ROLES.map((r, i) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.22 + i * 0.1 }}
            >
              <TiltCard className="h-full rounded-[28px]">
                <div
                  onClick={() => onSelectRole(r.id)}
                  className="group cursor-pointer h-full rounded-[28px] border border-[#D4A037]/35 bg-[#161830]/82 backdrop-blur-xl p-7 text-[#FBF6EC] shadow-[0_24px_60px_rgba(0,0,0,0.45)] flex flex-col transition hover:border-[#F4D06F]"
                >
                  <div className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${r.accent} text-white shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                    <r.icon className="h-7 w-7" />
                  </div>
                  <span className="mt-5 text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#F4D06F]">
                    {r.tag}
                  </span>
                  <h2 className="mt-1.5 font-serif-editorial text-2xl font-bold text-white">
                    {r.title}
                  </h2>
                  <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#FBF6EC]/75 flex-1">
                    {r.desc}
                  </p>
                  <ul className="mt-4 space-y-1.5 text-xs text-[#FBF6EC]/85 border-t border-white/10 pt-4">
                    {r.perks.map((p) => (
                      <li key={p} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F4D06F]" />
                        {p}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className={`mt-6 w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r ${r.accent} py-3 text-xs sm:text-sm font-extrabold text-white shadow-lg transition group-hover:brightness-110`}
                  >
                    {r.btn}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </TiltCard>
            </motion.div>
          ))}
        </div>

        {/* Skip all three & explore freely */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-10"
        >
          <button
            onClick={onSkip}
            className="inline-flex items-center gap-2 rounded-full border-2 border-[#F4D06F]/55 bg-white/5 px-7 py-3 text-sm font-bold text-[#F4D06F] backdrop-blur-md transition hover:bg-[#F4D06F] hover:text-[#0F1020] hover:scale-105"
          >
            <Compass className="h-4 w-4" />
            Skip All Three &amp; Explore MelaMitra →
          </button>
        </motion.div>
      </div>
    </section>
  );
}
