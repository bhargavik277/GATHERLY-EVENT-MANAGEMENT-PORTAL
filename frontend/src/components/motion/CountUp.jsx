import { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { EASE_SOFT } from '../../lib/motion.js';

/**
 * Animated metric value sourced from real API data.
 *
 * The final value stays in a real text node so assistive tech and tests read it
 * immediately. A visual layer counts up over the same space while animating.
 * The visual digits are split into spans so the DOM never holds a duplicate
 * full-number text node.
 */
export default function CountUp({ value, className = '', duration = 0.9 }) {
  const prefersReducedMotion = useReducedMotion();
  const numeric = Number(value);
  const canAnimate = Number.isFinite(numeric) && !prefersReducedMotion;
  const [display, setDisplay] = useState(() => (canAnimate ? 0 : numeric));
  const [settled, setSettled] = useState(!canAnimate);

  useEffect(() => {
    if (!canAnimate) {
      setDisplay(numeric);
      setSettled(true);
      return undefined;
    }

    setSettled(false);
    setDisplay(0);
    const controls = animate(0, numeric, {
      duration,
      ease: EASE_SOFT,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
      onComplete: () => setSettled(true),
    });
    return () => controls.stop();
  }, [canAnimate, duration, numeric]);

  const formatted = String(value);
  const visible = settled ? formatted : String(display);

  return (
    <p
      className={`relative tabular-nums ${className}`}
      style={{ color: 'transparent' }}
    >
      {formatted}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-start text-white"
      >
        {visible.split('').map((char, index) => (
          <span key={`${index}-${char}`}>{char}</span>
        ))}
      </span>
    </p>
  );
}
