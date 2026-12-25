import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { registrationsApi } from '../lib/apiClient.js';
import { EASE_OUT, staggerContainer, staggerItem } from '../lib/motion.js';
import AppShell from '../components/AppShell.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import RegistrationStatusBadge from '../components/RegistrationStatusBadge.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

const PAGE_SIZE = 10;

function formatDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'TBA';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function isPastEvent(event) {
  const start = new Date(event?.start_datetime).getTime();
  return !Number.isNaN(start) && start <= Date.now();
}

export default function MyRegistrationsPage() {
  const [registrations, setRegistrations] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadRegistrations = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await registrationsApi.getMyRegistrations({
        page,
        page_size: PAGE_SIZE,
        status: statusFilter || undefined,
      });
      setRegistrations(res?.items || []);
      setTotal(res?.total ?? 0);
      setTotalPages(res?.total_pages ?? 0);
    } catch (err) {
      setError(err?.message || 'Unable to load your registrations.');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadRegistrations();
  }, [loadRegistrations]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget || isCancelling) return;
    setIsCancelling(true);
    setFeedback(null);
    try {
      await registrationsApi.cancelRegistration(cancelTarget.id);
      setCancelTarget(null);
      setFeedback({
        type: 'success',
        message: 'Your registration has been cancelled and your reserved seat has been released.',
      });
      await loadRegistrations();
    } catch (err) {
      setCancelTarget(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to cancel this registration.',
      });
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <AppShell>
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 subtle-grid-fade opacity-40"
        />
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
                Attendee Schedule
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                My Registrations
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Track your upcoming, past, and cancelled event registrations.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter registrations by status"
              className="flex flex-wrap gap-2"
            >
              {[
                { value: '', label: 'All' },
                { value: 'CONFIRMED', label: 'Confirmed' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ].map((tab) => {
                const active = statusFilter === tab.value;
                return (
                  <motion.button
                    key={tab.label}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      setStatusFilter(tab.value);
                      setPage(1);
                    }}
                    className={`relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active ? 'text-white' : 'border border-white/[0.08] bg-white/[0.02] text-slate-300 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="registrations-status-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-violet-600 shadow-[0_8px_22px_-10px_rgba(124,92,255,0.9)]"
                      />
                    )}
                    <span className="relative">{tab.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>

          {feedback && (
            <motion.div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`mt-6 rounded-xl border px-4 py-3 text-sm ${
                feedback.type === 'error'
                  ? 'border-red-500/30 bg-red-500/10 text-red-200'
                  : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {feedback.message}
            </motion.div>
          )}

          <div className="mt-8">
            {isLoading && (
              <div className="space-y-4">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-32 w-full rounded-2xl" />
                ))}
              </div>
            )}

            {!isLoading && error && (
              <ErrorState
                title="Could not load registrations"
                message={error}
                onRetry={loadRegistrations}
              />
            )}

            {!isLoading && !error && registrations.length === 0 && (
              <EmptyState
                title={
                  statusFilter
                    ? `No ${statusFilter.toLowerCase()} registrations`
                    : 'No registrations yet'
                }
                description="Discover upcoming events and reserve your seat in seconds."
                action={
                  <Link
                    to="/events"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
                  >
                    Browse events
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
            )}

            {!isLoading && !error && registrations.length > 0 && (
              <>
                <p className="mb-4 text-xs text-slate-400">
                  Showing {registrations.length} of {total}{' '}
                  {total === 1 ? 'registration' : 'registrations'}
                </p>

                <motion.div
                  variants={staggerContainer(0.06)}
                  initial="hidden"
                  animate="visible"
                  className="space-y-4"
                >
                  {registrations.map((reg) => {
                    const past = isPastEvent(reg.event);
                    const canCancel = reg.status === 'CONFIRMED' && !past;

                    return (
                      <motion.div key={reg.id} variants={staggerItem}>
                        <Card className="p-5 transition-colors duration-300 hover:border-white/[0.16] sm:p-6">
                          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <RegistrationStatusBadge status={reg.status} />
                                <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                                  {past ? 'Past event' : 'Upcoming'}
                                </span>
                              </div>

                              <h2 className="font-display text-lg font-bold text-white">
                                <Link
                                  to={`/events/${reg.event.id}`}
                                  className="transition-colors hover:text-violet-300"
                                >
                                  {reg.event.title}
                                </Link>
                              </h2>

                              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                                <span className="flex items-center gap-1.5">
                                  <Calendar className="h-3.5 w-3.5 text-violet-400" />
                                  {formatDateTime(reg.event.start_datetime)}
                                </span>
                                <span className="flex items-center gap-1.5">
                                  <MapPin className="h-3.5 w-3.5 text-blue-400" />
                                  {reg.event.venue} · {reg.event.city}
                                </span>
                              </div>

                              <p className="text-[11px] text-slate-500">
                                Registered on {formatDateTime(reg.registered_at)}
                                {reg.cancelled_at &&
                                  ` · Cancelled on ${formatDateTime(reg.cancelled_at)}`}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2.5">
                              <Link
                                to={`/events/${reg.event.id}`}
                                className="rounded-lg border border-white/12 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.06]"
                              >
                                View event
                              </Link>
                              {canCancel && (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() => setCancelTarget(reg)}
                                >
                                  Cancel Registration
                                </Button>
                              )}
                            </div>
                          </div>
                        </Card>
                      </motion.div>
                    );
                  })}
                </motion.div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Registrations pagination"
                    className="mt-8 flex items-center justify-between border-t border-white/[0.07] pt-5"
                  >
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <span className="text-xs text-slate-400">
                      Page {page} of {totalPages}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </nav>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel registration?"
        description={
          cancelTarget
            ? `Cancelling your registration for "${cancelTarget.event.title}" will immediately release your reserved seat.`
            : ''
        }
        confirmLabel="Yes, cancel registration"
        cancelLabel="Keep registration"
        variant="danger"
        isLoading={isCancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </AppShell>
  );
}
