import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, MapPin, Users } from 'lucide-react';
import { eventsApi } from '../lib/apiClient.js';
import { EVENT_CATEGORIES, SAMPLE_EVENTS } from '../data/sampleEvents.js';
import EventCard from './EventCard.jsx';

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
    <section id="discover" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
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
        </div>

        {hasLiveEvents ? (
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-400 transition-colors hover:text-violet-300"
          >
            Browse all events
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : (
          <div
            role="tablist"
            aria-label="Filter sample events by category"
            className="flex flex-wrap gap-2"
          >
            {EVENT_CATEGORIES.map((category) => {
              const isActive = category === selectedCategory;
              return (
                <button
                  key={category}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                    isActive
                      ? 'bg-violet-600 text-white shadow-sm shadow-violet-950/50'
                      : 'border border-white/[0.08] bg-white/[0.02] text-slate-300 hover:border-white/15 hover:text-white'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {hasLiveEvents ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {liveEvents.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSampleEvents.map((event) => {
            const fillPercent = Math.round((event.registered / event.capacity) * 100);
            const remaining = event.capacity - event.registered;

            return (
              <motion.article
                key={event.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1322] transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/35 hover:shadow-xl hover:shadow-black/30"
              >
                <div
                  className={`relative h-32 border-b border-white/[0.06] bg-gradient-to-br ${event.accent} p-4`}
                >
                  <div className="flex items-start justify-between">
                    <span
                      className={`rounded-md border px-2.5 py-0.5 text-xs font-medium ${event.tagColor}`}
                    >
                      {event.category}
                    </span>
                    <span className="rounded-md bg-black/35 px-2 py-0.5 text-xs font-medium text-slate-200 backdrop-blur-sm">
                      {event.format}
                    </span>
                  </div>
                  <p className="absolute bottom-3 left-4 text-xs font-medium text-slate-200">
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
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500 transition-all"
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
