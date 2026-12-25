import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from '../context/AuthContext.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import CreateEventPage from '../pages/CreateEventPage.jsx';
import EditEventPage from '../pages/EditEventPage.jsx';
import OrganizerDashboardPage from '../pages/OrganizerDashboardPage.jsx';
import OrganizerEventsPage from '../pages/OrganizerEventsPage.jsx';
import UnauthorizedPage from '../pages/UnauthorizedPage.jsx';
import { clearStoredToken, setStoredToken } from '../lib/apiClient.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => (name.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => body,
  };
}

const ORG_USER = {
  id: 'org-1',
  full_name: 'Kestrel Labs',
  email: 'org@example.com',
  role: 'ORGANIZER',
  is_active: true,
  created_at: '2026-12-24T00:00:00Z',
};

const ATT_USER = {
  id: 'att-1',
  full_name: 'Taylor Attendee',
  email: 'att@example.com',
  role: 'ATTENDEE',
  is_active: true,
  created_at: '2026-12-24T00:00:00Z',
};

const ORG_ANALYTICS = {
  scope: 'ORGANIZER',
  total_events: 4,
  draft_events: 1,
  published_events: 1,
  cancelled_events: 1,
  completed_events: 1,
  upcoming_published_events: 1,
  total_confirmed_registrations: 12,
  total_cancelled_registrations: 2,
  published_capacity: 100,
  published_confirmed_registrations: 12,
  published_utilization_percent: 12.0,
  upcoming_published_capacity: 100,
  available_seats: 88,
  event_performance: [
    {
      id: 'evt-new',
      title: 'Autumn Design Forum',
      status: 'PUBLISHED',
      start_datetime: '2027-09-10T16:00:00Z',
      end_datetime: '2027-09-10T20:00:00Z',
      total_capacity: 100,
      confirmed_registrations: 12,
      cancelled_registrations: 2,
      remaining_capacity: 88,
      utilization_percent: 12.0,
      is_upcoming: true,
    },
    {
      id: 'evt-draft',
      title: 'Draft Workshop',
      status: 'DRAFT',
      start_datetime: '2027-10-10T16:00:00Z',
      end_datetime: '2027-10-10T20:00:00Z',
      total_capacity: 40,
      confirmed_registrations: 0,
      cancelled_registrations: 0,
      remaining_capacity: 40,
      utilization_percent: 0,
      is_upcoming: true,
    },
  ],
};

const DRAFT_EVENT = {
  id: 'evt-new',
  title: 'Autumn Design Forum',
  slug: 'autumn-design-forum',
  short_description: 'A gathering for product designers.',
  description: 'A gathering for product designers and design systems teams.',
  venue: 'Civic Loft',
  city: 'Seattle',
  start_datetime: '2027-09-10T16:00:00Z',
  end_datetime: '2027-09-10T20:00:00Z',
  registration_deadline: '2027-09-09T16:00:00Z',
  total_capacity: 80,
  confirmed_registrations: 0,
  remaining_capacity: 80,
  status: 'DRAFT',
  organizer: { id: 'org-1', full_name: 'Kestrel Labs' },
  categories: [{ id: 'cat-1', name: 'design' }],
  images: [],
  primary_image_url: null,
};

