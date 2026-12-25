import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT } from "../lib/motion.js";
import { adminApi, eventsApi } from '../lib/apiClient.js';
import AdminLayout from '../components/AdminLayout.jsx';
import RegistrationStatusBadge from '../components/RegistrationStatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

const PAGE_SIZE = 15;

export default function AdminRegistrationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const eventId = searchParams.get('event_id') || '';
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [eventOptions, setEventOptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    eventsApi
      .listManaged({ page: 1, page_size: 100, sort_by: 'newest', sort_order: 'desc' })
      .then((res) => {
        if (!cancelled) {
          setEventOptions(res?.items || []);
        }
      })
      .catch(() => {
        // Event filter options are optional; the registration list still loads.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadRegistrations = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await adminApi.listRegistrations({
        page,
        page_size: PAGE_SIZE,
        status: statusFilter || undefined,
        event_id: eventId || undefined,
      });
      setItems(res?.items || []);
      setTotal(res?.total ?? 0);
      setTotalPages(res?.total_pages ?? 0);
    } catch (err) {
      setError(err?.message || 'Unable to load registrations.');
    } finally {
      setIsLoading(false);
    }
  }, [eventId, page, statusFilter]);

  useEffect(() => {
    loadRegistrations();
  }, [loadRegistrations]);

  const setEventFilter = (nextEventId) => {
    const next = new URLSearchParams(searchParams);
    if (nextEventId) {
      next.set('event_id', nextEventId);
    } else {
      next.delete('event_id');
    }
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  return (
    <AdminLayout>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
      >
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">
            Registrations
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Platform-wide attendee registrations ({total} total).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter registrations by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <select
            aria-label="Filter registrations by event"
            value={eventId}
            onChange={(e) => setEventFilter(e.target.value)}
            className="max-w-[240px] rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="">All events</option>
            {eventOptions.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.title}
              </option>
            ))}
          </select>
          {eventId && (
            <Button variant="ghost" size="sm" onClick={() => setEventFilter('')}>
              <X className="h-3.5 w-3.5" />
              Clear filter
            </Button>
          )}
        </div>
      </motion.div>

      <Card className="mt-6 overflow-hidden p-5">
        {isLoading && (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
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

        {!isLoading && !error && items.length === 0 && (
          <EmptyState
            title="No registrations found"
            description="Attendee registrations will appear here once booked."
          />
        )}

        {!isLoading && !error && items.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-3 pr-4 font-medium">Attendee</th>
                    <th className="py-3 pr-4 font-medium">Event</th>
                    <th className="py-3 pr-4 font-medium">Status</th>
                    <th className="py-3 font-medium">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.map((reg) => (
                    <tr key={reg.id}>
                      <td className="py-3 pr-4 font-medium text-white">
                        {reg.attendee?.full_name || 'Attendee'}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="text-slate-300">{reg.event?.title}</p>
                        <p className="text-xs text-slate-500">
                          {reg.event?.city}
                          {reg.event?.status ? ` · ${reg.event.status}` : ''}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <RegistrationStatusBadge status={reg.status} />
                      </td>
                      <td className="py-3 text-xs text-slate-400">
                        {new Date(reg.registered_at).toLocaleDateString()}
                        {reg.cancelled_at && (
                          <span className="block text-[11px] text-slate-500">
                            Cancelled {new Date(reg.cancelled_at).toLocaleDateString()}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-4">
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
          </>
        )}
      </Card>
    </AdminLayout>
  );
}
