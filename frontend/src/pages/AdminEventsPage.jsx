import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Search, Users } from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT } from "../lib/motion.js";
import EventPhoto from '../components/EventPhoto.jsx';
import { resolveEventImage } from '../lib/eventImages.js';
import { eventsApi } from '../lib/apiClient.js';
import AdminLayout from '../components/AdminLayout.jsx';
import EventRoster from '../components/EventRoster.jsx';
import EventStatusBadge from '../components/EventStatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

const PAGE_SIZE = 12;

const CONFIRM_COPY = {
  publish: {
    title: 'Publish event?',
    confirmLabel: 'Publish',
    variant: 'primary',
    verb: 'Publish',
  },
  cancel: {
    title: 'Cancel event?',
    confirmLabel: 'Cancel event',
    variant: 'danger',
    verb: 'Cancel',
  },
  delete: {
    title: 'Delete event?',
    confirmLabel: 'Delete event',
    variant: 'danger',
    verb: 'Delete',
  },
};

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [actionTarget, setActionTarget] = useState(null);
  const [isActing, setIsActing] = useState(false);
  const [rosterEventId, setRosterEventId] = useState(null);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await eventsApi.listManaged({
        page,
        page_size: PAGE_SIZE,
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        sort_by: 'date',
        sort_order: sortOrder,
      });
      setEvents(res?.items || []);
      setTotal(res?.total ?? 0);
      setTotalPages(res?.total_pages ?? 0);
    } catch (err) {
      setError(err?.message || 'Unable to load events.');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, search, sortOrder]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleConfirmAction = async () => {
    if (!actionTarget || isActing) return;
    setIsActing(true);
    setFeedback(null);
    try {
      if (actionTarget.action === 'publish') {
        await eventsApi.publish(actionTarget.event.id);
        setFeedback({ type: 'success', message: 'Event published.' });
      } else if (actionTarget.action === 'delete') {
        await eventsApi.remove(actionTarget.event.id);
        setFeedback({ type: 'success', message: 'Event deleted.' });
        if (rosterEventId === actionTarget.event.id) {
          setRosterEventId(null);
        }
      } else {
        await eventsApi.cancel(actionTarget.event.id);
        setFeedback({ type: 'success', message: 'Event cancelled.' });
      }
      setActionTarget(null);
      await loadEvents();
    } catch (err) {
      setActionTarget(null);
      setFeedback({ type: 'error', message: err?.message || 'Action failed.' });
    } finally {
      setIsActing(false);
    }
  };

  const copy = actionTarget ? CONFIRM_COPY[actionTarget.action] : null;

  return (
    <AdminLayout>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
      >
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">All Events</h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage draft, published, cancelled, and completed events ({total} total).
          </p>
        </div>
        <Link
          to="/organizer/events/new"
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </Link>
      </motion.div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search all events"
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
          className="rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="COMPLETED">Completed</option>
        </select>
        <select
          aria-label="Sort events by date"
          value={sortOrder}
          onChange={(e) => {
            setSortOrder(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
        >
          <option value="desc">Latest first</option>
          <option value="asc">Soonest first</option>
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

      <div className="mt-6 space-y-3">
        {isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}

        {!isLoading && error && (
          <ErrorState title="Could not load events" message={error} onRetry={loadEvents} />
        )}

        {!isLoading && !error && events.length === 0 && (
          <EmptyState
            title="No matching events"
            description="Adjust your search or status filter."
          />
        )}

        {!isLoading &&
          !error &&
          events.map((evt) => (
            <div key={evt.id} className="space-y-2">
              <Card className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"                    >
                      <EventPhoto
                        src={resolveEventImage(evt).src}
                        fallbackSrc={resolveEventImage(evt).fallbackSrc}
                        alt={resolveEventImage(evt).alt}
                        loading="lazy"
                        className="h-16 w-24 shrink-0 rounded-lg border border-white/[0.08] object-cover"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                    <EventStatusBadge status={evt.status} />
                    <span className="text-xs text-slate-400">
                      {evt.organizer?.full_name} · {evt.venue}, {evt.city}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-display text-base font-bold text-white">
                    {evt.title}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {new Date(evt.start_datetime).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}{' '}
                    · {evt.confirmed_registrations ?? 0} / {evt.total_capacity} registered
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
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
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setRosterEventId(rosterEventId === evt.id ? null : evt.id)}
                  >
                    <Users className="h-3.5 w-3.5" />
                    {rosterEventId === evt.id ? 'Hide roster' : 'Roster'}
                  </Button>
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
                  {(evt.confirmed_registrations ?? 0) === 0 && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setActionTarget({ event: evt, action: 'delete' })}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </Card>

              {rosterEventId === evt.id && (
                <div className="space-y-2">
                  <EventRoster eventId={evt.id} />
                  <div className="text-right">
                    <Link
                      to={`/admin/registrations?event_id=${evt.id}`}
                      className="text-xs font-semibold text-violet-300 hover:text-violet-200"
                    >
                      View all registrations for this event →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ))}

        {!isLoading && !error && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-white/[0.07] pt-5">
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
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(actionTarget)}
        title={copy?.title || 'Confirm action'}
        description={
          actionTarget
            ? `${copy?.verb} "${actionTarget.event.title}"? This action uses the backend event lifecycle rules.`
            : ''
        }
        confirmLabel={copy?.confirmLabel || 'Confirm'}
        variant={copy?.variant || 'danger'}
        isLoading={isActing}
        onConfirm={handleConfirmAction}
        onCancel={() => setActionTarget(null)}
      />
    </AdminLayout>
  );
}