function renderAt(initialEntry) {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <Routes>
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route
              path="/organizer/dashboard"
              element={
                <ProtectedRoute allowedRoles={['ORGANIZER', 'ADMIN']}>
                  <OrganizerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events"
              element={
                <ProtectedRoute allowedRoles={['ORGANIZER', 'ADMIN']}>
                  <OrganizerEventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/new"
              element={
                <ProtectedRoute allowedRoles={['ORGANIZER', 'ADMIN']}>
                  <CreateEventPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/edit"
              element={
                <ProtectedRoute allowedRoles={['ORGANIZER', 'ADMIN']}>
                  <EditEventPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </MotionConfig>
  );
}

describe('Stage 10 — Organizer dashboard and event management', () => {
  beforeEach(() => {
    clearStoredToken();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearStoredToken();
  });

  it('blocks attendees from organizer dashboard', async () => {
    setStoredToken('att-tok');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse(ATT_USER));

    renderAt('/organizer/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    });
  });

  it('loads organizer dashboard analytics from the management endpoint with charts', async () => {
    setStoredToken('org-tok');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) return jsonResponse(ORG_USER);
      if (String(url).includes('/events/manage/analytics')) return jsonResponse(ORG_ANALYTICS);
      return jsonResponse({});
    });

    renderAt('/organizer/dashboard');

    await waitFor(() => {
      expect(screen.getAllByText('Autumn Design Forum').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('12', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getAllByText('Draft Workshop').length).toBeGreaterThan(0);
    expect(
      fetchSpy.mock.calls.some(([u]) => String(u).includes('/events/manage/analytics'))
    ).toBe(true);
    expect(
      screen.getByRole('img', {
        name: /event status distribution: 1 published, 1 draft, 1 cancelled, 1 completed/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /registration status distribution: 12 confirmed, 2 cancelled/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /event-wise confirmed registrations: autumn design forum 12/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /capacity utilization by event: autumn design forum 12%/i })
    ).toBeInTheDocument();
    // Authenticated management analytics only; no public discovery call.
    expect(
      fetchSpy.mock.calls.some(([u]) => /\/events\/(\?|$)/.test(String(u)))
    ).toBe(false);
  });

  it('shows empty chart states and error retry on the organizer dashboard', async () => {
    setStoredToken('org-tok');
    let attempts = 0;
    const zeroAnalytics = {
      ...ORG_ANALYTICS,
      total_events: 0,
      draft_events: 0,
      published_events: 0,
      cancelled_events: 0,
      completed_events: 0,
      upcoming_published_events: 0,
      total_confirmed_registrations: 0,
      total_cancelled_registrations: 0,
      published_capacity: 0,
      published_confirmed_registrations: 0,
      published_utilization_percent: 0,
      upcoming_published_capacity: 0,
      available_seats: 0,
      event_performance: [],
    };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) return jsonResponse(ORG_USER);
      if (String(url).includes('/events/manage/analytics')) {
        attempts += 1;
        if (attempts === 1) throw new TypeError('offline');
        return jsonResponse(zeroAnalytics);
      }
      return jsonResponse({});
    });

    renderAt('/organizer/dashboard');
    await waitFor(() => {
      expect(screen.getByText(/could not load analytics/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText(/create an event to see its status breakdown/i)).toBeInTheDocument();
      expect(screen.getByText(/registrations will appear here once attendees book/i)).toBeInTheDocument();
      expect(screen.getByText(/no upcoming published events/i)).toBeInTheDocument();
    });
  });

  it('lists all organizer event statuses via management API with filters, sorting, pagination, and actions', async () => {
    setStoredToken('org-tok');
    const make = (overrides) => ({
      ...DRAFT_EVENT,
      organizer: { id: 'org-1', full_name: 'Kestrel Labs' },
      ...overrides,
    });
    let events = [
      make({ id: 'evt-d', title: 'Draft Expo', status: 'DRAFT', confirmed_registrations: 0 }),
      make({
        id: 'evt-p',
        title: 'Published Forum',
        status: 'PUBLISHED',
        confirmed_registrations: 12,
        remaining_capacity: 68,
      }),
      make({
        id: 'evt-c',
        title: 'Cancelled Classic',
        status: 'CANCELLED',
        confirmed_registrations: 0,
      }),
      make({
        id: 'evt-done',
        title: 'Completed Conclave',
        status: 'COMPLETED',
        confirmed_registrations: 5,
        total_capacity: 50,
        remaining_capacity: 45,
      }),
    ];
    const requestedUrls = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
      const target = String(url);
      const method = opts.method || 'GET';
      if (target.includes('/auth/me')) return jsonResponse(ORG_USER);
      if (target.includes('/events/manage/analytics')) return jsonResponse(ORG_ANALYTICS);
      if (target.includes('/events/manage')) {
        requestedUrls.push(target);
        return jsonResponse({
          items: events,
          total: events.length,
          page: 1,
          page_size: 10,
          total_pages: 2,
        });
      }
      if (target.includes('/publish') && method === 'POST') {
        const id = target.split('/events/')[1].split('/')[0];
        events = events.map((e) => (e.id === id ? { ...e, status: 'PUBLISHED' } : e));
        return jsonResponse(events.find((e) => e.id === id));
      }
      if (target.includes('/cancel') && method === 'POST') {
        const id = target.split('/events/')[1].split('/')[0];
        events = events.map((e) => (e.id === id ? { ...e, status: 'CANCELLED' } : e));
        return jsonResponse(events.find((e) => e.id === id));
      }
      if (method === 'DELETE' && target.includes('/events/')) {
        const id = target.split('/events/')[1];
        events = events.filter((e) => e.id !== id);
        return jsonResponse(null, 204);
      }
      return jsonResponse({});
    });

    renderAt('/organizer/events');

    await waitFor(() => {
      ['Draft Expo', 'Published Forum', 'Cancelled Classic', 'Completed Conclave'].forEach(
        (title) => expect(screen.getByText(title)).toBeInTheDocument()
      );
    });
    expect(requestedUrls[0]).toContain('/events/manage');
    expect(requestedUrls[0]).not.toContain('organizer_id=');
    expect(screen.getByText(/12 confirmed · 80 capacity · 68 remaining · 15% utilized/i)).toBeInTheDocument();
    expect(screen.getByText('Completed Conclave').closest('div.rounded-2xl')).toHaveTextContent(
      /Upcoming|Past/
    );

    // Status filter
    fireEvent.change(screen.getByLabelText(/filter events by status/i), {
      target: { value: 'DRAFT' },
    });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('status=DRAFT'))).toBe(true);
    });

    // Search
    fireEvent.change(screen.getByLabelText(/search organizer events/i), {
      target: { value: 'forum' },
    });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('search=forum'))).toBe(true);
    });

    // Sort
    fireEvent.change(screen.getByLabelText(/sort by date/i), { target: { value: 'desc' } });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('sort_order=desc'))).toBe(true);
    });

    // Pagination
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('page=2'))).toBe(true);
    });

    // Publish draft
    const draftRow = screen.getByText('Draft Expo').closest('div.rounded-2xl');
    fireEvent.click(within(draftRow).getByRole('button', { name: /^publish$/i }));
    let dialog = screen.getByRole('dialog', { name: /publish event/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /publish now/i }));
    await waitFor(() => {
      expect(screen.getByText(/event published successfully/i)).toBeInTheDocument();
    });

    // Cancel published
    const pubRow = screen.getByText('Published Forum').closest('div.rounded-2xl');
    fireEvent.click(within(pubRow).getByRole('button', { name: /^cancel$/i }));
    dialog = screen.getByRole('dialog', { name: /cancel event/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /yes, cancel event/i }));
    await waitFor(() => {
      expect(screen.getByText(/event cancelled successfully/i)).toBeInTheDocument();
    });

    // Delete event with zero confirmed registrations
    const cancelledRow = screen.getByText('Cancelled Classic').closest('div.rounded-2xl');
    fireEvent.click(within(cancelledRow).getByRole('button', { name: /^delete$/i }));
    dialog = screen.getByRole('dialog', { name: /delete event/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /delete permanently/i }));
    await waitFor(() => {
      expect(screen.getByText(/event deleted successfully/i)).toBeInTheDocument();
      expect(screen.queryByText('Cancelled Classic')).not.toBeInTheDocument();
    });
  });

  it('validates and creates a draft event then navigates to edit page', async () => {
    setStoredToken('org-tok');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ORG_USER);
      if (target.includes('/categories/')) {
        return jsonResponse([{ id: 'cat-1', name: 'design' }]);
      }
      if (target.endsWith('/events/') && opts.method === 'POST') {
        return jsonResponse(DRAFT_EVENT, 201);
      }
      if (target.includes('/events/evt-new/registrations')) {
        return jsonResponse({ items: [], total: 0, page: 1, page_size: 10, total_pages: 0 });
      }
      return jsonResponse(DRAFT_EVENT);
    });

    renderAt('/organizer/events/new');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /create event/i })).toBeInTheDocument();
    });

    // Empty submit triggers validation errors
    fireEvent.click(screen.getByRole('button', { name: /create draft event/i }));
    expect(screen.getByText(/title must be at least 3 characters/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^title/i), { target: { value: 'Autumn Design Forum' } });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: 'A gathering for product designers and design systems teams.' },
    });
    fireEvent.change(screen.getByLabelText(/venue/i), { target: { value: 'Civic Loft' } });
    fireEvent.change(screen.getByLabelText(/^city/i), { target: { value: 'Seattle' } });
    fireEvent.change(screen.getByLabelText(/start date/i), { target: { value: '2027-09-10T16:00' } });
    fireEvent.change(screen.getByLabelText(/end date/i), { target: { value: '2027-09-10T20:00' } });
    fireEvent.change(screen.getByLabelText(/registration deadline/i), {
      target: { value: '2027-09-09T16:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create draft event/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /edit event/i })).toBeInTheDocument();
      expect(screen.getByText(/draft event created/i)).toBeInTheDocument();
    });
  });

  it('publishes draft event and adds image URL on edit page', async () => {
    setStoredToken('org-tok');
    let published = false;
    const addedImg = {
      id: 'img-1',
      event_id: 'evt-new',
      image_url: 'https://cdn.example.com/forum.jpg',
      alt_text: 'Forum stage',
      display_order: 0,
      created_at: '2026-12-25T10:00:00Z',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ORG_USER);
      if (target.includes('/categories/')) return jsonResponse([{ id: 'cat-1', name: 'design' }]);
      if (target.includes('/publish') && opts.method === 'POST') {
        published = true;
        return jsonResponse({ ...DRAFT_EVENT, status: 'PUBLISHED' });
      }
      if (target.includes('/images') && opts.method === 'POST') {
        return jsonResponse(addedImg, 201);
      }
      if (target.includes('/registrations')) {
        return jsonResponse({ items: [], total: 0, page: 1, page_size: 10, total_pages: 0 });
      }
      return jsonResponse({ ...DRAFT_EVENT, status: published ? 'PUBLISHED' : 'DRAFT' });
    });

    renderAt('/organizer/events/evt-new/edit');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^publish$/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^publish$/i }));
    fireEvent.click(screen.getByRole('button', { name: /publish now/i }));

    await waitFor(() => {
      expect(screen.getByText(/event is now published and live/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/image url/i), {
      target: { value: 'https://cdn.example.com/forum.jpg' },
    });
    fireEvent.change(screen.getByLabelText(/alt text/i), { target: { value: 'Forum stage' } });
    fireEvent.click(screen.getByRole('button', { name: /add image/i }));

    await waitFor(() => {
      expect(screen.getByText('Forum stage')).toBeInTheDocument();
    });
  });
});
