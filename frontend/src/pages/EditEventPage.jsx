import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Globe, Trash2, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT } from "../lib/motion.js";
import { eventsApi } from '../lib/apiClient.js';
import AppShell from '../components/AppShell.jsx';
import EventForm from '../components/EventForm.jsx';
import EventImageManager from '../components/EventImageManager.jsx';
import EventRoster from '../components/EventRoster.jsx';
import EventStatusBadge from '../components/EventStatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

export default function EditEventPage() {
  const { eventId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [feedback, setFeedback] = useState(() =>
    location.state?.message ? { type: 'success', message: location.state.message } : null
  );

  const [confirmAction, setConfirmAction] = useState(null); // 'publish' | 'cancel' | 'delete'

  const loadEvent = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const detail = await eventsApi.getById(eventId);
      setEvent(detail);
    } catch (err) {
      setLoadError({
        status: err?.status ?? 0,
        message: err?.message || 'Unable to load event.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  const handleUpdate = async (payload) => {
    setIsSaving(true);
    setSubmitError('');
    setFeedback(null);
    try {
      const updated = await eventsApi.update(eventId, payload);
      setEvent(updated);
      setFeedback({ type: 'success', message: 'Event updated successfully.' });
    } catch (err) {
      setSubmitError(err?.message || 'Unable to update event.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLifecycleConfirm = async () => {
    if (!confirmAction || isSaving) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      if (confirmAction === 'publish') {
        const updated = await eventsApi.publish(eventId);
        setEvent(updated);
        setFeedback({ type: 'success', message: 'Event is now published and live!' });
      } else if (confirmAction === 'cancel') {
        const updated = await eventsApi.cancel(eventId);
        setEvent(updated);
        setFeedback({ type: 'success', message: 'Event has been cancelled.' });
      } else if (confirmAction === 'delete') {
        await eventsApi.remove(eventId);
        navigate('/organizer/events', { replace: true });
        return;
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || `Unable to ${confirmAction} event.`,
      });
    } finally {
      setIsSaving(false);
      setConfirmAction(null);
    }
  };

  const canPublish = event?.status === 'DRAFT';
  const canCancel = event?.status === 'DRAFT' || event?.status === 'PUBLISHED';
  const canDelete = (event?.confirmed_registrations ?? 0) === 0;
  const isLocked = event?.status === 'COMPLETED';

  return (
    <AppShell>
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          to="/organizer/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to events
        </Link>

        {isLoading && (
          <div className="mt-8 space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        )}

        {!isLoading && loadError && (
          <div className="mt-8">
            <ErrorState
              title={loadError.status === 404 ? 'Event not found' : 'Could not load event'}
              message={loadError.message}
              onRetry={loadError.status === 404 ? null : loadEvent}
            />
          </div>
        )}

        {!isLoading && !loadError && event && (
          <div className="mt-6 space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_OUT }}
              className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <EventStatusBadge status={event.status} />
                  <Link
                    to={`/events/${event.id}`}
                    className="text-xs font-medium text-violet-400 hover:text-violet-300"
                  >
                    View public page →
                  </Link>
                </div>
                <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                  Edit event
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canPublish && (
                  <Button
                    size="sm"
                    onClick={() => setConfirmAction('publish')}
                    disabled={isSaving}
                  >
                    <Globe className="h-4 w-4" />
                    Publish
                  </Button>
                )}
                {canCancel && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmAction('cancel')}
                    disabled={isSaving}
                  >
                    <XCircle className="h-4 w-4" />
                    Cancel Event
                  </Button>
                )}
                {canDelete && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmAction('delete')}
                    disabled={isSaving}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </Button>
                )}
              </div>
            </motion.div>

            {feedback && (
              <div
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`rounded-xl border px-4 py-3 text-sm ${
                  feedback.type === 'error'
                    ? 'border-red-500/30 bg-red-500/10 text-red-200'
                    : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                {feedback.message}
              </div>
            )}

            <EventForm
              initialValues={event}
              submitLabel="Save changes"
              isSubmitting={isSaving}
              submitError={submitError}
              disabled={isLocked}
              onSubmit={handleUpdate}
            />

            <EventImageManager
              eventId={event.id}
              images={event.images || []}
              onChange={(nextImages) => setEvent((prev) => ({ ...prev, images: nextImages }))}
            />

            <EventRoster eventId={event.id} />
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmAction === 'publish'}
        title="Publish event?"
        description="Publishing makes this event visible to the public and open for attendee registration."
        confirmLabel="Publish now"
        variant="primary"
        isLoading={isSaving}
        onConfirm={handleLifecycleConfirm}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={confirmAction === 'cancel'}
        title="Cancel event?"
        description="Cancelling affects attendees and prevents further registrations. Cancelled events cannot be republished."
        confirmLabel="Yes, cancel event"
        variant="danger"
        isLoading={isSaving}
        onConfirm={handleLifecycleConfirm}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={confirmAction === 'delete'}
        title="Delete event?"
        description="Only events with zero registration history can be deleted. This action cannot be undone."
        confirmLabel="Delete permanently"
        variant="danger"
        isLoading={isSaving}
        onConfirm={handleLifecycleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </AppShell>
  );
}
