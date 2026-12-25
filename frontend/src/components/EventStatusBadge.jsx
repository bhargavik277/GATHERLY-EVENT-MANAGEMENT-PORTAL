import { motion } from 'framer-motion';
import { EASE_OUT } from '../lib/motion.js';

const STYLES = {
  DRAFT: 'border-slate-500/30 bg-slate-500/15 text-slate-300',
  PUBLISHED: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
  CANCELLED: 'border-red-500/25 bg-red-500/10 text-red-300',
  COMPLETED: 'border-blue-500/25 bg-blue-500/10 text-blue-300',
};

const LABELS = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

export default function EventStatusBadge({ status }) {
  const tone = STYLES[status] || STYLES.DRAFT;
  const label = LABELS[status] || status || 'Unknown';

  return (
    <motion.span
      key={status}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${tone}`}
    >
      {label}
    </motion.span>
  );
}
