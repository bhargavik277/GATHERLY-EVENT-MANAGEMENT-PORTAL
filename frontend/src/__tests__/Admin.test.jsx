import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from '../context/AuthContext.jsx';
import App from '../App.jsx';
import AdminCategoriesPage from '../pages/AdminCategoriesPage.jsx';
import AdminEventsPage from '../pages/AdminEventsPage.jsx';
import AdminRegistrationsPage from '../pages/AdminRegistrationsPage.jsx';
import AdminUsersPage from '../pages/AdminUsersPage.jsx';
import { clearStoredToken, setStoredToken } from '../lib/apiClient.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => (name.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => body,
  };
}

const ADMIN_USER = {
  id: 'admin-1',
  full_name: 'Admin User',
  email: 'admin@gatherly.test',
  role: 'ADMIN',
  is_active: true,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-20T10:00:00Z',
};

const ATTENDEE_USER = {
  id: 'att-1',
  full_name: 'Alice Attendee',
  email: 'alice@example.com',
  role: 'ATTENDEE',
  is_active: true,
  created_at: '2026-12-10T10:00:00Z',
  updated_at: '2026-12-10T10:00:00Z',
};

const ORGANIZER_USER = {
  id: 'org-1',
  full_name: 'Kestrel Labs',
  email: 'org@example.com',
  role: 'ORGANIZER',
  is_active: true,
  created_at: '2026-12-12T10:00:00Z',
  updated_at: '2026-12-12T10:00:00Z',
};

const METRICS = {
  total_users: 42,
  active_users: 37,
  inactive_users: 5,
  total_events: 10,
  draft_events: 3,
  published_events: 4,
  cancelled_events: 2,
  completed_events: 1,
  total_confirmed_registrations: 128,
  upcoming_published_events: 2,
};

function makeEvent(overrides) {
  return {
    id: 'evt-1',
    title: 'Sample Event',
    slug: 'sample-event',
    short_description: 'Short',
    venue: 'Civic Hall',
    city: 'Seattle',
    start_datetime: '2027-06-10T16:00:00Z',
    end_datetime: '2027-06-10T20:00:00Z',
    registration_deadline: '2027-06-09T16:00:00Z',
    total_capacity: 50,
    confirmed_registrations: 0,
    remaining_capacity: 50,
    status: 'DRAFT',
    organizer: { id: 'org-1', full_name: 'Kestrel Labs' },
    categories: [],
    images: [],
    primary_image_url: null,
    ...overrides,
  };
}

function renderApp(initialEntry) {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </MotionConfig>
  );
}

function renderAdminPage(initialEntry, element) {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <Routes>
            <Route path="/admin/users" element={element} />
            <Route path="/admin/categories" element={element} />
            <Route path="/admin/events" element={element} />
            <Route path="/admin/registrations" element={element} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </MotionConfig>
  );
}

