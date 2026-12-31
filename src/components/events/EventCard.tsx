import { Calendar, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { TiltCard } from '../TiltCard';
import type { FestivalEvent } from '../../types';

interface EventCardProps {
  event: FestivalEvent;
  index: number;
  onOpen: (event: FestivalEvent) => void;
}

export function EventCard({ event: ev, index, onOpen }: EventCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 32 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.05 }}
    >
      <TiltCard className="h-full rounded-3xl">
        <article className="group h-full overflow-hidden rounded-3xl border border-[var(--brass)]/25 bg-white shadow-[0_16px_42px_rgba(23,25,51,0.08)] flex flex-col">
          <Link
            to={`/events/${ev.slug || ev.id}`}
            onClick={(e) => {
              e.preventDefault();
              onOpen(ev);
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
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F1020]/75 via-transparent to-transparent" />
              <span className="absolute top-3.5 left-3.5 rounded-full bg-[#0F1020]/80 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#F4D06F]">
                {ev.category}
              </span>
              <span
                className={`absolute top-3.5 right-3.5 rounded-full px-2.5 py-1 text-xs font-extrabold uppercase ${
                  ev.status === 'OPEN'
                    ? 'bg-[var(--emerald-heritage)] text-white'
                    : 'bg-[#F4D06F] text-[#0F1020]'
                }`}
              >
                {ev.status === 'OPEN' ? 'Open' : ev.status === 'UPCOMING' ? 'Upcoming' : ev.status}
              </span>
              <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                <MapPin className="h-3.5 w-3.5 text-[#FF9F1C]" aria-hidden="true" />
                {ev.city}, {ev.state}
              </span>
            </div>

            <div className="p-5 flex flex-col flex-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--indigo-soft)]/65">
                <Calendar className="h-3.5 w-3.5 text-[var(--saffron)]" aria-hidden="true" />
                <span>
                  {ev.start_date} – {ev.end_date}
                </span>
              </div>
              <h3 className="mt-2 font-serif-editorial text-xl font-bold leading-snug text-[var(--indigo-soft)] group-hover:text-[var(--saffron)] transition-colors">
                {ev.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--indigo-soft)]/70 line-clamp-2 flex-1">
                {ev.tagline}
              </p>
              <div className="mt-4 pt-3.5 border-t border-[var(--khadi-deep)] flex items-center justify-between text-xs font-bold">
                <span className="text-[var(--emerald-heritage)]">Pass ₹{ev.pass_price}</span>
                <span className="text-[var(--saffron)]">
                  {ev.booked_stalls || 0}/{ev.total_stalls} Stalls
                </span>
              </div>
            </div>
          </Link>
        </article>
      </TiltCard>
    </motion.div>
  );
}
