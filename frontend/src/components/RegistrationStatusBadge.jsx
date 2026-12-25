import { motion } from 'framer-motion';
import { EASE_OUT } from '../lib/motion.js';

export default function RegistrationStatusBadge({ status }) {
  if (status === 'CONFIRMED') {
    return (
      <motion.span
        key="CONFIRMED"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
        className="inline-flex items-center rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300"
      >
        Confirmed
      </motion.span>
    );
  }
  if (status === 'CANCELLED') {
    return (
      <motion.span
        key="CANCELLED"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
        className="inline-flex items-center rounded-md border border-slate-500/30 bg-slate-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300"
      >
        Cancelled
      </motion.span>
    );
  }
  return null;
}
