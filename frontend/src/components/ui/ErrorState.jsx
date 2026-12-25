import { motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import { EASE_OUT } from '../../lib/motion.js';
import Button from './Button.jsx';

export default function ErrorState({
  title = 'Something went wrong',
  message = 'We could not load this content right now. Please try again.',
  onRetry = null,
}) {
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
      className="flex flex-col items-center justify-center rounded-2xl border border-red-500/20 bg-red-950/15 px-6 py-12 text-center"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-500/25 bg-red-500/10 text-red-400">
        <AlertCircle className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-display text-base font-bold text-white">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-300">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-5">
          Try again
        </Button>
      )}
    </motion.div>
  );
}
