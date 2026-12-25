import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, MapPin, Users } from 'lucide-react';
import { EASE_OUT, hoverLift } from '../lib/motion.js';
import EventPhoto from './EventPhoto.jsx';
import { resolveEventImage } from '../lib/eventImages.js';

function formatEventDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Date TBA';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function EventCard({ event, backSearch = '', index = 0 }) {
  const capacity = Math.max(Number(event.total_capacity) || 0, 0);
  const confirmed = Math.max(Number(event.confirmed_registrations) || 0, 0);
  const remaining =
    event.remaining_capacity !== undefined && event.remaining_capacity !== null
      ? Math.max(Number(event.remaining_capacity), 0)
      : Math.max(capacity - confirmed, 0);
  const fillPercent = capacity > 0 ? Math.min(100, Math.round((confirmed / capacity) * 100)) : 0;
  const isFull = capacity > 0 && remaining === 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.05, 0.35), ease: EASE_OUT }}
      whileHover={hoverLift}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1322] transition-[border-color,box-shadow] duration-300 hover:border-violet-500/40 hover:shadow-2xl hover:shadow-violet-950/25"
    >
      <Link
        to={`/events/${event.id}`}
        state={{ fromSearch: backSearch }}
        className="relative block aspect-[16/9] w-full overflow-hidden border-b border-white/[0.06] bg-gradient-to-br from-violet-600/25 via-indigo-950/60 to-blue-900/30"
      >
        <EventPhoto
          src={resolveEventImage(event).src}
          fallbackSrc={resolveEventImage(event).fallbackSrc}
          alt={resolveEventImage(event).alt}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
        />
        <div className="pointer-events-none absolute left-3 top-3 inline-flex w-fit rounded-md border border-white/10 bg-black/40 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
          {event.organizer?.full_name || 'Gatherly Event'}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />

        <span
          className={`absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm ${
            isFull
              ? 'border-amber-500/30 bg-amber-950/75 text-amber-200'
              : 'border-emerald-500/30 bg-emerald-950/75 text-emerald-200'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isFull ? 'bg-amber-300' : 'bg-emerald-300 motion-safe:animate-pulse'
            }`}
          />
          {isFull ? 'Full' : `${remaining} left`}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        {Array.isArray(event.categories) && event.categories.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {event.categories.slice(0, 2).map((cat) => (
              <span
                key={cat.id || cat.name}
                className="rounded-md border border-violet-500/20 bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium capitalize text-violet-300"
              >
                {cat.name}
              </span>
            ))}
          </div>
        )}

        <h2 className="font-display text-lg font-bold leading-snug text-white transition-colors group-hover:text-violet-200">
          <Link to={`/events/${event.id}`} state={{ fromSearch: backSearch }}>
            {event.title}
          </Link>
        </h2>

        {event.short_description && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
            {event.short_description}
          </p>
        )}

        <div className="mt-3.5 space-y-1.5 text-xs text-slate-400">
          <p className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-violet-400" aria-hidden="true" />
            <span>{formatEventDate(event.start_datetime)}</span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />
            <span className="truncate">
              {event.venue} · {event.city}
            </span>
          </p>
        </div>

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {confirmed} / {capacity}
            </span>
            <Link
              to={`/events/${event.id}`}
              state={{ fromSearch: backSearch }}
              className="inline-flex items-center gap-1 font-semibold text-violet-400 transition-colors hover:text-violet-300"
            >
              View details
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${fillPercent}%` }}
              transition={{ duration: 0.8, delay: 0.15 + Math.min(index * 0.05, 0.35), ease: EASE_OUT }}
              className={`h-full rounded-full ${
                isFull
                  ? 'bg-amber-500/80'
                  : 'bg-gradient-to-r from-violet-500 to-blue-500'
              }`}
            />
          </div>
        </div>
      </div>
    </motion.article>
  );
}
