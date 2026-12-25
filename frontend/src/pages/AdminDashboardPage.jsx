import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, CheckCircle2, FileText, TicketCheck, Users, XCircle } from 'lucide-react';
import { adminApi } from '../lib/apiClient.js';
import {
  EASE_OUT,
  hoverLift,
  staggerContainer,
  staggerItem,
} from '../lib/motion.js';
import AdminLayout from '../components/AdminLayout.jsx';
import CountUp from '../components/motion/CountUp.jsx';
import Reveal from '../components/motion/Reveal.jsx';
import Card from '../components/ui/Card.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

export default function AdminDashboardPage() {
  const [metrics, setMetrics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMetrics = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await adminApi.getDashboard();
      setMetrics(data);
    } catch (err) {
      setError(err?.message || 'Unable to load platform metrics.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const statCards = metrics
    ? [
        { label: 'Total users', value: metrics.total_users, icon: Users, accent: 'text-violet-300 bg-violet-500/15' },
        { label: 'Active users', value: metrics.active_users, icon: CheckCircle2, accent: 'text-emerald-300 bg-emerald-500/15' },
        { label: 'Inactive users', value: metrics.inactive_users, icon: XCircle, accent: 'text-slate-300 bg-slate-500/15' },
        { label: 'Total events', value: metrics.total_events, icon: CalendarDays, accent: 'text-blue-300 bg-blue-500/15' },
        { label: 'Published events', value: metrics.published_events, icon: CheckCircle2, accent: 'text-emerald-300 bg-emerald-500/15' },
        { label: 'Draft events', value: metrics.draft_events, icon: FileText, accent: 'text-amber-300 bg-amber-500/15' },
        { label: 'Cancelled events', value: metrics.cancelled_events, icon: XCircle, accent: 'text-red-300 bg-red-500/15' },
        { label: 'Completed events', value: metrics.completed_events, icon: CalendarDays, accent: 'text-blue-300 bg-blue-500/15' },
        { label: 'Confirmed registrations', value: metrics.total_confirmed_registrations, icon: TicketCheck, accent: 'text-violet-300 bg-violet-500/15' },
        { label: 'Upcoming published', value: metrics.upcoming_published_events, icon: CalendarDays, accent: 'text-indigo-300 bg-indigo-500/15' },
      ]
    : [];

  const eventStatusSegments = metrics
    ? [
        { key: 'published', value: metrics.published_events, color: 'bg-emerald-400' },
        { key: 'draft', value: metrics.draft_events, color: 'bg-slate-400' },
        { key: 'cancelled', value: metrics.cancelled_events, color: 'bg-red-400' },
        { key: 'completed', value: metrics.completed_events, color: 'bg-blue-400' },
      ].filter((seg) => seg.value > 0)
    : [];

  return (
    <AdminLayout>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
      >
        <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
          Platform Administration
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
          Admin Dashboard
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Real-time aggregate metrics across Gatherly users, events, and registrations.
        </p>
      </motion.div>

      {isLoading && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-2xl" />
          ))}
        </div>
      )}

      {!isLoading && error && (
        <div className="mt-8">
          <ErrorState title="Could not load metrics" message={error} onRetry={loadMetrics} />
        </div>
      )}

      {!isLoading && !error && metrics && (
        <>
          <motion.div
            variants={staggerContainer(0.04)}
            initial="hidden"
            animate="visible"
            className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            {statCards.map((item) => {
              const Icon = item.icon;
              return (
                <motion.div key={item.label} variants={staggerItem} whileHover={hoverLift}>
                  <Card className="group h-full p-5 transition-[border-color,box-shadow] duration-300 hover:border-violet-500/30 hover:shadow-xl hover:shadow-violet-950/20">
                    <span
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-105 ${item.accent}`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <p className="mt-3 text-xs text-slate-400">{item.label}</p>
                    <CountUp
                      value={item.value}
                      className="mt-1 font-display text-2xl font-bold text-white"
                    />
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>

          {metrics.total_events > 0 && (
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <Reveal delay={0.08}>
                <Card className="h-full p-5">
                  <h2 className="font-display text-sm font-bold text-white">Event status mix</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Share of all {metrics.total_events} events by lifecycle status.
                  </p>
                  <div
                    className="mt-4 flex h-3 overflow-hidden rounded-full bg-white/[0.06]"
                    role="img"
                    aria-label={`Event status mix: ${metrics.published_events} published, ${metrics.draft_events} draft, ${metrics.cancelled_events} cancelled, ${metrics.completed_events} completed`}
                  >
                    {eventStatusSegments.map((seg, index) => (
                      <motion.div
                        key={seg.key}
                        initial={{ width: 0 }}
                        animate={{ width: `${(seg.value / metrics.total_events) * 100}%` }}
                        transition={{ duration: 0.8, delay: 0.1 + index * 0.08, ease: EASE_OUT }}
                        className={seg.color}
                      />
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>Published {metrics.published_events}</span>
                    <span>Draft {metrics.draft_events}</span>
                    <span>Cancelled {metrics.cancelled_events}</span>
                    <span>Completed {metrics.completed_events}</span>
                  </div>
                </Card>
              </Reveal>

              <Reveal delay={0.14}>
                <Card className="h-full p-5">
                  <h2 className="font-display text-sm font-bold text-white">Account status</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Active and inactive accounts out of {metrics.total_users} users.
                  </p>
                  <div
                    className="mt-4 flex h-3 overflow-hidden rounded-full bg-white/[0.06]"
                    role="img"
                    aria-label={`Account status: ${metrics.active_users} active, ${metrics.inactive_users} inactive`}
                  >
                    {metrics.active_users > 0 && (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${(metrics.active_users / metrics.total_users) * 100}%`,
                        }}
                        transition={{ duration: 0.8, delay: 0.15, ease: EASE_OUT }}
                        className="bg-violet-400"
                      />
                    )}
                    {metrics.inactive_users > 0 && (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${(metrics.inactive_users / metrics.total_users) * 100}%`,
                        }}
                        transition={{ duration: 0.8, delay: 0.25, ease: EASE_OUT }}
                        className="bg-slate-500"
                      />
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>Active {metrics.active_users}</span>
                    <span>Inactive {metrics.inactive_users}</span>
                  </div>
                </Card>
              </Reveal>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
}
