import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from '../context/AuthContext.jsx';
import EventDetailPage from '../pages/EventDetailPage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import LandingPage from '../pages/LandingPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import { clearStoredToken, setStoredToken } from '../lib/apiClient.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => (name.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => body,
  };
}

const SAMPLE_API_EVENT = {
  id: 'evt-1',
  title: 'Cloud Architecture Forum',
  slug: 'cloud-architecture-forum',
  short_description: 'Deep dive into scalable cloud-native platforms.',
  description: 'Full description of the Cloud Architecture Forum.',
  venue: 'Convention Center',
  city: 'Seattle',
  start_datetime: '2027-03-10T17:00:00Z',
  end_datetime: '2027-03-10T21:00:00Z',
  registration_deadline: '2027-03-09T17:00:00Z',
  total_capacity: 100,
  confirmed_registrations: 75,
  remaining_capacity: 25,
  status: 'PUBLISHED',
  organizer: { id: 'org-1', full_name: 'Kestrel Labs' },
  categories: [{ id: 'cat-1', name: 'conference', description: 'Summits', created_at: '2026-12-24T00:00:00Z' }],
  images: [],
  primary_image_url: null,
};

function renderAt(initialEntry) {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:eventId" element={<EventDetailPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </MotionConfig>
  );
}

describe('Stage 8 — Event discovery & detail experience', () => {
  beforeEach(() => {
    clearStoredToken();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearStoredToken();
  });

  it('renders discovery events, applies filters, search, sort, and pagination', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/categories/')) {
        return jsonResponse([{ id: 'cat-1', name: 'conference' }]);
      }
      return jsonResponse({
        items: [SAMPLE_API_EVENT],
        total: 12,
        page: 1,
        page_size: 9,
        total_pages: 2,
      });
    });

    renderAt('/events');

    await waitFor(() => {
      expect(screen.getAllByText('Cloud Architecture Forum').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('25 left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /next/i })).not.toBeDisabled();

    // Category filter triggers backend request
    fireEvent.change(screen.getByLabelText(/category/i), { target: { value: 'conference' } });
    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('category=conference'))).toBe(true);
    });

    // Sort selector triggers backend request
    fireEvent.change(screen.getByLabelText(/sort events/i), {
      target: { value: 'popularity:desc' },
    });
    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('sort_by=popularity'))).toBe(true);
    });

    // Debounced search sends query param
    fireEvent.change(screen.getByLabelText(/search events/i), { target: { value: 'cloud' } });
    await waitFor(
      () => {
        expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('search=cloud'))).toBe(true);
      },
      { timeout: 1500 }
    );

    // Invalid date range shows error
    fireEvent.change(screen.getByLabelText(/start date/i), { target: { value: '2027-05-10' } });
    fireEvent.change(screen.getByLabelText(/end date/i), { target: { value: '2027-05-01' } });
    expect(screen.getByText(/start date cannot be after end date/i)).toBeInTheDocument();
  });

  it('shows event detail, live availability, and guest redirect to login', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/availability')) {
        return jsonResponse({
          event_id: 'evt-1',
          total_capacity: 100,
          confirmed_registrations: 75,
          remaining_capacity: 25,
          is_available: true,
          availability_status: 'OPEN',
        });
      }
      return jsonResponse(SAMPLE_API_EVENT);
    });

    renderAt('/events/evt-1');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /cloud architecture forum/i })).toBeInTheDocument();
    });
    expect(screen.getByText('Seats available')).toBeInTheDocument();
    expect(screen.getByText(/25 remaining/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign in to register/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    });
  });

  it('hides attendee registration CTA for organizers', async () => {
    setStoredToken('org-tok');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/auth/me')) {
        return jsonResponse({
          id: 'org-1',
          full_name: 'Kestrel Labs',
          email: 'org@example.com',
          role: 'ORGANIZER',
          is_active: true,
          created_at: '2026-12-24T00:00:00Z',
        });
      }
      if (String(url).includes('/availability')) {
        return jsonResponse({
          event_id: 'evt-1',
          total_capacity: 100,
          confirmed_registrations: 75,
          remaining_capacity: 25,
          is_available: true,
          availability_status: 'OPEN',
        });
      }
      return jsonResponse(SAMPLE_API_EVENT);
    });

    renderAt('/events/evt-1');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /cloud architecture forum/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /register/i })).not.toBeInTheDocument();
  });

  it('shows live upcoming events on landing page when API returns events', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/events/upcoming')) {
        return jsonResponse({ items: [SAMPLE_API_EVENT], total: 1, page: 1, page_size: 6, total_pages: 1 });
      }
      return jsonResponse([]);
    });

    renderAt('/');

    await waitFor(() => {
      expect(screen.getByText(/upcoming live events/i)).toBeInTheDocument();
      expect(screen.getAllByText('Cloud Architecture Forum').length).toBeGreaterThan(0);
    });
  });
});
