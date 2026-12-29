import { Heart, Mail, MapPin, ShieldCheck } from 'lucide-react';
import type { PageView, SiteSettings } from '../types';

interface FooterProps {
  settings: SiteSettings | null;
  setView: (v: PageView) => void;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
}

export function Footer({ settings, setView, onOpenAuth }: FooterProps) {
  const socials = [
    {
      name: 'Facebook',
      href: settings?.social_facebook || 'https://facebook.com',
      color: 'hover:bg-[#1877F2] hover:border-[#1877F2]',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.12 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99C18.34 21.12 22 16.99 22 12z" />
        </svg>
      ),
    },
    {
      name: 'Instagram',
      href: settings?.social_instagram || 'https://instagram.com',
      color: 'hover:bg-gradient-to-tr hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] hover:border-transparent',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2">
          <rect x="2" y="2" width="20" height="20" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
        </svg>
      ),
    },
    {
      name: 'WhatsApp',
      href: settings?.social_whatsapp || 'https://wa.me/919810000001',
      color: 'hover:bg-[#25D366] hover:border-[#25D366]',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.12.1-1.8-.11-.42-.13-.95-.31-1.63-.6-2.86-1.24-4.73-4.13-4.88-4.32-.14-.19-1.17-1.56-1.17-2.97s.74-2.1 1-2.39c.26-.29.57-.36.76-.36h.55c.17 0 .41-.07.64.49.24.57.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.58.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.45.12.62-.07.17-.19.72-.84.91-1.12.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.22.55.34.07.12.07.7-.17 1.38z" />
        </svg>
      ),
    },
    {
      name: 'X',
      href: settings?.social_x || 'https://x.com',
      color: 'hover:bg-white hover:text-[#0F1020] hover:border-white',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
  ];

  return (
    <footer className="relative overflow-hidden bg-royal-night text-[#FBF6EC] border-t-2 border-[#D4A037]/40">
      {/* Subtle Tiranga heritage top ribbon */}
      <div className="h-1 w-full bg-gradient-to-r from-[#E85D04] via-[#FBF6EC] to-[#0D7A5F]" />

      <div className="mx-auto max-w-7xl px-6 py-14 grid gap-10 md:grid-cols-4">
        {/* Brand column */}
        <div className="md:col-span-2">
          <img
            src="/images/melamitra-logo-light.svg"
            alt="MelaMitra"
            className="h-11 w-auto"
          />
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#FBF6EC]/70">
            Celebrating India’s diversity, living crafts, and small business spirit. A modern
            courtyard connecting event organizers, Make in India stall owners, and festival explorers.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#D4A037]/40 bg-[#D4A037]/10 px-4 py-1.5 text-xs font-semibold text-[#F4D06F]">
            <ShieldCheck className="h-4 w-4 text-[#0D7A5F]" />
            Proudly Championing the Make in India Vision
          </div>

          {/* Clickable Social Handles */}
          <div className="mt-6 flex items-center gap-3">
            {socials.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.name}
                title={s.name}
                className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 text-[#FBF6EC] transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${s.color}`}
              >
                {s.icon}
              </a>
            ))}
          </div>
        </div>

        {/* Platform links */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.22em] text-[#F4D06F]">Explore</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-[#FBF6EC]/75">
            <li>
              <button onClick={() => setView('home')} className="hover:text-[#F4D06F] transition">
                Home & Showcase
              </button>
            </li>
            <li>
              <button onClick={() => setView('events')} className="hover:text-[#F4D06F] transition">
                Browse Festivals
              </button>
            </li>
            <li>
              <button onClick={() => setView('verify')} className="hover:text-[#F4D06F] transition">
                Verify QR Pass
              </button>
            </li>
            <li>
              <button onClick={() => setView('api-docs')} className="hover:text-[#F4D06F] transition">
                Public REST API
              </button>
            </li>
            <li>
              <button onClick={() => setView('admin')} className="hover:text-[#F4D06F] transition text-[#F4D06F]/70">
                Admin Console
              </button>
            </li>
          </ul>
        </div>

        {/* Community & contact */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.22em] text-[#F4D06F]">Participate</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-[#FBF6EC]/75">
            <li>
              <button onClick={() => onOpenAuth('signup')} className="hover:text-[#F4D06F] transition">
                Host an Event (Organizer)
              </button>
            </li>
            <li>
              <button onClick={() => onOpenAuth('signup')} className="hover:text-[#F4D06F] transition">
                Register a Stall (Vendor)
              </button>
            </li>
            <li className="flex items-center gap-2 pt-2 text-xs text-[#FBF6EC]/60">
              <Mail className="h-3.5 w-3.5 text-[#FF8A00]" />
              {settings?.support_email || 'namaste@melamitra.in'}
            </li>
            <li className="flex items-center gap-2 text-xs text-[#FBF6EC]/60">
              <MapPin className="h-3.5 w-3.5 text-[#0D7A5F]" />
              Pan-India Heritage Courtyards
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 px-6 py-4">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#FBF6EC]/55">
          <span>© 2026 MelaMitra. All rights reserved.</span>
          <span className="inline-flex items-center gap-1.5">
            Crafted with <Heart className="h-3.5 w-3.5 text-[#C9184A] fill-[#C9184A]" /> for Indian Small Businesses & Artisans
          </span>
        </div>
      </div>
    </footer>
  );
}
