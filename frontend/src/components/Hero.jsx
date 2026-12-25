import { motion } from 'framer-motion';
import { ArrowRight, Calendar, CheckCircle2, MapPin, Sparkles, Users } from 'lucide-react';
import { EASE_OUT, fadeUp, staggerContainer } from '../lib/motion.js';

const heroLine = {
  hidden: { opacity: 0, y: 26, filter: 'blur(6px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.65, ease: EASE_OUT },
  },
};

export default function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-white/[0.06]">
      {/* Atmospheric background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 subtle-grid-fade opacity-70" />
      <div
        aria-hidden="true"
        className="aurora-orb pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[880px] -translate-x-1/2 rounded-full bg-violet-600/[0.17] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="aurora-orb-slow pointer-events-none absolute -right-24 top-16 h-[380px] w-[460px] rounded-full bg-blue-600/[0.13] blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 bottom-0 h-[300px] w-[380px] rounded-full bg-indigo-600/[0.08] blur-[100px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#080B14] to-transparent"
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8 lg:pb-28">
        <div className="grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
          <motion.div
            variants={staggerContainer(0.09, 0.05)}
            initial="hidden"
            animate="visible"
            className="lg:col-span-7"
          >
            <motion.div variants={fadeUp} className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3.5 py-1 text-xs font-medium text-violet-200 backdrop-blur-sm">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-violet-400" />
              </span>
              Modern Event Platform · Built for Teams
            </motion.div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.6rem] lg:leading-[1.06]">
              <motion.span variants={heroLine} className="block">
                Where great events
              </motion.span>{' '}
              <motion.span variants={heroLine} className="text-gradient block">
                come together
              </motion.span>
            </h1>

            <motion.p
              variants={fadeUp}
              className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg"
            >
              Gatherly connects organizers and attendees on one calm, reliable platform. Publish
              events, manage real-time seat capacity, and deliver effortless registration from
              first invite to final check-in.
            </motion.p>

            <motion.div
              variants={fadeUp}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <motion.a
                href="#discover"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                className="group inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_-16px_rgba(124,92,255,0.85)] transition-shadow hover:shadow-[0_20px_46px_-14px_rgba(124,92,255,1)]"
              >
                Explore Events
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </motion.a>
              <motion.a
                href="#features"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-200 backdrop-blur-sm transition-colors hover:border-white/25 hover:bg-white/[0.07]"
              >
                Platform Overview
              </motion.a>
            </motion.div>

            <motion.div
              variants={fadeUp}
              className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-white/[0.07] pt-6 text-sm text-slate-400"
            >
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
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.18, ease: EASE_OUT }}
            className="relative lg:col-span-5"
          >
            {/* Floating decorative chips */}
            <div
              aria-hidden="true"
              className="float-soft glass-panel absolute -right-4 -top-7 z-10 hidden items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-emerald-200 shadow-xl shadow-black/40 lg:flex"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              Seat confirmed
            </div>
            <div
              aria-hidden="true"
              className="float-soft-delayed glass-panel absolute -bottom-6 -left-8 z-10 hidden items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 shadow-xl shadow-black/40 lg:flex"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/20 text-violet-200">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span>
                <span className="block font-semibold text-white">Live capacity sync</span>
                <span className="text-[11px] text-slate-400">Updated in real time</span>
              </span>
            </div>

            <div className="glass-panel-strong relative rounded-2xl p-5 shadow-2xl shadow-black/50 sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 -top-px h-px bg-gradient-to-r from-transparent via-violet-400/60 to-transparent"
              />
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-violet-500/25 bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-200">
                  Featured Preview
                </span>
                <span className="text-xs font-medium text-slate-400">Sample Event</span>
              </div>

              <div className="group relative mt-4 h-40 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0F1C]">
                <img
                  src="/images/event-reception.jpg"
                  alt="Attendees networking at an evening Gatherly event"
                  loading="eager"
                  className="h-full w-full object-cover opacity-90 transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080B14] via-[#080B14]/45 to-transparent" />
                <div className="absolute inset-x-4 bottom-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
                    <Calendar className="h-3.5 w-3.5 text-violet-300" />
                    Jan 18, 2027 · 09:00 AM
                  </p>
                  <p className="mt-1 font-display text-lg font-bold leading-snug text-white">
                    Northstar Product &amp; Engineering Summit
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-300">
                    <MapPin className="h-3.5 w-3.5 text-blue-300" />
                    Seattle Convention Center · Hall B
                  </p>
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
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: '82%' }}
                    transition={{ duration: 1, delay: 0.55, ease: EASE_OUT }}
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                  />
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
