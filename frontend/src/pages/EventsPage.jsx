import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { eventsApi } from '../lib/apiClient.js';
import { EASE_OUT } from '../lib/motion.js';
import AppShell from '../components/AppShell.jsx';
import EventCard from '../components/EventCard.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

const PAGE_SIZE = 9;
const DEBOUNCE_MS = 350;

const SORT_OPTIONS = [
  { value: 'date:asc', label: 'Soonest first', sort_by: 'date', sort_order: 'asc' },
  { value: 'date:desc', label: 'Latest date first', sort_by: 'date', sort_order: 'desc' },
  { value: 'newest:desc', label: 'Newest listed', sort_by: 'newest', sort_order: 'desc' },
  { value: 'popularity:desc', label: 'Most popular', sort_by: 'popularity', sort_order: 'desc' },
];

const fieldClass =
  'input-shell rounded-xl border border-white/[0.1] bg-[#0E1322] text-sm text-slate-200 hover:border-white/[0.2] focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-500/15';

export default function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Read initial filters from URL so state survives detail navigation.
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [locationInput, setLocationInput] = useState(() => searchParams.get('location') || '');
  const [debouncedLocation, setDebouncedLocation] = useState(
    () => searchParams.get('location') || ''
  );
  const [category, setCategory] = useState(() => searchParams.get('category') || '');
  const [startDate, setStartDate] = useState(() => searchParams.get('start_date') || '');
  const [endDate, setEndDate] = useState(() => searchParams.get('end_date') || '');
  const [availability, setAvailability] = useState(() => searchParams.get('availability') || '');
  const [sortValue, setSortValue] = useState(() => searchParams.get('sort') || 'date:asc');
  const [page, setPage] = useState(() => {
    const parsed = Number(searchParams.get('page'));
    return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
  });

  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const requestControllerRef = useRef(null);

  const dateRangeInvalid = Boolean(startDate && endDate && startDate > endDate);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Debounce location input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedLocation(locationInput.trim());
      setPage(1);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [locationInput]);

  // Sync active filters to URL query string
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearch) next.set('search', debouncedSearch);
    if (debouncedLocation) next.set('location', debouncedLocation);
    if (category) next.set('category', category);
    if (startDate) next.set('start_date', startDate);
    if (endDate) next.set('end_date', endDate);
    if (availability) next.set('availability', availability);
    if (sortValue && sortValue !== 'date:asc') next.set('sort', sortValue);
    if (page > 1) next.set('page', String(page));
    setSearchParams(next, { replace: true });
  }, [
    debouncedSearch,
    debouncedLocation,
    category,
    startDate,
    endDate,
    availability,
    sortValue,
    page,
    setSearchParams,
  ]);

  // Fetch categories once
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
        // Categories are optional filter chrome; event list handles main error state.
      });
    return () => controller.abort();
  }, []);

  const fetchEvents = useCallback(async () => {
    if (dateRangeInvalid) {
      setIsLoading(false);
      return;
    }

    if (requestControllerRef.current) {
      requestControllerRef.current.abort();
    }
    const controller = new AbortController();
    requestControllerRef.current = controller;

    const selectedSort = SORT_OPTIONS.find((opt) => opt.value === sortValue) || SORT_OPTIONS[0];

    setIsLoading(true);
    setError('');
    try {
      const params = {
        page,
        page_size: PAGE_SIZE,
        sort_by: selectedSort.sort_by,
        sort_order: selectedSort.sort_order,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (debouncedLocation) params.location = debouncedLocation;
      if (category) params.category = category;
      if (startDate) params.start_date = `${startDate}T00:00:00Z`;
      if (endDate) params.end_date = `${endDate}T23:59:59Z`;
      if (availability) params.availability = availability;

      const result = await eventsApi.list(params, { signal: controller.signal });
      if (!controller.signal.aborted) {
        setEvents(result?.items || []);
        setTotal(result?.total ?? 0);
        setTotalPages(result?.total_pages ?? 0);
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      if (!controller.signal.aborted) {
        setError(err?.message || 'Unable to load events right now.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [
    page,
    debouncedSearch,
    debouncedLocation,
    category,
    startDate,
    endDate,
    availability,
    sortValue,
    dateRangeInvalid,
  ]);

  useEffect(() => {
    fetchEvents();
    return () => {
      if (requestControllerRef.current) {
        requestControllerRef.current.abort();
      }
    };
  }, [fetchEvents]);

  const hasActiveFilters = Boolean(
    searchInput ||
      locationInput ||
      category ||
      startDate ||
      endDate ||
      availability ||
      sortValue !== 'date:asc'
  );

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setLocationInput('');
    setDebouncedLocation('');
    setCategory('');
    setStartDate('');
    setEndDate('');
    setAvailability('');
    setSortValue('date:asc');
    setPage(1);
  };

  const backSearchString = searchParams.toString() ? `?${searchParams.toString()}` : '';

  return (
    <AppShell>
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 subtle-grid-fade opacity-45"
        />
        <div
          aria-hidden="true"
          className="aurora-orb pointer-events-none absolute -top-36 left-1/3 -z-10 h-[320px] w-[560px] rounded-full bg-violet-700/[0.12] blur-[110px]"
        />

        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
                Event Discovery
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Explore published events
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400">
                Search, filter by category, location, date, or live availability, and find your
                next gathering.
              </p>
            </div>

            {!isLoading && !error && !dateRangeInvalid && (
              <p className="text-xs font-medium text-slate-400" aria-live="polite">
                Showing <span className="font-semibold text-white">{events.length}</span> of{' '}
                <span className="font-semibold text-white">{total}</span>{' '}
                {total === 1 ? 'event' : 'events'}
              </p>
            )}
          </motion.div>

          {/* Search & primary controls */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT }}
            className="mt-8 space-y-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="group relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-violet-300"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search events"
                  placeholder="Search by title, description, venue, or city..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className={`w-full rounded-xl border border-white/[0.1] bg-[#0E1322] py-2.5 pl-10 pr-10 text-sm text-slate-100 placeholder:text-slate-500 transition-[border-color,box-shadow,background-color] hover:border-white/[0.2] focus:border-violet-500 focus:bg-[#0C1122] focus:outline-none focus:ring-4 focus:ring-violet-500/15 ${
                    searchInput ? 'border-violet-500/40' : ''
                  }`}
                />
                {searchInput && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.16 }}
                    onClick={() => setSearchInput('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </motion.button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <select
                  aria-label="Sort events"
                  value={sortValue}
                  onChange={(e) => {
                    setSortValue(e.target.value);
                    setPage(1);
                  }}
                  className={`${fieldClass} px-3.5 py-2.5`}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setShowFilters((prev) => !prev)}
                  aria-expanded={showFilters}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-white/[0.2] sm:hidden"
                >
                  <SlidersHorizontal
                    className={`h-4 w-4 transition-transform duration-200 ${
                      showFilters ? 'rotate-90 text-violet-300' : ''
                    }`}
                  />
                  Filters
                </button>
              </div>
            </div>

            {/* Filter bar */}
            <div
              className={`${
                showFilters ? 'grid' : 'hidden'
              } gap-3 rounded-2xl border border-white/[0.08] bg-[#0B0F1C]/80 p-4 transition-colors sm:grid sm:grid-cols-2 lg:grid-cols-5`}
            >
              <div>
                <label htmlFor="filter-category" className="block text-[11px] font-medium text-slate-400">
                  Category
                </label>
                <select
                  id="filter-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  className={`${fieldClass} mt-1 w-full rounded-lg px-3 py-2 text-xs capitalize`}
                >
                  <option value="">All categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name} className="capitalize">
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-location" className="block text-[11px] font-medium text-slate-400">
                  Location
                </label>
                <input
                  id="filter-location"
                  type="text"
                  placeholder="City or venue"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  className={`${fieldClass} mt-1 w-full rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500`}
                />
              </div>

              <div>
                <label htmlFor="filter-start-date" className="block text-[11px] font-medium text-slate-400">
                  Start date
                </label>
                <input
                  id="filter-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  className={`${fieldClass} mt-1 w-full rounded-lg px-3 py-2 text-xs text-slate-100`}
                />
              </div>

              <div>
                <label htmlFor="filter-end-date" className="block text-[11px] font-medium text-slate-400">
                  End date
                </label>
                <input
                  id="filter-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  className={`${fieldClass} mt-1 w-full rounded-lg px-3 py-2 text-xs text-slate-100`}
                />
              </div>

              <div>
                <label
                  htmlFor="filter-availability"
                  className="block text-[11px] font-medium text-slate-400"
                >
                  Availability
                </label>
                <select
                  id="filter-availability"
                  value={availability}
                  onChange={(e) => {
                    setAvailability(e.target.value);
                    setPage(1);
                  }}
                  className={`${fieldClass} mt-1 w-full rounded-lg px-3 py-2 text-xs text-slate-100`}
                >
                  <option value="">All events</option>
                  <option value="available">Available seats</option>
                  <option value="full">Full events</option>
                </select>
              </div>
            </div>

            {dateRangeInvalid && (
              <motion.p
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-xs font-medium text-red-400"
              >
                Start date cannot be after end date. Please adjust your date range.
              </motion.p>
            )}

            {hasActiveFilters && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-end"
              >
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 transition-colors hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear all filters
                </button>
              </motion.div>
            )}
          </motion.div>

          {/* Results */}
          <div className="mt-8">
            {isLoading && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading events">
                {[0, 1, 2, 3, 4, 5].map((key) => (
                  <div
                    key={key}
                    className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E1322]"
                  >
                    <Skeleton className="aspect-[16/9] w-full rounded-none" />
                    <div className="p-5">
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="mt-3 h-5 w-4/5" />
                      <Skeleton className="mt-2 h-3.5 w-full" />
                      <Skeleton className="mt-5 h-2 w-full" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!isLoading && !dateRangeInvalid && error && (
              <ErrorState title="Could not load events" message={error} onRetry={fetchEvents} />
            )}

            {!isLoading && !dateRangeInvalid && !error && events.length === 0 && (
              <EmptyState
                title={hasActiveFilters ? 'No matching events found' : 'No published events yet'}
                description={
                  hasActiveFilters
                    ? 'Try broadening your search keywords or clearing some filters.'
                    : 'Once organizers publish events to Gatherly, they will appear here automatically.'
                }
                action={
                  hasActiveFilters ? (
                    <Button variant="secondary" size="sm" onClick={handleResetFilters}>
                      Clear all filters
                    </Button>
                  ) : null
                }
              />
            )}

            {!isLoading && !dateRangeInvalid && !error && events.length > 0 && (
              <>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {events.map((event, index) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      backSearch={backSearchString}
                      index={index}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Pagination"
                    className="mt-10 flex items-center justify-between border-t border-white/[0.07] pt-6"
                  >
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <span className="text-xs text-slate-400">
                      Page <span className="font-semibold text-white">{page}</span> of{' '}
                      <span className="font-semibold text-white">{totalPages}</span>
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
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
    </AppShell>
  );
}
