import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from '../context/AuthContext.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import EventDetailPage from '../pages/EventDetailPage.jsx';
import MyRegistrationsPage from '../pages/MyRegistrationsPage.jsx';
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

const FUTURE_EVENT = {
  id: 'evt-1',
  title: 'Gatherly Annual Forum',
  slug: 'gatherly-annual-forum',
  short_description: 'Annual community event.',
  description: 'A full day of talks and workshops.',
  venue: 'Main Hall',
  city: 'Seattle',
  start_datetime: '2027-06-15T16:00:00Z',
  end_datetime: '2027-06-15T20:00:00Z',
  registration_deadline: '2027-06-14T16:00:00Z',
  total_capacity: 50,
  confirmed_registrations: 10,
  remaining_capacity: 40,
  status: 'PUBLISHED',
  organizer: { id: 'org-1', full_name: 'Kestrel Labs' },
  categories: [],
  images: [],
  primary_image_url: null,
};

const ATTENDEE_USER = {
  id: 'att-1',
  full_name: 'Taylor Attendee',
  email: 'taylor@example.com',
  role: 'ATTENDEE',
  is_active: true,
  created_at: '2026-12-24T00:00:00Z',
};

const ORGANIZER_USER = {
  id: 'org-1',
  full_name: 'Kestrel Labs',
  email: 'org@example.com',
  role: 'ORGANIZER',
  is_active: true,
  created_at: '2026-12-24T00:00:00Z',
};

function renderAt(initialEntry) {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <Routes>
            <Route path="/events/:eventId" element={<EventDetailPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route
              path="/my-registrations"
              element={
                <ProtectedRoute allowedRoles={['ATTENDEE']}>
                  <MyRegistrationsPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </MotionConfig>
  );
}

describe('Stage 9 — Booking, cancellation, My Registrations, and roster', () => {
  beforeEach(() => {
    clearStoredToken();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearStoredToken();
  });

  it('completes attendee booking with confirmation dialog and refreshes availability', async () => {
    setStoredToken('att-token');
    let availCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ATTENDEE_USER);
      if (target.includes('/registrations/my')) {
        return jsonResponse({ items: [], total: 0, page: 1, page_size: 50, total_pages: 0 });
      }
      if (target.includes('/registrations/') && opts.method === 'POST') {
        return jsonResponse(
          {
            id: 'reg-1',
            event_id: 'evt-1',
            attendee_id: 'att-1',
            status: 'CONFIRMED',
            registered_at: '2026-12-25T10:00:00Z',
            cancelled_at: null,
          },
          201
        );
      }
      if (target.includes('/availability')) {
        availCalls += 1;
        return jsonResponse({
          event_id: 'evt-1',
          total_capacity: 50,
          confirmed_registrations: availCalls === 1 ? 10 : 11,
          remaining_capacity: availCalls === 1 ? 40 : 39,
          is_available: true,
          availability_status: 'OPEN',
        });
      }
      return jsonResponse(FUTURE_EVENT);
    });

    renderAt('/events/evt-1');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /register now/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /register now/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /confirm registration/i }));

    await waitFor(() => {
      expect(screen.getByText(/your seat is confirmed/i)).toBeInTheDocument();
      expect(screen.getByText(/39 remaining/i)).toBeInTheDocument();
    });
    expect(availCalls).toBe(2);
  });

  it('displays attendee roster for owning organizer without booking button', async () => {
    setStoredToken('org-token');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ORGANIZER_USER);
      if (target.includes('/availability')) {
        return jsonResponse({
          event_id: 'evt-1',
          total_capacity: 50,
          confirmed_registrations: 1,
          remaining_capacity: 49,
          is_available: true,
          availability_status: 'OPEN',
        });
      }
      if (target.includes('/events/evt-1/registrations')) {
        return jsonResponse({
          items: [
            {
              id: 'reg-1',
              event_id: 'evt-1',
              attendee_id: 'att-1',
              status: 'CONFIRMED',
              registered_at: '2026-12-25T10:00:00Z',
              cancelled_at: null,
              attendee: { id: 'att-1', full_name: 'Alice Attendee' },
              event: FUTURE_EVENT,
            },
          ],
          total: 1,
          page: 1,
          page_size: 10,
          total_pages: 1,
        });
      }
      return jsonResponse(FUTURE_EVENT);
    });

    renderAt('/events/evt-1');

    await waitFor(() => {
      expect(screen.getByText('Alice Attendee')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /register now/i })).not.toBeInTheDocument();
  });

  it('loads My Registrations, cancels eligible registration, and hides cancel on cancelled rows', async () => {
    setStoredToken('att-token');
    let cancelled = false;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts = {}) => {
      const target = String(url);
      if (target.includes('/auth/me')) return jsonResponse(ATTENDEE_USER);
      if (target.includes('/cancel') && opts.method === 'POST') {
        cancelled = true;
        return jsonResponse({
          id: 'reg-1',
          event_id: 'evt-1',
          attendee_id: 'att-1',
          status: 'CANCELLED',
          registered_at: '2026-12-25T10:00:00Z',
          cancelled_at: '2026-12-25T12:00:00Z',
        });
      }
      if (target.includes('/registrations/my')) {
        return jsonResponse({
          items: [
            {
              id: 'reg-1',
              event_id: 'evt-1',
              attendee_id: 'att-1',
              status: cancelled ? 'CANCELLED' : 'CONFIRMED',
              registered_at: '2026-12-25T10:00:00Z',
              cancelled_at: cancelled ? '2026-12-25T12:00:00Z' : null,
              attendee: { id: 'att-1', full_name: 'Taylor Attendee' },
              event: FUTURE_EVENT,
            },
          ],
          total: 1,
          page: 1,
          page_size: 10,
          total_pages: 1,
        });
      }
      return jsonResponse({});
    });

    renderAt('/my-registrations');

    await waitFor(() => {
      expect(screen.getByText('Gatherly Annual Forum')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /cancel registration/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /yes, cancel registration/i }));

    await waitFor(() => {
      expect(screen.getByText(/reserved seat has been released/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /cancel registration/i })).not.toBeInTheDocument();
  });

  it('blocks organizers from /my-registrations', async () => {
    setStoredToken('org-token');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse(ORGANIZER_USER));

    renderAt('/my-registrations');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    });
  });
});
