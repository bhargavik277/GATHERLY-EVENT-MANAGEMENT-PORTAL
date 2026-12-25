import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import { eventsApi, registrationsApi } from '../lib/apiClient.js';
import EventPhoto from '../components/EventPhoto.jsx';
import { resolveEventImage } from '../lib/eventImages.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EASE_OUT, fadeUp, staggerContainer } from '../lib/motion.js';
import AppShell from '../components/AppShell.jsx';
import EventRoster from '../components/EventRoster.jsx';
import RegistrationStatusBadge from '../components/RegistrationStatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

function formatDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'TBA';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const AVAILABILITY_LABELS = {
  OPEN: {
    text: 'Seats available',
    tone: 'text-emerald-300 border-emerald-500/25 bg-emerald-500/10',
  },
  FULL: { text: 'Event full', tone: 'text-amber-300 border-amber-500/25 bg-amber-500/10' },
  STARTED: { text: 'Event started', tone: 'text-slate-300 border-white/15 bg-white/5' },
  DEADLINE_PASSED: {
    text: 'Registration closed',
    tone: 'text-slate-300 border-white/15 bg-white/5',
  },
};

export default function EventDetailPage() {
  const { eventId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [myRegistration, setMyRegistration] = useState(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [confirmRegisterOpen, setConfirmRegisterOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  const backHref = `/events${location.state?.fromSearch || ''}`;

  const refreshAvailability = useCallback(async () => {
    try {
      const avail = await eventsApi.getAvailability(eventId);
      setAvailability(avail);
    } catch {
      // Keep prior availability state if refresh fails transiently.
    }
  }, [eventId]);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const detail = await eventsApi.getById(eventId);
      setEvent(detail);
      setSelectedImageIdx(0);

      if (detail?.status === 'PUBLISHED') {
        try {
          const avail = await eventsApi.getAvailability(eventId);
          setAvailability(avail);
        } catch {
          setAvailability(null);
        }
      } else {
        setAvailability(null);
      }
    } catch (err) {
      setError({
        status: err?.status ?? 0,
        message: err?.message || 'Unable to load event details.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  // Check if the authenticated attendee already has a registration for this event.
  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'ATTENDEE' || !eventId) {
      setMyRegistration(null);
      return;
    }
    const controller = new AbortController();
    registrationsApi
      .getMyRegistrations({ page: 1, page_size: 50 }, { signal: controller.signal })
      .then((res) => {
        const match = (res?.items || []).find((item) => item.event_id === eventId);
        setMyRegistration(match || null);
      })
      .catch(() => {
        // Non-blocking: backend enforces duplicate rules on booking submit.
      });
    return () => controller.abort();
  }, [isAuthenticated, user?.role, eventId]);

  const images = Array.isArray(event?.images) ? event.images : [];
  const activeImage = images[selectedImageIdx] || null;

  const totalCapacity = Math.max(
    Number(availability?.total_capacity ?? event?.total_capacity) || 0,
    0
  );
  const confirmed = Math.max(
    Number(availability?.confirmed_registrations ?? event?.confirmed_registrations) || 0,
    0
  );
  const remaining = Math.max(
    Number(
      availability?.remaining_capacity ?? event?.remaining_capacity ?? totalCapacity - confirmed
    ) || 0,
    0
  );
  const fillPercent =
    totalCapacity > 0 ? Math.min(100, Math.round((confirmed / totalCapacity) * 100)) : 0;

  const availStatusKey =
    availability?.availability_status || (remaining === 0 ? 'FULL' : 'OPEN');
  const availMeta = AVAILABILITY_LABELS[availStatusKey] || AVAILABILITY_LABELS.OPEN;
  const isAvailable = availability ? Boolean(availability.is_available) : remaining > 0;
  const hasStarted = availStatusKey === 'STARTED';

  const isConfirmedAttendee = myRegistration?.status === 'CONFIRMED';
  const canViewRoster =
    isAuthenticated &&
    (user?.role === 'ADMIN' ||
      (user?.role === 'ORGANIZER' && event && event.organizer?.id === user.id));

  const handleGuestRegister = () => {
    navigate('/login', { state: { from: location } });
  };

  const handleConfirmRegister = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setActionFeedback(null);
    try {
      const reg = await registrationsApi.registerForEvent(eventId);
      setMyRegistration(reg);
      setConfirmRegisterOpen(false);
      setActionFeedback({
        type: 'success',
        message: 'You are registered for this event! Your seat is confirmed.',
      });
      await refreshAvailability();
    } catch (err) {
      setConfirmRegisterOpen(false);
      if (err?.status === 401) {
        navigate('/login', { state: { from: location } });
        return;
      }
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Unable to complete your registration.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!myRegistration || isSubmitting) return;
    setIsSubmitting(true);
    setActionFeedback(null);
    try {
      const updated = await registrationsApi.cancelRegistration(myRegistration.id);
      setMyRegistration(updated);
      setConfirmCancelOpen(false);
      setActionFeedback({
        type: 'success',
        message: 'Your registration has been cancelled and your seat has been released.',
      });
      await refreshAvailability();
    } catch (err) {
      setConfirmCancelOpen(false);
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Unable to cancel this registration.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 subtle-grid-fade opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-1/4 -z-10 h-[320px] w-[520px] rounded-full bg-violet-700/[0.1] blur-[110px]"
        />

        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <Link
            to={backHref}
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
            Back to events
          </Link>

          {isLoading && (
            <div className="mt-8 grid gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
                <Skeleton className="h-9 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
              <div className="lg:col-span-4">
                <Skeleton className="h-64 w-full rounded-2xl" />
              </div>
            </div>
          )}

          {!isLoading && error && (
            <div className="mt-8">
              <ErrorState
                title={error.status === 404 ? 'Event not found' : 'Could not load event'}
                message={
                  error.status === 404
                    ? 'This event does not exist or is not currently available.'
                    : error.message
                }
                onRetry={error.status === 404 ? null : loadDetail}
              />
            </div>
          )}

          {!isLoading && !error && event && (
            <>
              <motion.div
                variants={staggerContainer(0.08)}
                initial="hidden"
                animate="visible"
                className="mt-8 grid gap-8 lg:grid-cols-12"
              >
                <motion.div variants={fadeUp} className="lg:col-span-8">
                  <div className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-violet-600/20 via-indigo-950/50 to-blue-900/25 shadow-2xl shadow-black/30">
                    <EventPhoto
                      key={activeImage?.id || selectedImageIdx}
                      src={activeImage?.image_url || resolveEventImage(event).src}
                      fallbackSrc={resolveEventImage(event).fallbackSrc}
                      alt={activeImage?.alt_text || resolveEventImage(event).alt}
                      loading="eager"
                      className="aspect-[16/9] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    />
                  </div>

                  {images.length > 1 && (
                    <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                      {images.map((img, idx) => (
                        <motion.button
                          key={img.id || idx}
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setSelectedImageIdx(idx)}
                          aria-label={`View image ${idx + 1}`}
                          className={`shrink-0 overflow-hidden rounded-lg border transition-[border-color,opacity,box-shadow] duration-200 ${
                            idx === selectedImageIdx
                              ? 'border-violet-500 ring-2 ring-violet-500/30'
                              : 'border-white/10 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <EventPhoto
                            src={img.image_url}
                            fallbackSrc={resolveEventImage(event).fallbackSrc}
                            alt={img.alt_text || `Thumbnail ${idx + 1}`}
                            loading="lazy"
                            className="h-14 w-24 object-cover"
                          />
                        </motion.button>
                      ))}
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap items-center gap-2">
                    {event.categories?.map((cat) => (
                      <span
                        key={cat.id || cat.name}
                        className="rounded-md border border-violet-500/25 bg-violet-500/10 px-2.5 py-0.5 text-xs font-medium capitalize text-violet-300"
                      >
                        {cat.name}
                      </span>
                    ))}
                    {event.status && event.status !== 'PUBLISHED' && (
                      <span className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                        {event.status}
                      </span>
                    )}
                  </div>

                  <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                    {event.title}
                  </h1>

                  <div className="mt-6 whitespace-pre-line text-sm leading-relaxed text-slate-300 sm:text-base">
                    {event.description}
                  </div>
                </motion.div>

                <motion.aside variants={fadeUp} className="space-y-5 lg:col-span-4">
                  <Card className="glass-panel-strong relative overflow-hidden p-6">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-8 -top-px h-px bg-gradient-to-r from-transparent via-violet-400/60 to-transparent"
                    />
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-bold text-white">Event details</h2>
                      {event.status === 'PUBLISHED' && (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.94 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${availMeta.tone}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              availStatusKey === 'OPEN'
                                ? 'bg-emerald-300 motion-safe:animate-pulse'
                                : availStatusKey === 'FULL'
                                  ? 'bg-amber-300'
                                  : 'bg-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          {availMeta.text}
                        </motion.span>
                      )}
                    </div>

                    <dl className="mt-5 space-y-4 text-sm">
                      <div className="flex items-start gap-3">
                        <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                        <div>
                          <dt className="text-xs text-slate-400">Starts</dt>
                          <dd className="font-medium text-white">
                            {formatDateTime(event.start_datetime)}
                          </dd>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                        <div>
                          <dt className="text-xs text-slate-400">Ends</dt>
                          <dd className="font-medium text-white">
                            {formatDateTime(event.end_datetime)}
                          </dd>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                        <div>
                          <dt className="text-xs text-slate-400">Location</dt>
                          <dd className="font-medium text-white">{event.venue}</dd>
                          <dd className="text-xs text-slate-400">{event.city}</dd>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <User className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                        <div>
                          <dt className="text-xs text-slate-400">Organized by</dt>
                          <dd className="font-medium text-white">
                            {event.organizer?.full_name || 'Gatherly Organizer'}
                          </dd>
                        </div>
                      </div>
                    </dl>

                    <div className="mt-6 border-t border-white/[0.07] pt-5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-slate-300">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          {confirmed} / {totalCapacity} registered
                        </span>
                        <span className="font-semibold text-white">{remaining} remaining</span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${fillPercent}%` }}
                          transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 }}
                          className={`h-full rounded-full ${
                            remaining === 0
                              ? 'bg-amber-500/80'
                              : 'bg-gradient-to-r from-violet-500 to-blue-500'
                          }`}
                        />
                      </div>
                      <p className="mt-2.5 text-xs text-slate-400">
                        Registration deadline: {formatDateTime(event.registration_deadline)}
                      </p>
                    </div>

                    {actionFeedback && (
                      <motion.div
                        role={actionFeedback.type === 'error' ? 'alert' : 'status'}
                        initial={{ opacity: 0, y: -6, scale: 0.99 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.25, ease: EASE_OUT }}
                        className={`mt-5 rounded-lg border px-3 py-2.5 text-xs ${
                          actionFeedback.type === 'error'
                            ? 'border-red-500/30 bg-red-500/10 text-red-200'
                            : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
                        }`}
                      >
                        <p>{actionFeedback.message}</p>
                        {actionFeedback.type === 'success' && (
                          <Link
                            to="/my-registrations"
                            className="mt-1.5 inline-block font-semibold underline hover:text-white"
                          >
                            View My Registrations
                          </Link>
                        )}
                      </motion.div>
                    )}

                    {event.status === 'PUBLISHED' && (
                      <div className="mt-6 space-y-2.5">
                        {!isAuthenticated && (
                          <Button
                            className="w-full"
                            disabled={!isAvailable}
                            onClick={handleGuestRegister}
                          >
                            <Ticket className="h-4 w-4" />
                            {isAvailable ? 'Sign in to register' : availMeta.text}
                          </Button>
                        )}

                        {isAuthenticated && user?.role === 'ATTENDEE' && isConfirmedAttendee && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.35, ease: EASE_OUT }}
                            className="space-y-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                                <CheckCircle2 className="h-4 w-4" />
                                You&apos;re registered
                              </span>
                              <RegistrationStatusBadge status="CONFIRMED" />
                            </div>
                            <div className="flex flex-col gap-2">
                              <Link
                                to="/my-registrations"
                                className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-white/[0.08]"
                              >
                                View My Registrations
                              </Link>
                              {!hasStarted && (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  className="w-full"
                                  onClick={() => setConfirmCancelOpen(true)}
                                >
                                  Cancel Registration
                                </Button>
                              )}
                            </div>
                          </motion.div>
                        )}

                        {isAuthenticated && user?.role === 'ATTENDEE' && !isConfirmedAttendee && (
                          <Button
                            className="w-full"
                            disabled={!isAvailable || isSubmitting}
                            isLoading={isSubmitting}
                            onClick={() => setConfirmRegisterOpen(true)}
                          >
                            <Ticket className="h-4 w-4" />
                            {isAvailable
                              ? myRegistration?.status === 'CANCELLED'
                                ? 'Register Again'
                                : 'Register Now'
                              : availMeta.text}
                          </Button>
                        )}
                      </div>
                    )}
                  </Card>
                </motion.aside>
              </motion.div>

              {canViewRoster && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.15, ease: EASE_OUT }}
                  className="mt-10"
                >
                  <EventRoster eventId={event.id} />
                </motion.div>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmRegisterOpen}
        title="Confirm registration"
        description={
          event
            ? `Reserve 1 seat for "${event.title}" on ${formatDateTime(event.start_datetime)}?`
            : ''
        }
        confirmLabel="Confirm Registration"
        cancelLabel="Not now"
        variant="primary"
        isLoading={isSubmitting}
        onConfirm={handleConfirmRegister}
        onCancel={() => setConfirmRegisterOpen(false)}
      />

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Cancel registration?"
        description={
          event
            ? `Cancelling your registration for "${event.title}" will immediately release your reserved seat.`
            : ''
        }
        confirmLabel="Yes, cancel registration"
        cancelLabel="Keep registration"
        variant="danger"
        isLoading={isSubmitting}
        onConfirm={handleConfirmCancel}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </AppShell>
  );
}
