import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from '../context/AuthContext.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import UnauthorizedPage from '../pages/UnauthorizedPage.jsx';
import { ApiError, apiRequest, clearStoredToken, getStoredToken, setStoredToken } from '../lib/apiClient.js';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => (name.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => body,
  };
}

function renderWithRoutes(initialEntry = '/') {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin-check"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <div>Admin Area</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </MotionConfig>
  );
}

describe('apiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearStoredToken();
  });

  it('attaches Bearer token and parses JSON responses', async () => {
    setStoredToken('tok-123');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ status: 'ok' })
    );

    const data = await apiRequest('/auth/me', { auth: true });
    expect(data).toEqual({ status: 'ok' });
    expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBe('Bearer tok-123');
  });

  it('throws ApiError with backend detail or network message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ detail: 'Invalid email or password.' }, 401)
    );
    await expect(apiRequest('/auth/login', { method: 'POST', body: {} })).rejects.toThrow(
      'Invalid email or password.'
    );

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(apiRequest('/events/')).rejects.toBeInstanceOf(ApiError);
  });
});

describe('Auth pages, token restoration, and RBAC', () => {
  beforeEach(() => {
    clearStoredToken();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearStoredToken();
  });

  it('validates login form and logs in successfully', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        access_token: 'valid-token',
        token_type: 'bearer',
        expires_in: 1800,
        user: {
          id: 'u1',
          full_name: 'Jordan Lee',
          email: 'jordan@example.com',
          role: 'ATTENDEE',
          is_active: true,
          created_at: '2026-12-24T00:00:00Z',
        },
      })
    );

    renderWithRoutes('/login');

    // Submit empty form -> validation errors
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'jordan@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome, Jordan Lee/i)).toBeInTheDocument();
    });
    expect(getStoredToken()).toBe('valid-token');
  });

  it('validates registration form and hides role selector', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        access_token: 'reg-token',
        token_type: 'bearer',
        expires_in: 1800,
        user: {
          id: 'u2',
          full_name: 'New Attendee',
          email: 'new@example.com',
          role: 'ATTENDEE',
          is_active: true,
          created_at: '2026-12-24T00:00:00Z',
        },
      }, 201)
    );

    renderWithRoutes('/register');
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'New Attendee' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'new@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'StrongPass123!' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'Mismatch!' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome, New Attendee/i)).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated users to login and clears invalid persisted token', async () => {
    setStoredToken('expired-token');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ detail: 'Invalid or expired authentication token.' }, 401)
    );

    renderWithRoutes('/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    });
    expect(getStoredToken()).toBeNull();
  });

  it('enforces role-based route protection', async () => {
    setStoredToken('attendee-token');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        id: 'u3',
        full_name: 'Attendee User',
        email: 'att@example.com',
        role: 'ATTENDEE',
        is_active: true,
        created_at: '2026-12-24T00:00:00Z',
      })
    );

    renderWithRoutes('/admin-check');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    });
  });

  it('renders empty and error states on EventsPage', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ items: [], total: 0, page: 1, page_size: 12, total_pages: 0 }))
      .mockResolvedValueOnce(jsonResponse([]));

    renderWithRoutes('/events');
    await waitFor(() => {
      expect(screen.getByText(/no published events yet/i)).toBeInTheDocument();
    });

    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));

    renderWithRoutes('/events');
    await waitFor(() => {
      expect(screen.getByText(/could not load events/i)).toBeInTheDocument();
    });
  });
});
