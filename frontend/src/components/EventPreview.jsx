import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, MapPin, Users } from 'lucide-react';
import { eventsApi } from '../lib/apiClient.js';
import { EVENT_CATEGORIES, SAMPLE_EVENTS } from '../data/sampleEvents.js';
import { EASE_OUT, hoverLift, staggerCard, staggerContainer } from '../lib/motion.js';
import EventCard from './EventCard.jsx';
import EventPhoto from './EventPhoto.jsx';
import Reveal from './motion/Reveal.jsx';
import { resolveEventImage } from '../lib/eventImages.js';

export default function EventPreview() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [liveEvents, setLiveEvents] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    eventsApi
      .listUpcoming({ page: 1, page_size: 6, signal: controller.signal })
      .then((res) => {
        if (Array.isArray(res?.items) && res.items.length > 0) {
          setLiveEvents(res.items);
        }
      })
      .catch(() => {
        // Keep preview gracefully populated when backend is offline/empty.
      });
    return () => controller.abort();
  }, []);

  const hasLiveEvents = liveEvents.length > 0;

  const filteredSampleEvents =
    selectedCategory === 'All'
      ? SAMPLE_EVENTS
      : SAMPLE_EVENTS.filter((event) => event.category === selectedCategory);

  return (
    <section id="discover" className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-10 h-72 w-[680px] -translate-x-1/2 rounded-full bg-violet-700/[0.07] blur-[110px]"
      />

      <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <Reveal>
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
            {hasLiveEvents ? 'Upcoming Live Events' : 'Discovery Preview'}
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Curated upcoming events
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base">
            {hasLiveEvents
              ? 'Published events from the Gatherly platform, ordered by soonest start date.'
              : 'Explore how attendees browse, filter, and track live seat availability. Sample listings illustrate the discovery experience.'}
          </p>
        </Reveal>

        {hasLiveEvents ? (
          <Reveal delay={0.08}>
            <Link
              to="/events"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-violet-400 transition-colors hover:text-violet-300"
            >
              Browse all events
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          </Reveal>
        ) : (
          <Reveal delay={0.08}>
            <div
              role="tablist"
              aria-label="Filter sample events by category"
              className="flex flex-wrap gap-2"
            >
              {EVENT_CATEGORIES.map((category) => {
                const isActive = category === selectedCategory;
                return (
                  <motion.button
                    key={category}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => setSelectedCategory(category)}
                    whileTap={{ scale: 0.96 }}
                    className={`relative rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors duration-200 sm:text-sm ${
                      isActive
                        ? 'text-white'
                        : 'border border-white/[0.08] bg-white/[0.02] text-slate-300 hover:border-white/15 hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="preview-category-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-violet-600 shadow-[0_8px_24px_-10px_rgba(124,92,255,0.9)]"
                      />
                    )}
                    <span className="relative">{category}</span>
                  </motion.button>
                );
              })}
            </div>
          </Reveal>
        )}
      </div>

      {hasLiveEvents ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {liveEvents.map((event, index) => (
            <EventCard key={event.id} event={event} index={index} />
          ))}
        </div>
      ) : (
        <motion.div
          key={selectedCategory}
          variants={staggerContainer(0.06)}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filteredSampleEvents.map((event) => {
            const fillPercent = Math.round((event.registered / event.capacity) * 100);
            const remaining = event.capacity - event.registered;

            return (
              <motion.article
                key={event.id}
                variants={staggerCard}
                whileHover={hoverLift}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1322] transition-[border-color,box-shadow] duration-300 hover:border-violet-500/40 hover:shadow-2xl hover:shadow-violet-950/25"
              >
                <div className="relative h-36 overflow-hidden border-b border-white/[0.06] bg-[#0B0F1C]">
                  <EventPhoto
                    src={resolveEventImage(event).src}
                    fallbackSrc={resolveEventImage(event).fallbackSrc}
                    alt={resolveEventImage(event).alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
                  />
                  <div className="absolute inset-x-4 top-3 flex items-start justify-between">
                    <span
                      className={`rounded-md border px-2.5 py-0.5 text-xs font-medium ${event.tagColor}`}
                    >
                      {event.category}
                    </span>
                    <span className="rounded-md bg-black/35 px-2 py-0.5 text-xs font-medium text-slate-200 backdrop-blur-sm">
                      {event.format}
                    </span>
                  </div>
                  <p className="absolute bottom-3 left-4 text-xs font-medium text-slate-200 drop-shadow">
                    {event.organizer}
                  </p>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-lg font-bold leading-snug text-white transition-colors group-hover:text-violet-200">
                    {event.title}
                  </h3>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-400">
                    <p className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                      {event.date} · {event.time}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                      <span className="truncate">{event.location}</span>
                    </p>
                  </div>

                  <div className="mt-auto pt-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-300">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {event.registered} / {event.capacity}
                      </span>
                      <span className="font-medium text-violet-300">{remaining} left</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${fillPercent}%` }}
                        viewport={{ once: true, amount: 0.4 }}
                        transition={{ duration: 0.8, ease: EASE_OUT }}
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                      />
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </motion.div>
      )}
    </section>
  );
}
