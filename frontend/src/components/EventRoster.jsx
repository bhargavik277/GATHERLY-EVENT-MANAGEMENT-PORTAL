import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT } from "../lib/motion.js";
import { registrationsApi } from '../lib/apiClient.js';
import Button from './ui/Button.jsx';
import Card from './ui/Card.jsx';
import EmptyState from './ui/EmptyState.jsx';
import ErrorState from './ui/ErrorState.jsx';
import RegistrationStatusBadge from './RegistrationStatusBadge.jsx';
import Skeleton from './ui/Skeleton.jsx';

const PAGE_SIZE = 10;

export default function EventRoster({ eventId }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadRoster = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await registrationsApi.getEventRegistrations(eventId, {
        page,
        page_size: PAGE_SIZE,
        status: statusFilter || undefined,
      });
      setItems(res?.items || []);
      setTotal(res?.total ?? 0);
      setTotalPages(res?.total_pages ?? 0);
    } catch (err) {
      setError({
        status: err?.status ?? 0,
        message: err?.message || 'Unable to load attendee roster.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [eventId, page, statusFilter]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  return (
    <Card className="p-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
      >
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Users className="h-5 w-5 text-violet-400" />
            Attendee roster
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {total} {total === 1 ? 'registration' : 'registrations'} recorded
          </p>
        </div>

        <select
          aria-label="Filter roster by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-white/[0.1] bg-[#0B0F1C] px-3 py-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </motion.div>

      <div className="mt-5">
        {isLoading && (
          <div className="space-y-2.5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        )}

        {!isLoading && error && (
          <ErrorState
            title={error.status === 403 ? 'Access restricted' : 'Could not load roster'}
            message={
              error.status === 403
                ? 'Only the event organizer or an administrator can view this attendee roster.'
                : error.message
            }
            onRetry={error.status === 403 || error.status === 404 ? null : loadRoster}
          />
        )}

        {!isLoading && !error && items.length === 0 && (
          <EmptyState
            title="No registrations yet"
            description="Attendees who register for this event will appear here."
          />
        )}

        {!isLoading && !error && items.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-3 pr-4 font-medium">Attendee</th>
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
                        <RegistrationStatusBadge status={reg.status} />
                      </td>
                      <td className="py-3 text-xs text-slate-400">
                        {new Date(reg.registered_at).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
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
      </div>
    </Card>
  );
}
