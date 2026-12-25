import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT } from "../lib/motion.js";
import EventPhoto from '../components/EventPhoto.jsx';
import { resolveEventImage } from '../lib/eventImages.js';
import { eventsApi } from '../lib/apiClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import AppShell from '../components/AppShell.jsx';
import EventStatusBadge from '../components/EventStatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

const PAGE_SIZE = 10;

const CONFIRM_COPY = {
  publish: { title: 'Publish event?', confirmLabel: 'Publish now', variant: 'primary', verb: 'Publish' },
  cancel: { title: 'Cancel event?', confirmLabel: 'Yes, cancel event', variant: 'danger', verb: 'Cancel' },
  delete: { title: 'Delete event?', confirmLabel: 'Delete permanently', variant: 'danger', verb: 'Delete' },
};

function formatEventDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function OrganizerEventsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [actionTarget, setActionTarget] = useState(null);
  const [isActing, setIsActing] = useState(false);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const params = {
        page,
        page_size: PAGE_SIZE,
        sort_by: 'date',
        sort_order: sortOrder,
      };
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await eventsApi.listManaged(params);
      setEvents(res?.items || []);
      setTotal(res?.total ?? 0);
      setTotalPages(res?.total_pages ?? 0);
    } catch (err) {
      setError(err?.message || 'Unable to load events.');
    } finally {
      setIsLoading(false);
    }
  }, [page, sortOrder, search, statusFilter]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleConfirmAction = async () => {
    if (!actionTarget || isActing) return;
    setIsActing(true);
    setFeedback(null);
    const { event, action } = actionTarget;
    try {
      if (action === 'publish') {
        await eventsApi.publish(event.id);
        setFeedback({ type: 'success', message: 'Event published successfully.' });
      } else if (action === 'cancel') {
        await eventsApi.cancel(event.id);
        setFeedback({ type: 'success', message: 'Event cancelled successfully.' });
      } else if (action === 'delete') {
        await eventsApi.remove(event.id);
        setFeedback({ type: 'success', message: 'Event deleted successfully.' });
      }
      setActionTarget(null);
      await loadEvents();
    } catch (err) {
      setActionTarget(null);
      setFeedback({
        type: 'error',
        message: err?.message || `Unable to ${action} event.`,
      });
    } finally {
      setIsActing(false);
    }
  };

  const copy = actionTarget ? CONFIRM_COPY[actionTarget.action] : null;

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
              Event Management
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
              {isAdmin ? 'All platform events' : 'Your events'}
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              {isAdmin
                ? `Every event across all organizers and statuses (${total} total).`
                : `Every event you own across all statuses (${total} total).`}
            </p>
          </div>
          <Link
            to="/organizer/events/new"
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        </motion.div>

        <div className="mt-6 grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search organizer events"
              placeholder="Search events..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-white/[0.1] bg-[#0E1322] py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter events by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-500 focus:outline-none sm:col-span-3"
          >
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <select
            aria-label="Sort by date"
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-500 focus:outline-none sm:col-span-3"
          >
            <option value="asc">Soonest first</option>
            <option value="desc">Latest first</option>
          </select>
        </div>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-red-500/30 bg-red-500/10 text-red-200'
                : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <div className="mt-8">
          {isLoading && (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-28 rounded-2xl" />
              ))}
            </div>
          )}

          {!isLoading && error && (
            <ErrorState title="Could not load events" message={error} onRetry={loadEvents} />
          )}

          {!isLoading && !error && events.length === 0 && (
            <EmptyState
              title="No matching events"
              description="Adjust your search or status filter, or create a new draft event."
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
          )}

          {!isLoading && !error && events.length > 0 && (
            <>
              <p className="mb-3 text-xs text-slate-400">
                Showing {events.length} of {total} {total === 1 ? 'event' : 'events'}
              </p>

              <div className="space-y-3">
                {events.map((evt) => {
                  const capacity = Number(evt.total_capacity) || 0;
                  const confirmed = Number(evt.confirmed_registrations) || 0;
                  const remaining = Math.max(
                    Number(evt.remaining_capacity ?? capacity - confirmed),
                    0
                  );
                  const utilization =
                    capacity > 0 ? Math.round((confirmed / capacity) * 1000) / 10 : 0;
                  const isUpcoming = new Date(evt.start_datetime).getTime() > Date.now();

                  return (
                    <Card
                      key={evt.id}
                      className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                    >
                      <EventPhoto
                        src={resolveEventImage(evt).src}
                        fallbackSrc={resolveEventImage(evt).fallbackSrc}
                        alt={resolveEventImage(evt).alt}
                        loading="lazy"
                        className="h-16 w-24 shrink-0 rounded-lg border border-white/[0.08] object-cover"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <EventStatusBadge status={evt.status} />
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              isUpcoming
                                ? 'border-sky-500/25 bg-sky-500/10 text-sky-300'
                                : 'border-slate-500/30 bg-slate-500/15 text-slate-300'
                            }`}
                          >
                            {isUpcoming ? 'Upcoming' : 'Past'}
                          </span>
                          <span className="text-xs text-slate-400">
                            {formatEventDate(evt.start_datetime)}
                          </span>
                          <span className="text-xs text-slate-500">·</span>
                          <span className="text-xs text-slate-400">
                            {evt.venue}, {evt.city}
                          </span>
                        </div>
                        <h2 className="font-display text-base font-bold text-white">
                          {evt.title}
                        </h2>
                        <p className="text-xs text-slate-400">
                          {confirmed} confirmed · {capacity} capacity · {remaining} remaining ·{' '}
                          {utilization}% utilized
                        </p>
                        <div
                          className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/[0.06]"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                            style={{ width: `${Math.min(utilization, 100)}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Link
                          to={`/events/${evt.id}`}
                          className="rounded-lg border border-white/12 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.06]"
                        >
                          View
                        </Link>
                        <Link
                          to={`/organizer/events/${evt.id}/edit`}
                          className="rounded-lg bg-violet-600/20 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-600/35"
                        >
                          Edit
                        </Link>
                        {evt.status === 'DRAFT' && (
                          <Button
                            size="sm"
                            onClick={() => setActionTarget({ event: evt, action: 'publish' })}
                          >
                            Publish
                          </Button>
                        )}
                        {(evt.status === 'DRAFT' || evt.status === 'PUBLISHED') && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setActionTarget({ event: evt, action: 'cancel' })}
                          >
                            Cancel
                          </Button>
                        )}
                        {confirmed === 0 && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActionTarget({ event: evt, action: 'delete' })}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <nav className="mt-8 flex items-center justify-between border-t border-white/[0.07] pt-5">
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
      </section>

      <ConfirmDialog
        open={Boolean(actionTarget)}
        title={copy?.title || 'Confirm action'}
        description={
          actionTarget
            ? `${copy?.verb} "${actionTarget.event.title}"? Backend lifecycle rules still apply.`
            : ''
        }
        confirmLabel={copy?.confirmLabel || 'Confirm'}
        variant={copy?.variant || 'danger'}
        isLoading={isActing}
        onConfirm={handleConfirmAction}
        onCancel={() => setActionTarget(null)}
      />
    </AppShell>
  );
}
