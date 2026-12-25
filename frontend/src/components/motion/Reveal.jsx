import { motion } from 'framer-motion';
import { EASE_OUT, VIEWPORT_ONCE } from '../../lib/motion.js';

/**
 * Scroll-triggered reveal wrapper.
 * Animates once by default; MotionConfig handles prefers-reduced-motion globally.
 */
export default function Reveal({
  children,
  className = '',
  delay = 0,
  y = 18,
  duration = 0.55,
  amount = 0.2,
  once = true,
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount }}
      transition={{ duration, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

export { VIEWPORT_ONCE };