describe('Stage 11 — Admin console, user management, and platform administration', () => {
  beforeEach(() => {
    clearStoredToken();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearStoredToken();
  });

  it('redirects unauthenticated users from admin routes to login', async () => {
    renderApp('/admin/dashboard');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    });
  });

  it('blocks organizers and attendees from admin routes', async () => {
    setStoredToken('org-token');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse(ORGANIZER_USER));
    const organizerView = renderApp('/admin/events');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    });
    organizerView.unmount();

    vi.restoreAllMocks();
    setStoredToken('att-token');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse(ATTENDEE_USER));
    renderApp('/admin/users');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    });
  });

  it('lazy loads the admin dashboard with real metrics, navigation, and status bars', async () => {
    setStoredToken('admin-token');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (String(url).includes('/admin/dashboard')) return jsonResponse(METRICS);
      return jsonResponse({});
    });

    renderApp('/admin/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^admin dashboard$/i })).toBeInTheDocument();
    });
    expect(await screen.findByText('128')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/admin/dashboard'))).toBe(true);
    expect(
      screen.getByRole('img', {
        name: /event status mix: 4 published, 3 draft, 2 cancelled, 1 completed/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /account status: 37 active, 5 inactive/i })
    ).toBeInTheDocument();

    const adminNav = screen.getByRole('navigation', { name: /admin navigation/i });
    ['Admin Dashboard', 'Users', 'Events', 'Categories', 'Registrations'].forEach((label) => {
      expect(within(adminNav).getByRole('link', { name: label })).toBeInTheDocument();
    });
  });

  it('shows an error state on the admin dashboard and retries', async () => {
    setStoredToken('admin-token');
    let dashboardCalls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (String(url).includes('/admin/dashboard')) {
        dashboardCalls += 1;
        if (dashboardCalls === 1) throw new TypeError('offline');
        return jsonResponse(METRICS);
      }
      return jsonResponse({});
    });

    renderApp('/admin/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/could not load metrics/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('128')).toBeInTheDocument();
    });
  });

  it('lists, searches, filters, inspects, deactivates, and changes roles for users', async () => {
    setStoredToken('admin-token');
    let usersState = [ADMIN_USER, ATTENDEE_USER, ORGANIZER_USER];
    const requestedUrls = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (target.includes('/admin/users/') && opts.method === 'PATCH') {
        const body = JSON.parse(opts.body);
        const id = target.split('/admin/users/')[1];
        usersState = usersState.map((u) => (u.id === id ? { ...u, ...body } : u));
        return jsonResponse(usersState.find((u) => u.id === id));
      }
      if (target.includes('/admin/users')) {
        requestedUrls.push(target);
        const parsed = new URL(target);
        const search = (parsed.searchParams.get('search') || '').toLowerCase();
        const role = parsed.searchParams.get('role') || '';
        const active = parsed.searchParams.get('is_active');
        const filtered = usersState.filter((u) => {
          const matchesSearch =
            !search ||
            u.full_name.toLowerCase().includes(search) ||
            u.email.toLowerCase().includes(search);
          const matchesRole = !role || u.role === role;
          const matchesActive = active === null || String(u.is_active) === active;
          return matchesSearch && matchesRole && matchesActive;
        });
        return jsonResponse({
          items: filtered,
          total: filtered.length,
          page: 1,
          page_size: 15,
          total_pages: filtered.length > 0 ? 1 : 0,
        });
      }
      return jsonResponse({});
    });

    const { container } = renderAdminPage('/admin/users', <AdminUsersPage />);

    // Loading skeleton appears before data resolves
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);

    await waitFor(() => {
      expect(screen.getByText('Alice Attendee')).toBeInTheDocument();
    });

    // Search
    fireEvent.change(screen.getByLabelText(/search users/i), { target: { value: 'alice' } });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('search=alice'))).toBe(true);
    });

    // Role filter
    fireEvent.change(screen.getByLabelText(/filter by role/i), {
      target: { value: 'ORGANIZER' },
    });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('role=ORGANIZER'))).toBe(true);
    });

    // Status filter
    fireEvent.change(screen.getByLabelText(/filter by account status/i), {
      target: { value: 'false' },
    });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('is_active=false'))).toBe(true);
    });
    await waitFor(() => {
      expect(screen.getByText(/no matching users/i)).toBeInTheDocument();
    });

    // Clear filters
    fireEvent.change(screen.getByLabelText(/search users/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/filter by role/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/filter by account status/i), {
      target: { value: '' },
    });
    await waitFor(() => {
      expect(screen.getByText('Alice Attendee')).toBeInTheDocument();
    });

    // Self-deactivation is disabled in the UI
    const adminRow = screen.getByText('Admin User', { selector: 'p' }).closest('tr');
    expect(within(adminRow).getByRole('button', { name: /deactivate/i })).toBeDisabled();

    // Details dialog + role change
    const aliceRow = screen.getByText('Alice Attendee', { selector: 'p' }).closest('tr');
    fireEvent.click(within(aliceRow).getByRole('button', { name: /details/i }));
    const detailDialog = screen.getByRole('dialog', { name: /alice attendee/i });
    expect(within(detailDialog).getByText('alice@example.com')).toBeInTheDocument();
    expect(within(detailDialog).getByText(/created/i)).toBeInTheDocument();

    fireEvent.change(within(detailDialog).getByLabelText(/change role/i), {
      target: { value: 'ORGANIZER' },
    });
    fireEvent.click(within(detailDialog).getByRole('button', { name: /update role/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm role change/i }));

    await waitFor(() => {
      expect(screen.getByText(/user role updated successfully/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /close user details/i }));

    // Deactivate with confirmation
    fireEvent.click(within(aliceRow).getByRole('button', { name: /^deactivate$/i }));
    const confirmDialog = screen.getByRole('dialog', { name: /deactivate account/i });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /^deactivate$/i }));

    await waitFor(() => {
      expect(screen.getByText(/account deactivated successfully/i)).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(within(aliceRow).getByText('Inactive')).toBeInTheDocument();
    });
  });

  it('creates, validates, edits, handles duplicates, and deletes categories', async () => {
    setStoredToken('admin-token');
    let categories = [];
    let nextId = 1;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (target.includes('/categories')) {
        const method = opts.method || 'GET';
        if (method === 'GET') return jsonResponse(categories);
        const body = opts.body ? JSON.parse(opts.body) : {};
        if (method === 'POST') {
          const name = (body.name || '').trim().toLowerCase();
          if (categories.some((c) => c.name === name)) {
            return jsonResponse({ detail: 'A category with this name already exists.' }, 409);
          }
          const created = {
            id: `cat-${nextId++}`,
            name,
            description: body.description ?? null,
            created_at: '2026-12-25T10:00:00Z',
          };
          categories = [...categories, created];
          return jsonResponse(created, 201);
        }
        if (method === 'PATCH') {
          const id = target.split('/categories/')[1];
          const name = body.name !== undefined ? body.name.trim().toLowerCase() : undefined;
          categories = categories.map((c) =>
            c.id === id
              ? { ...c, ...(name ? { name } : {}), description: body.description }
              : c
          );
          return jsonResponse(categories.find((c) => c.id === id));
        }
        if (method === 'DELETE') {
          const id = target.split('/categories/')[1];
          categories = categories.filter((c) => c.id !== id);
          return jsonResponse(null, 204);
        }
      }
      return jsonResponse({});
    });

    renderAdminPage('/admin/categories', <AdminCategoriesPage />);

    await waitFor(() => {
      expect(screen.getByText(/no categories yet/i)).toBeInTheDocument();
    });

    // Validation
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));
    expect(screen.getByText(/category name must be at least 2 characters/i)).toBeInTheDocument();

    // Create
    fireEvent.change(screen.getByLabelText(/category name/i), { target: { value: 'Design' } });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: 'Design meetups' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));
    await waitFor(() => {
      expect(screen.getByText('Category created.')).toBeInTheDocument();
      expect(screen.getByText('design')).toBeInTheDocument();
    });

    // Duplicate handling
    fireEvent.change(screen.getByLabelText(/category name/i), { target: { value: 'DESIGN' } });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));
    await waitFor(() => {
      expect(screen.getByText(/already exists/i)).toBeInTheDocument();
    });

    // Edit
    fireEvent.click(screen.getByRole('button', { name: /edit design/i }));
    fireEvent.change(screen.getByLabelText(/category name/i), { target: { value: 'Art' } });
    fireEvent.click(screen.getByRole('button', { name: /^update$/i }));
    await waitFor(() => {
      expect(screen.getByText('Category updated.')).toBeInTheDocument();
      expect(screen.getByText('art')).toBeInTheDocument();
    });

    // Delete with confirmation
    fireEvent.click(screen.getByRole('button', { name: /delete art/i }));
    const dialog = screen.getByRole('dialog', { name: /delete category/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /^delete$/i }));
    await waitFor(() => {
      expect(screen.getByText('Category deleted.')).toBeInTheDocument();
      expect(screen.getByText(/no categories yet/i)).toBeInTheDocument();
    });
  });

  it('manages all events with filters, sorting, lifecycle actions, and rosters', async () => {
    setStoredToken('admin-token');
    let events = [
      makeEvent({ id: 'evt-draft', title: 'Draft Expo', status: 'DRAFT' }),
      makeEvent({
        id: 'evt-pub',
        title: 'Published Forum',
        status: 'PUBLISHED',
        confirmed_registrations: 2,
        remaining_capacity: 48,
      }),
      makeEvent({ id: 'evt-cancel', title: 'Cancelled Classic', status: 'CANCELLED' }),
    ];
    const requestedUrls = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
      const target = String(url);
      const method = opts.method || 'GET';
      if (target.includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (target.includes('/events/manage')) {
        requestedUrls.push(target);
        return jsonResponse({
          items: events,
          total: events.length,
          page: 1,
          page_size: 12,
          total_pages: 1,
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
      if (target.includes('/events/evt-pub/registrations')) {
        return jsonResponse({
          items: [
            {
              id: 'reg-1',
              event_id: 'evt-pub',
              attendee_id: 'att-1',
              status: 'CONFIRMED',
              registered_at: '2026-12-25T10:00:00Z',
              cancelled_at: null,
              attendee: { id: 'att-1', full_name: 'Roster Guest' },
              event: events.find((e) => e.id === 'evt-pub'),
            },
          ],
          total: 1,
          page: 1,
          page_size: 10,
          total_pages: 1,
        });
      }
      if (method === 'DELETE' && target.includes('/events/')) {
        const id = target.split('/events/')[1];
        events = events.filter((e) => e.id !== id);
        return jsonResponse(null, 204);
      }
      return jsonResponse({});
    });

    renderAdminPage('/admin/events', <AdminEventsPage />);

    await waitFor(() => {
      expect(screen.getByText('Draft Expo')).toBeInTheDocument();
      expect(screen.getByText('Published Forum')).toBeInTheDocument();
    });
    expect(requestedUrls.some((u) => u.includes('/events/manage'))).toBe(true);

    // Status filter
    fireEvent.change(screen.getByLabelText(/filter events by status/i), {
      target: { value: 'DRAFT' },
    });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('status=DRAFT'))).toBe(true);
    });

    // Date sort
    fireEvent.change(screen.getByLabelText(/sort events by date/i), {
      target: { value: 'asc' },
    });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('sort_order=asc'))).toBe(true);
    });
    fireEvent.change(screen.getByLabelText(/filter events by status/i), {
      target: { value: '' },
    });

    await waitFor(() => {
      expect(screen.getByText('Cancelled Classic')).toBeInTheDocument();
    });

    // Roster panel
    const publishedRow = screen.getByText('Published Forum').closest('div.rounded-2xl');
    fireEvent.click(within(publishedRow).getByRole('button', { name: /roster/i }));
    await waitFor(() => {
      expect(screen.getByText('Roster Guest')).toBeInTheDocument();
    });

    // Publish draft
    const draftRow = screen.getByText('Draft Expo').closest('div.rounded-2xl');
    fireEvent.click(within(draftRow).getByRole('button', { name: /^publish$/i }));
    let dialog = screen.getByRole('dialog', { name: /publish event/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /^publish$/i }));
    await waitFor(() => {
      expect(screen.getByText('Event published.')).toBeInTheDocument();
    });

    // Cancel published
    await waitFor(() => {
      expect(
        within(screen.getByText('Published Forum').closest('div.rounded-2xl')).getByRole(
          'button',
          { name: /cancel/i }
        )
      ).toBeInTheDocument();
    });
    const pubRowAgain = screen.getByText('Published Forum').closest('div.rounded-2xl');
    fireEvent.click(within(pubRowAgain).getByRole('button', { name: /^cancel$/i }));
    dialog = screen.getByRole('dialog', { name: /cancel event/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel event/i }));
    await waitFor(() => {
      expect(screen.getByText('Event cancelled.')).toBeInTheDocument();
    });

    // Delete eligible event
    const cancelledRow = screen.getByText('Cancelled Classic').closest('div.rounded-2xl');
    fireEvent.click(within(cancelledRow).getByRole('button', { name: /^delete$/i }));
    dialog = screen.getByRole('dialog', { name: /delete event/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /delete event/i }));
    await waitFor(() => {
      expect(screen.getByText('Event deleted.')).toBeInTheDocument();
      expect(screen.queryByText('Cancelled Classic')).not.toBeInTheDocument();
    });
  });

  it('shows an empty state for event management when no events match', async () => {
    setStoredToken('admin-token');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (String(url).includes('/events/manage')) {
        return jsonResponse({ items: [], total: 0, page: 1, page_size: 12, total_pages: 0 });
      }
      return jsonResponse({});
    });

    renderAdminPage('/admin/events', <AdminEventsPage />);

    await waitFor(() => {
      expect(screen.getByText(/no matching events/i)).toBeInTheDocument();
    });
  });

  it('lists platform registrations with status and event filters and pagination', async () => {
    setStoredToken('admin-token');
    const requestedUrls = [];
    const events = [
      makeEvent({ id: 'evt-1', title: 'Event One', status: 'PUBLISHED' }),
      makeEvent({ id: 'evt-2', title: 'Event Two', status: 'DRAFT' }),
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (target.includes('/events/manage')) {
        return jsonResponse({
          items: events,
          total: 2,
          page: 1,
          page_size: 100,
          total_pages: 1,
        });
      }
      if (target.includes('/admin/registrations')) {
        requestedUrls.push(target);
        return jsonResponse({
          items: [
            {
              id: 'reg-1',
              event_id: 'evt-1',
              attendee_id: 'att-1',
              status: 'CONFIRMED',
              registered_at: '2026-12-25T10:00:00Z',
              cancelled_at: null,
              attendee: { id: 'att-1', full_name: 'Guest One' },
              event: events[0],
            },
          ],
          total: 30,
          page: 1,
          page_size: 15,
          total_pages: 2,
        });
      }
      return jsonResponse({});
    });

    renderAdminPage('/admin/registrations?event_id=evt-1', <AdminRegistrationsPage />);

    await waitFor(() => {
      expect(screen.getByText('Guest One')).toBeInTheDocument();
      expect(screen.getAllByText('Event One').length).toBeGreaterThan(0);
    });
    expect(requestedUrls[0]).toContain('event_id=evt-1');

    // Event filter options loaded from management endpoint
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Event Two' })).toBeInTheDocument();
    });

    // Status filter
    fireEvent.change(screen.getByLabelText(/filter registrations by status/i), {
      target: { value: 'CONFIRMED' },
    });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('status=CONFIRMED'))).toBe(true);
    });

    // Event filter change
    fireEvent.change(screen.getByLabelText(/filter registrations by event/i), {
      target: { value: 'evt-2' },
    });
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('event_id=evt-2'))).toBe(true);
    });

    // Pagination
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('page=2'))).toBe(true);
    });
  });

  it('shows empty and error states for registrations', async () => {
    setStoredToken('admin-token');
    let registrationCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (target.includes('/events/manage')) {
        return jsonResponse({ items: [], total: 0, page: 1, page_size: 100, total_pages: 0 });
      }
      if (target.includes('/admin/registrations')) {
        registrationCalls += 1;
        if (registrationCalls === 1) throw new TypeError('offline');
        return jsonResponse({ items: [], total: 0, page: 1, page_size: 15, total_pages: 0 });
      }
      return jsonResponse({});
    });

    renderAdminPage('/admin/registrations', <AdminRegistrationsPage />);

    await waitFor(() => {
      expect(screen.getByText(/could not load registrations/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText(/no registrations found/i)).toBeInTheDocument();
    });
  });

  it('restores authentication while lazy-loaded admin routes resolve', async () => {
    setStoredToken('admin-token');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) return jsonResponse(ADMIN_USER);
      if (String(url).includes('/admin/dashboard')) return jsonResponse(METRICS);
      return jsonResponse({});
    });

    renderApp('/admin/dashboard');
    expect(screen.getByText(/checking your session/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^admin dashboard$/i })).toBeInTheDocument();
    });
  });
});
