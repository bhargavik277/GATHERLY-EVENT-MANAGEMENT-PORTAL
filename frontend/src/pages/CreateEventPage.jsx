import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT } from "../lib/motion.js";
import { eventsApi } from '../lib/apiClient.js';
import AppShell from '../components/AppShell.jsx';
import EventForm from '../components/EventForm.jsx';

export default function CreateEventPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleCreate = async (payload) => {
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const created = await eventsApi.create(payload);
      navigate(`/organizer/events/${created.id}/edit`, {
        replace: true,
        state: {
          message:
            'Draft event created! Review details, optionally add images, and publish when ready.',
        },
      });
    } catch (err) {
      setSubmitError(err?.message || 'Unable to create event.');
    } finally {
      setIsSubmitting(false);
    }
  };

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

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          className="mt-6"
        >
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">
            Create event
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            New events are saved as drafts first so you can review and publish when ready.
          </p>
        </motion.div>

        <div className="mt-8">
          <EventForm
            submitLabel="Create draft event"
            isSubmitting={isSubmitting}
            submitError={submitError}
            onSubmit={handleCreate}
          />
        </div>
      </section>
    </AppShell>
  );
}
