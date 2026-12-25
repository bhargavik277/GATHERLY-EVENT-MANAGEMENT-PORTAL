import { motion } from 'framer-motion';
import { CalendarSearch } from 'lucide-react';
import { EASE_OUT } from '../../lib/motion.js';

export default function EmptyState({
  icon = CalendarSearch,
  title = 'Nothing here yet',
  description = 'Check back soon or adjust your filters.',
  action = null,
}) {
  const Icon = icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_OUT }}
      className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-[#0B0F1C]/60 px-6 py-14 text-center"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-slate-400">
        <Icon className="h-6 w-6" strokeWidth={1.7} />
      </span>
      <h3 className="mt-4 font-display text-base font-bold text-white">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-400">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
}
