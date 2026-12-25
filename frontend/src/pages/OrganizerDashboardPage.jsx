import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CalendarDays,
  CheckCircle2,
  FileText,
  Plus,
  TicketCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { eventsApi } from '../lib/apiClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  EASE_OUT,
  hoverLift,
  hoverLiftSmall,
  staggerContainer,
  staggerItem,
} from '../lib/motion.js';
import AppShell from '../components/AppShell.jsx';
import EventStatusBadge from '../components/EventStatusBadge.jsx';
import { ChartPanel, DonutChart, HorizontalBarChart } from '../components/Charts.jsx';
import CountUp from '../components/motion/CountUp.jsx';
import Reveal from '../components/motion/Reveal.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

const STATUS_COLORS = {
  DRAFT: { bar: 'bg-slate-400', donut: 'stroke-slate-400', dot: 'bg-slate-400' },
  PUBLISHED: { bar: 'bg-emerald-400', donut: 'stroke-emerald-400', dot: 'bg-emerald-400' },
  CANCELLED: { bar: 'bg-red-400', donut: 'stroke-red-400', dot: 'bg-red-400' },
  COMPLETED: { bar: 'bg-blue-400', donut: 'stroke-blue-400', dot: 'bg-blue-400' },
};

function formatEventDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function OrganizerDashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await eventsApi.getManageAnalytics();
      setAnalytics(data);
    } catch (err) {
      setError(err?.message || 'Unable to load dashboard analytics.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const metricCards = useMemo(() => {
    if (!analytics) return [];
    return [
      {
        label: 'Total events',
        value: analytics.total_events,
        icon: CalendarDays,
        accent: 'text-violet-300 bg-violet-500/15',
      },
      {
        label: 'Draft events',
        value: analytics.draft_events,
        icon: FileText,
        accent: 'text-slate-300 bg-slate-500/15',
      },
      {
        label: 'Published events',
        value: analytics.published_events,
        icon: CheckCircle2,
        accent: 'text-emerald-300 bg-emerald-500/15',
      },
      {
        label: 'Cancelled events',
        value: analytics.cancelled_events,
        icon: XCircle,
        accent: 'text-red-300 bg-red-500/15',
      },
      {
        label: 'Completed events',
        value: analytics.completed_events,
        icon: CalendarDays,
        accent: 'text-blue-300 bg-blue-500/15',
      },
      {
        label: 'Confirmed registrations',
        value: analytics.total_confirmed_registrations,
        icon: TicketCheck,
        accent: 'text-violet-300 bg-violet-500/15',
      },
      {
        label: 'Upcoming published',
        value: analytics.upcoming_published_events,
        icon: CalendarDays,
        accent: 'text-emerald-300 bg-emerald-500/15',
      },
      {
        label: 'Available seats',
        value: analytics.available_seats,
        icon: Users,
        accent: 'text-blue-300 bg-blue-500/15',
      },
    ];
  }, [analytics]);

  const upcomingEvents = useMemo(() => {
    if (!analytics?.event_performance) return [];
    return analytics.event_performance
      .filter((evt) => evt.status === 'PUBLISHED' && evt.is_upcoming)
      .sort((a, b) => new Date(a.start_datetime) - new Date(b.start_datetime))
      .slice(0, 5);
  }, [analytics]);

  const eventStatusData = analytics
    ? [
        {
          label: 'Published',
          value: analytics.published_events,
          strokeClass: 'stroke-emerald-400',
          colorClass: 'bg-emerald-400',
        },
        {
          label: 'Draft',
          value: analytics.draft_events,
          strokeClass: 'stroke-slate-400',
          colorClass: 'bg-slate-400',
        },
        {
          label: 'Cancelled',
          value: analytics.cancelled_events,
          strokeClass: 'stroke-red-400',
          colorClass: 'bg-red-400',
        },
        {
          label: 'Completed',
          value: analytics.completed_events,
          strokeClass: 'stroke-blue-400',
          colorClass: 'bg-blue-400',
        },
      ]
    : [];

  const registrationStatusData = analytics
    ? [
        {
          label: 'Confirmed',
          value: analytics.total_confirmed_registrations,
          strokeClass: 'stroke-violet-400',
          colorClass: 'bg-violet-400',
        },
        {
          label: 'Cancelled',
          value: analytics.total_cancelled_registrations,
          strokeClass: 'stroke-slate-500',
          colorClass: 'bg-slate-500',
        },
      ]
    : [];

  const registrationBars = analytics
    ? analytics.event_performance.slice(0, 8).map((evt) => ({
        label: evt.title,
        value: evt.confirmed_registrations,
        secondary: `/ ${evt.total_capacity} seats`,
        colorClass: STATUS_COLORS[evt.status]?.bar || 'bg-violet-500',
        tooltip: `${evt.title}: ${evt.confirmed_registrations} confirmed of ${evt.total_capacity} seats (${evt.utilization_percent}% utilized)`,
      }))
    : [];

  const utilizationBars = analytics
    ? analytics.event_performance.map((evt) => ({
        label: evt.title,
        value: evt.utilization_percent,
        secondary: `${evt.confirmed_registrations} / ${evt.total_capacity}`,
        colorClass: STATUS_COLORS[evt.status]?.bar || 'bg-violet-500',
        tooltip: `${evt.title}: ${evt.confirmed_registrations} of ${evt.total_capacity} seats filled (${evt.remaining_capacity} remaining)`,
      }))
    : [];

  const registrationTotal = analytics
    ? analytics.total_confirmed_registrations + analytics.total_cancelled_registrations
    : 0;

  return (
    <AppShell>
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 subtle-grid-fade opacity-40"
        />
        <div
          aria-hidden="true"
          className="aurora-orb pointer-events-none absolute -top-36 left-1/4 -z-10 h-[320px] w-[560px] rounded-full bg-violet-700/[0.11] blur-[110px]"
        />

        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
                {isAdmin ? 'Platform Event Analytics' : 'Organizer Workspace'}
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                Welcome, {user?.full_name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-400">
                {isAdmin
                  ? 'Platform-wide event and registration performance from live aggregate data.'
                  : 'Track every event status, registration, and seat across all of your events.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/organizer/events"
                className="rounded-lg border border-white/12 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-white/[0.06] active:translate-y-0"
              >
                Manage Events
              </Link>
              <Link
                to="/organizer/events/new"
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_-12px_rgba(124,92,255,0.8)] transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-violet-500 active:translate-y-0"
              >
                <Plus className="h-4 w-4" />
                Create Event
              </Link>
              {isAdmin && (
                <Link
                  to="/admin/dashboard"
                  className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-sm font-semibold text-violet-200 transition-colors hover:bg-violet-500/20"
                >
                  Admin Console
                </Link>
              )}
            </div>
          </motion.div>

          {isLoading && (
            <div className="mt-8 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-28 rounded-2xl" />
                ))}
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                {[0, 1, 2, 3].map((idx) => (
                  <Skeleton key={idx} className="h-64 rounded-2xl" />
                ))}
              </div>
            </div>
          )}

          {!isLoading && error && (
            <div className="mt-8">
              <ErrorState title="Could not load analytics" message={error} onRetry={loadAnalytics} />
            </div>
          )}

          {!isLoading && !error && analytics && (
            <>
              <motion.div
                variants={staggerContainer(0.05)}
                initial="hidden"
                animate="visible"
                className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                {metricCards.map((item) => {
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

              <div className="mt-10 flex items-end justify-between gap-4">
                <Reveal>
                  <h2 className="font-display text-xl font-bold text-white">Analytics</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {analytics.total_cancelled_registrations} cancelled registrations ·{' '}
                    {analytics.published_confirmed_registrations} confirmed of{' '}
                    {analytics.published_capacity} published seats (
                    {analytics.published_utilization_percent}% utilization)
                  </p>
                </Reveal>
              </div>

              <div className="mt-4 grid gap-5 lg:grid-cols-2">
                <ChartPanel
                  title="Event status distribution"
                  subtitle="Every scoped event grouped by lifecycle status."
                >
                  <DonutChart
                    data={eventStatusData}
                    total={analytics.total_events}
                    ariaLabel={`Event status distribution: ${analytics.published_events} published, ${analytics.draft_events} draft, ${analytics.cancelled_events} cancelled, ${analytics.completed_events} completed`}
                    emptyMessage="Create an event to see its status breakdown."
                  />
                </ChartPanel>

                <ChartPanel
                  title="Registration status distribution"
                  subtitle="Confirmed and cancelled registrations across all scoped events."
                >
                  <DonutChart
                    data={registrationStatusData}
                    total={registrationTotal}
                    ariaLabel={`Registration status distribution: ${analytics.total_confirmed_registrations} confirmed, ${analytics.total_cancelled_registrations} cancelled`}
                    emptyMessage="Registrations will appear here once attendees book."
                  />
                </ChartPanel>

                <ChartPanel
                  title="Event-wise confirmed registrations"
                  subtitle="Top events by confirmed attendees. Bars use event status colors."
                >
                  <HorizontalBarChart
                    items={registrationBars}
                    ariaLabel={`Event-wise confirmed registrations: ${
                      registrationBars.length
                        ? registrationBars
                            .map((item) => `${item.label} ${item.value}`)
                            .join(', ')
                        : 'no events'
                    }`}
                    emptyMessage="No events to compare yet."
                  />
                </ChartPanel>

                <ChartPanel
                  title="Capacity utilization by event"
                  subtitle="Share of each event's capacity filled by confirmed registrations."
                >
                  <HorizontalBarChart
                    items={utilizationBars}
                    max={100}
                    valueFormatter={(value) => `${Number(value).toFixed(1)}%`}
                    ariaLabel={`Capacity utilization by event: ${
                      utilizationBars.length
                        ? utilizationBars
                            .map((item) => `${item.label} ${item.value}%`)
                            .join(', ')
                        : 'no events'
                    }`}
                    emptyMessage="Capacity utilization appears once events exist."
                  />
                </ChartPanel>
              </div>

              <div className="mt-10">
                <Reveal className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Upcoming published events
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      {analytics.upcoming_published_events} upcoming published{' '}
                      {analytics.upcoming_published_events === 1 ? 'event' : 'events'} with{' '}
                      {analytics.available_seats} available seats.
                    </p>
                  </div>
                  <Link
                    to="/organizer/events"
                    className="shrink-0 text-xs font-semibold text-violet-400 hover:text-violet-300"
                  >
                    View all →
                  </Link>
                </Reveal>

                {upcomingEvents.length === 0 ? (
                  <div className="mt-4">
                    <EmptyState
                      title="No upcoming published events"
                      description="Publish a draft event to open registration and track capacity here."
                      action={
                        <Link
                          to="/organizer/events/new"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Create Event
                        </Link>
                      }
                    />
                  </div>
                ) : (
                  <motion.div
                    variants={staggerContainer(0.06)}
                    initial="hidden"
                    animate="visible"
                    className="mt-4 space-y-3"
                  >
                    {upcomingEvents.map((evt) => (
                      <motion.div key={evt.id} variants={staggerItem} whileHover={hoverLiftSmall}>
                        <Card className="flex flex-col justify-between gap-3 p-5 transition-[border-color,box-shadow] duration-300 hover:border-violet-500/30 sm:flex-row sm:items-center">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <EventStatusBadge status={evt.status} />
                              <span className="text-xs text-slate-400">
                                {formatEventDate(evt.start_datetime)}
                              </span>
                            </div>
                            <p className="mt-1.5 font-display text-base font-bold text-white">
                              {evt.title}
                            </p>
                            <p className="text-xs text-slate-400">
                              {evt.confirmed_registrations} / {evt.total_capacity} confirmed ·{' '}
                              {evt.remaining_capacity} remaining · {evt.utilization_percent}%
                              utilized
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/events/${evt.id}`}
                              className="rounded-lg border border-white/12 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.06]"
                            >
                              View
                            </Link>
                            <Link
                              to={`/organizer/events/${evt.id}/edit`}
                              className="rounded-lg bg-violet-600/20 px-3 py-1.5 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-600/35"
                            >
                              Manage
                            </Link>
                          </div>
                        </Card>
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </AppShell>
  );
}
