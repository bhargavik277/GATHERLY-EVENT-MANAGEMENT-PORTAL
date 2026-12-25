import { motion } from 'framer-motion';
import { EASE_OUT } from '../lib/motion.js';
import Card from './ui/Card.jsx';

/**
 * Lightweight accessible chart primitives built with SVG, Framer Motion and Tailwind.
 * No external charting dependency is required.
 */

export function DonutChart({ data = [], total = 0, ariaLabel = '', emptyMessage = 'No data yet' }) {
  const segments = data.filter((item) => Number(item.value) > 0);
  const effectiveTotal = total > 0 ? total : segments.reduce((sum, item) => sum + item.value, 0);

  if (segments.length === 0 || effectiveTotal <= 0) {
    return (
      <div className="flex min-h-[180px] items-center justify-center rounded-xl border border-dashed border-white/[0.1] bg-white/[0.02] px-4 py-8 text-center text-xs text-slate-400">
        {emptyMessage}
      </div>
    );
  }

  let offset = 0;
  const arcs = segments.map((item) => {
    const percent = (item.value / effectiveTotal) * 100;
    const arc = { ...item, percent, offset };
    offset += percent;
    return arc;
  });

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
      <svg
        viewBox="0 0 120 120"
        role="img"
        aria-label={ariaLabel}
        className="h-36 w-36 shrink-0"
      >
        <circle
          cx="60"
          cy="60"
          r="42"
          fill="none"
          strokeWidth="14"
          className="stroke-white/[0.06]"
        />
        {arcs.map((arc, index) => (
          <motion.circle
            key={arc.label}
            cx="60"
            cy="60"
            r="42"
            fill="none"
            strokeWidth="14"
            pathLength="100"
            initial={{ strokeDasharray: '0 100' }}
            whileInView={{
              strokeDasharray: `${arc.percent} ${100 - arc.percent}`,
            }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.85, delay: index * 0.1, ease: EASE_OUT }}
            strokeDashoffset={-arc.offset}
            transform="rotate(-90 60 60)"
            className={arc.strokeClass || 'stroke-violet-400'}
          >
            <title>{`${arc.label}: ${arc.value} (${arc.percent.toFixed(1)}%)`}</title>
          </motion.circle>
        ))}
        <text
          x="60"
          y="58"
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize="20"
          fontWeight="700"
        >
          {effectiveTotal}
        </text>
        <text x="60" y="73" textAnchor="middle" fill="#94A3B8" fontSize="8">
          total
        </text>
      </svg>

      <ul className="w-full max-w-[220px] space-y-2">
        {arcs.map((arc, index) => (
          <motion.li
            key={arc.label}
            initial={{ opacity: 0, x: -6 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.3, delay: 0.15 + index * 0.06, ease: EASE_OUT }}
            className="flex items-center justify-between gap-3 text-xs"
          >
            <span className="flex items-center gap-2 text-slate-300">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${arc.colorClass || 'bg-violet-400'}`}
              />
              {arc.label}
            </span>
            <span className="font-semibold text-white">
              {arc.value}
              <span className="ml-1 font-normal text-slate-500">
                ({arc.percent.toFixed(1)}%)
              </span>
            </span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

export function HorizontalBarChart({
  items = [],
  max = null,
  ariaLabel = '',
  emptyMessage = 'No data yet',
  valueFormatter = (value) => value,
}) {
  if (items.length === 0) {
    return (
      <div className="flex min-h-[180px] items-center justify-center rounded-xl border border-dashed border-white/[0.1] bg-white/[0.02] px-4 py-8 text-center text-xs text-slate-400">
        {emptyMessage}
      </div>
    );
  }

  const maxValue = max ?? Math.max(...items.map((item) => Number(item.value) || 0), 1);
  const safeMax = maxValue > 0 ? maxValue : 1;

  return (
    <div role="img" aria-label={ariaLabel} className="space-y-3.5">
      {items.map((item, index) => {
        const value = Number(item.value) || 0;
        const widthPercent = Math.min(Math.max((value / safeMax) * 100, 0), 100);
        return (
          <div key={item.label} title={item.tooltip || `${item.label}: ${valueFormatter(value)}`}>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="truncate font-medium text-slate-200">{item.label}</span>
              <span className="shrink-0 font-semibold text-white">
                {valueFormatter(value)}
                {item.secondary && (
                  <span className="ml-1.5 font-normal text-slate-500">{item.secondary}</span>
                )}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: `${widthPercent}%` }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.75, delay: Math.min(index * 0.05, 0.3), ease: EASE_OUT }}
                className={`h-full rounded-full ${item.colorClass || 'bg-violet-500'}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ChartPanel({ title, subtitle, children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, ease: EASE_OUT }}
      className={className}
    >
      <Card className="h-full p-5 transition-colors duration-300 hover:border-white/[0.14] sm:p-6">
        <h2 className="font-display text-base font-bold text-white">{title}</h2>
        {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
        <div className="mt-5">{children}</div>
      </Card>
    </motion.div>
  );
}
