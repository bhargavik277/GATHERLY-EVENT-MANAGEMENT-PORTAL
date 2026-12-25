import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import Reveal from './motion/Reveal.jsx';

export default function CtaSection() {
  return (
    <section id="get-started" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-[#0E1322] px-6 py-14 text-center sm:px-12 sm:py-16">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center opacity-30"
            style={{ backgroundImage: "url('/images/event-reception.jpg')" }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#0B1020]/95 via-[#0E1322]/88 to-[#0B1224]/70"
          />
          <div
            aria-hidden="true"
            className="aurora-orb pointer-events-none absolute -top-24 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-violet-600/25 blur-[90px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/50 to-transparent"
          />

          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ready to host events without the operational friction?
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              Gatherly brings event discovery, registration, organizer workflows, and platform
              administration together in one reliable portal. Create an account to start exploring
              or managing events.
            </p>
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.4 }}
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
              className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"
            >
              <motion.a
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
                }}
                href="#discover"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_-16px_rgba(124,92,255,0.9)] transition-shadow hover:shadow-[0_20px_46px_-14px_rgba(124,92,255,1)]"
              >
                Preview Event Catalog
                <ArrowUpRight className="h-4 w-4" />
              </motion.a>
              <motion.a
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
                }}
                href="#features"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                className="inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-200 backdrop-blur-sm transition-colors hover:bg-white/[0.09]"
              >
                Review Capabilities
              </motion.a>
            </motion.div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
