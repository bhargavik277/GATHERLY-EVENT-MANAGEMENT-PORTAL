import { motion } from 'framer-motion';
import {
  BarChart3,
  CalendarCog,
  Compass,
  ShieldCheck,
  TicketCheck,
  UserCheck,
} from 'lucide-react';
import { hoverLift, staggerCard, staggerContainer } from '../lib/motion.js';
import Reveal from './motion/Reveal.jsx';

const FEATURES = [
  {
    icon: CalendarCog,
    title: 'Full Event Lifecycle',
    description:
      'Create drafts, edit schedules, publish listings, and handle cancellations with predictable status transitions.',
  },
  {
    icon: Compass,
    title: 'Structured Discovery',
    description:
      'Help attendees find the right sessions fast with clean categories, search, date filters, and dedicated detail pages.',
  },
  {
    icon: TicketCheck,
    title: 'Capacity Enforcement',
    description:
      'Protect every event from overbooking with server-side seat validation and instant attendee registration updates.',
  },
  {
    icon: UserCheck,
    title: 'Organizer Rosters',
    description:
      'Keep attendee lists clear and actionable so organizers can prepare check-ins and track cancellations effortlessly.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Access',
    description:
      'Dedicated permissions for ADMIN, ORGANIZER, and ATTENDEE accounts backed by Argon2id hashing and JWT authentication.',
  },
  {
    icon: BarChart3,
    title: 'Platform Analytics',
    description:
      'Give administrators and organizers visibility into event volume, registration totals, and seat utilization from a single view.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Publish with clarity',
    detail: 'Organizers configure titles, schedules, venues, categories, and seat limits.',
  },
  {
    step: '02',
    title: 'Register in seconds',
    detail: 'Attendees discover relevant events and reserve or cancel their seat confidently.',
  },
  {
    step: '03',
    title: 'Manage with control',
    detail: 'Real-time rosters and platform oversight keep every event on track.',
  },
];

export default function FeatureHighlights() {
  return (
    <section id="features" className="relative border-y border-white/[0.06] bg-[#0B0F1C]/80 py-20 sm:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent"
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">
            Built to Scale
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Everything an event portal needs, cleanly architected
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">
            Gatherly pairs a responsive React frontend with a FastAPI backend so attendees,
            organizers, and administrators each get a clear, focused workspace.
          </p>
        </Reveal>

        <motion.div
          variants={staggerContainer(0.07)}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.12 }}
          className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                variants={staggerCard}
                whileHover={hoverLift}
                className="group relative rounded-2xl border border-white/[0.07] bg-[#101627]/75 p-6 transition-[border-color,box-shadow] duration-300 hover:border-violet-500/30 hover:shadow-xl hover:shadow-violet-950/20"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/0 to-transparent transition-colors duration-500 group-hover:via-violet-400/50"
                />
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-300 transition-transform duration-300 group-hover:scale-105 group-hover:border-violet-400/40">
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <h3 className="mt-4 font-display text-base font-bold text-white">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {feature.description}
                </p>
              </motion.div>
            );
          })}
        </motion.div>

        <Reveal delay={0.1} className="mt-16">
          <div
            id="how-it-works"
            className="relative grid gap-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1322] p-6 sm:p-8 lg:grid-cols-3"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-blue-600/10 blur-3xl"
            />
            {STEPS.map((item, index) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.4, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex gap-4"
              >
                <span className="font-display text-sm font-bold text-violet-400">{item.step}</span>
                <div>
                  <h4 className="font-display text-sm font-bold text-white">{item.title}</h4>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">{item.detail}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
