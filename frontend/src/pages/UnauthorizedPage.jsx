import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldAlert } from 'lucide-react';
import { EASE_OUT } from '../lib/motion.js';
import AppShell from '../components/AppShell.jsx';

export default function UnauthorizedPage() {
  return (
    <AppShell>
      <div className="relative isolate flex min-h-[60vh] items-center justify-center overflow-hidden px-4 py-24 sm:px-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 subtle-grid-fade opacity-35"
        />
        <div
          aria-hidden="true"
          className="aurora-orb pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[300px] w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/[0.06] blur-[100px]"
        />
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
          className="mx-auto flex max-w-lg flex-col items-center text-center"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-amber-300 shadow-[0_12px_36px_-16px_rgba(245,158,11,0.6)]">
            <ShieldAlert className="h-7 w-7" strokeWidth={1.8} />
          </span>
          <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-white">
            Access denied
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Your account does not have permission to view this page. Contact an administrator if
            you believe this is a mistake.
          </p>
          <div className="mt-8 flex items-center gap-3">
            <Link
              to="/dashboard"
              className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_-12px_rgba(124,92,255,0.8)] transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-violet-500 active:scale-[0.98]"
            >
              Go to dashboard
            </Link>
            <Link
              to="/"
              className="rounded-lg border border-white/12 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/5"
            >
              Return home
            </Link>
          </div>
        </motion.div>
      </div>
    </AppShell>
  );
}
