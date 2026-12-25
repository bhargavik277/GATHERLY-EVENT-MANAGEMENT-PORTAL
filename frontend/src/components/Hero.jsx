import { motion } from 'framer-motion';
import { ArrowRight, Calendar, CheckCircle2, MapPin, Users } from 'lucide-react';

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-white/[0.06]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 subtle-grid opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[440px] w-[780px] -translate-x-1/2 rounded-full bg-violet-600/15 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-24 h-[320px] w-[420px] rounded-full bg-blue-600/10 blur-[100px]"
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8 lg:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3.5 py-1 text-xs font-medium text-violet-200">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              Modern Event Platform · Built for Teams
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
              Where great events{' '}
              <span className="bg-gradient-to-r from-violet-400 via-indigo-300 to-blue-400 bg-clip-text text-transparent">
                come together
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Gatherly connects organizers and attendees on one calm, reliable platform. Publish
              events, manage real-time seat capacity, and deliver effortless registration from
              first invite to final check-in.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href="#discover"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition-all hover:bg-violet-500"
              >
                Explore Events
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#features"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-white/20 hover:bg-white/[0.06]"
              >
                Platform Overview
              </a>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-white/[0.07] pt-6 text-sm text-slate-400">
              <div>
                <span className="block font-display text-xl font-bold text-white">3 Roles</span>
                Admin, Organizer &amp; Attendee
              </div>
              <div>
                <span className="block font-display text-xl font-bold text-white">Real-Time</span>
                Capacity enforcement
              </div>
              <div>
                <span className="block font-display text-xl font-bold text-white">API-First</span>
                FastAPI &amp; PostgreSQL
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
            className="lg:col-span-5"
          >
            <div className="glass-panel rounded-2xl p-6 shadow-2xl shadow-black/40">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-violet-500/25 bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-200">
                  Featured Preview
                </span>
                <span className="text-xs font-medium text-slate-400">Sample Event</span>
              </div>

              <div className="mt-4 h-36 rounded-xl border border-white/[0.06] bg-gradient-to-br from-violet-600/30 via-indigo-900/40 to-blue-600/25 p-4">
                <div className="flex h-full flex-col justify-between">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                    <Calendar className="h-3.5 w-3.5 text-violet-300" />
                    Jan 18, 2027 · 09:00 AM
                  </div>
                  <div>
                    <p className="font-display text-lg font-bold leading-snug text-white">
                      Northstar Product &amp; Engineering Summit
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-300">
                      <MapPin className="h-3.5 w-3.5 text-blue-300" />
                      Seattle Convention Center · Hall B
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-slate-300">
                    <Users className="h-3.5 w-3.5 text-violet-400" />
                    Live Registration Capacity
                  </span>
                  <span className="font-semibold text-white">412 / 500 seats</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-violet-500 to-blue-500" />
                </div>
                <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    88 seats remaining
                  </span>
                  <span>Hosted by Northstar Labs</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
