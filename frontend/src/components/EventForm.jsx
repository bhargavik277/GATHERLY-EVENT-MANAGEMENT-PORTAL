import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { eventsApi } from '../lib/apiClient.js';
import Button from './ui/Button.jsx';
import Card from './ui/Card.jsx';
import FormField from './ui/FormField.jsx';
import Input from './ui/Input.jsx';

function toDateTimeLocal(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function EventForm({
  initialValues = null,
  submitLabel = 'Save event',
  isSubmitting = false,
  submitError = '',
  disabled = false,
  onSubmit,
}) {
  const [title, setTitle] = useState(initialValues?.title || '');
  const [slug, setSlug] = useState(initialValues?.slug || '');
  const [description, setDescription] = useState(initialValues?.description || '');
  const [venue, setVenue] = useState(initialValues?.venue || '');
  const [city, setCity] = useState(initialValues?.city || '');
  const [startDatetime, setStartDatetime] = useState(() =>
    toDateTimeLocal(initialValues?.start_datetime)
  );
  const [endDatetime, setEndDatetime] = useState(() =>
    toDateTimeLocal(initialValues?.end_datetime)
  );
  const [registrationDeadline, setRegistrationDeadline] = useState(() =>
    toDateTimeLocal(initialValues?.registration_deadline)
  );
  const [totalCapacity, setTotalCapacity] = useState(
    initialValues?.total_capacity ? String(initialValues.total_capacity) : '50'
  );
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(() =>
    Array.isArray(initialValues?.categories) ? initialValues.categories.map((c) => c.id) : []
  );

  const [categories, setCategories] = useState([]);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    eventsApi
      .listCategories({ signal: controller.signal })
      .then((data) => {
        if (Array.isArray(data)) {
          setCategories(data);
        }
      })
      .catch(() => {
        // Allow form submission with zero categories if category fetch fails.
      });
    return () => controller.abort();
  }, []);

  const toggleCategory = (catId) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const validate = () => {
    const next = {};
    if (title.trim().length < 3) next.title = 'Title must be at least 3 characters.';
    if (slug.trim() && slug.trim().length < 3) next.slug = 'Slug must be at least 3 characters.';
    if (description.trim().length < 10) {
      next.description = 'Description must be at least 10 characters.';
    }
    if (venue.trim().length < 2) next.venue = 'Venue must be at least 2 characters.';
    if (city.trim().length < 2) next.city = 'City must be at least 2 characters.';
    if (!startDatetime) next.start_datetime = 'Start date and time is required.';
    if (!endDatetime) next.end_datetime = 'End date and time is required.';
    if (!registrationDeadline) {
      next.registration_deadline = 'Registration deadline is required.';
    }

    if (startDatetime && endDatetime && new Date(endDatetime) <= new Date(startDatetime)) {
      next.end_datetime = 'End time must be after start time.';
    }
    if (
      startDatetime &&
      registrationDeadline &&
      new Date(registrationDeadline) > new Date(startDatetime)
    ) {
      next.registration_deadline = 'Registration deadline must not be after start time.';
    }

    const cap = Number(totalCapacity);
    if (!Number.isInteger(cap) || cap <= 0) {
      next.total_capacity = 'Capacity must be a positive whole number.';
    }

    return next;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (disabled || isSubmitting) return;
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    const payload = {
      title: title.trim(),
      description: description.trim(),
      venue: venue.trim(),
      city: city.trim(),
      start_datetime: new Date(startDatetime).toISOString(),
      end_datetime: new Date(endDatetime).toISOString(),
      registration_deadline: new Date(registrationDeadline).toISOString(),
      total_capacity: Number(totalCapacity),
      category_ids: selectedCategoryIds,
    };
    if (slug.trim()) {
      payload.slug = slug.trim();
    }

    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {submitError && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {submitError}
        </motion.div>
      )}

      <Card className="space-y-4 p-6">
        <h2 className="font-display text-base font-bold text-white">Event basics</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="event-title" label="Title" error={errors.title} required>
            <Input
              id="event-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={disabled}
              hasError={Boolean(errors.title)}
              placeholder="Gatherly Engineering Summit"
            />
          </FormField>

          <FormField
            id="event-slug"
            label="Custom slug"
            hint="Optional — auto-generated from title if left blank."
            error={errors.slug}
          >
            <Input
              id="event-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              disabled={disabled}
              hasError={Boolean(errors.slug)}
              placeholder="gatherly-engineering-summit"
            />
          </FormField>
        </div>

        <FormField
          id="event-description"
          label="Description"
          error={errors.description}
          required
        >
          <textarea
            id="event-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={disabled}
            placeholder="Share what attendees can expect from this event..."
            className={`w-full rounded-lg border bg-[#0B0F1C] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60 ${
              errors.description ? 'border-red-500/70' : 'border-white/[0.12]'
            }`}
          />
        </FormField>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="font-display text-base font-bold text-white">Location &amp; schedule</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="event-venue" label="Venue" error={errors.venue} required>
            <Input
              id="event-venue"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              disabled={disabled}
              hasError={Boolean(errors.venue)}
              placeholder="Convention Center · Hall B"
            />
          </FormField>

          <FormField id="event-city" label="City" error={errors.city} required>
            <Input
              id="event-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              disabled={disabled}
              hasError={Boolean(errors.city)}
              placeholder="Seattle"
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            id="event-start"
            label="Start date & time"
            error={errors.start_datetime}
            required
          >
            <Input
              id="event-start"
              type="datetime-local"
              value={startDatetime}
              onChange={(e) => setStartDatetime(e.target.value)}
              disabled={disabled}
              hasError={Boolean(errors.start_datetime)}
            />
          </FormField>

          <FormField
            id="event-end"
            label="End date & time"
            error={errors.end_datetime}
            required
          >
            <Input
              id="event-end"
              type="datetime-local"
              value={endDatetime}
              onChange={(e) => setEndDatetime(e.target.value)}
              disabled={disabled}
              hasError={Boolean(errors.end_datetime)}
            />
          </FormField>

          <FormField
            id="event-deadline"
            label="Registration deadline"
            error={errors.registration_deadline}
            required
          >
            <Input
              id="event-deadline"
              type="datetime-local"
              value={registrationDeadline}
              onChange={(e) => setRegistrationDeadline(e.target.value)}
              disabled={disabled}
              hasError={Boolean(errors.registration_deadline)}
            />
          </FormField>
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="font-display text-base font-bold text-white">Capacity &amp; categories</h2>

        <div className="max-w-xs">
          <FormField
            id="event-capacity"
            label="Total seat capacity"
            error={errors.total_capacity}
            required
          >
            <Input
              id="event-capacity"
              type="number"
              min="1"
              value={totalCapacity}
              onChange={(e) => setTotalCapacity(e.target.value)}
              disabled={disabled}
              hasError={Boolean(errors.total_capacity)}
            />
          </FormField>
        </div>

        {categories.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium text-slate-300">Categories</p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const selected = selectedCategoryIds.includes(cat.id);
                return (
                  <motion.button
                    key={cat.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => toggleCategory(cat.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                      selected
                        ? 'border-violet-500 bg-violet-600 text-white'
                        : 'border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-white/[0.2] hover:text-white'
                    }`}
                  >
                    {cat.name}
                  </motion.button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      <div className="flex justify-end">
        <Button type="submit" isLoading={isSubmitting} disabled={disabled}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
