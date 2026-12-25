const TOKEN_STORAGE_KEY = 'gatherly_access_token';
const DEFAULT_API_BASE_URL = 'http://localhost:8000/api/v1';

/**
 * Resolve the centralized API base URL from Vite env configuration.
 * Trailing slashes are stripped so endpoint paths concatenate predictably.
 */
export function getApiBaseUrl() {
  const configured = import.meta.env?.VITE_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  if (import.meta.env?.PROD) {
    throw new ApiError(
      'API base URL is not configured. Set VITE_API_BASE_URL for this deployment.',
      { status: 0, code: 'CONFIG_ERROR' }
    );
  }
  return DEFAULT_API_BASE_URL;
}

/**
 * Normalized API error without exposing raw backend stack traces.
 */
export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Token persistence helpers using localStorage.
 *
 * Note: localStorage matches the existing FastAPI Bearer JWT contract
 * (no backend cookie session endpoint exists). It does NOT protect against XSS;
 * ensure strict output escaping and avoid unsafe HTML injection.
 */
export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage quota or privacy-mode failures silently.
  }
}

export function clearStoredToken() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access failures silently.
  }
}

function extractErrorMessage(payload, status) {
  if (payload && typeof payload === 'object') {
    if (typeof payload.detail === 'string' && payload.detail.trim()) {
      return payload.detail;
    }
    if (Array.isArray(payload.detail) && payload.detail.length > 0) {
      const first = payload.detail[0];
      if (first && typeof first.msg === 'string') {
        return first.msg.replace(/^Value error,\s*/i, '');
      }
    }
  }
  if (status === 401) return 'Authentication required. Please sign in again.';
  if (status === 403) return 'You do not have permission to perform this action.';
  if (status === 404) return 'The requested resource could not be found.';
  if (status >= 500) return 'Something went wrong on the server. Please try again later.';
  return 'Request failed. Please check your input and try again.';
}

export async function apiRequest(
  path,
  { method = 'GET', body, token = null, auth = false, signal } = {}
) {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = { Accept: 'application/json' };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const effectiveToken = token ?? (auth ? getStoredToken() : null);
  if (effectiveToken) {
    headers.Authorization = `Bearer ${effectiveToken}`;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('Unable to reach the server. Please check your connection.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  if (response.status === 204) {
    return null;
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(extractErrorMessage(payload, response.status), {
      status: response.status,
      details: payload?.detail ?? null,
    });
  }

  return payload;
}

export const authApi = {
  register({ full_name, email, password }) {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: { full_name, email, password },
    });
  },

  login({ email, password }) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
  },

  me(token) {
    return apiRequest('/auth/me', {
      method: 'GET',
      token,
      auth: true,
    });
  },
};

export const eventsApi = {
  list(params = {}, { signal } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    });
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiRequest(`/events/${suffix}`, { signal });
  },

  listUpcoming({ page = 1, page_size = 6, signal } = {}) {
    return apiRequest(`/events/upcoming?page=${page}&page_size=${page_size}`, { signal });
  },

  listPopular({ page = 1, page_size = 6, signal } = {}) {
    return apiRequest(`/events/popular?page=${page}&page_size=${page_size}`, { signal });
  },

  getById(eventId, { signal, auth = true } = {}) {
    return apiRequest(`/events/${encodeURIComponent(eventId)}`, { signal, auth });
  },

  getAvailability(eventId, { signal } = {}) {
    return apiRequest(`/events/${encodeURIComponent(eventId)}/availability`, { signal });
  },

  listCategories({ signal } = {}) {
    return apiRequest('/categories/', { signal });
  },

  listManaged(params = {}, { signal } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    });
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiRequest(`/events/manage${suffix}`, { auth: true, signal });
  },

  getManageAnalytics({ signal } = {}) {
    return apiRequest('/events/manage/analytics', { auth: true, signal });
  },

  createCategory(payload) {
    return apiRequest('/categories/', {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  updateCategory(categoryId, payload) {
    return apiRequest(`/categories/${encodeURIComponent(categoryId)}`, {
      method: 'PATCH',
      body: payload,
      auth: true,
    });
  },

  deleteCategory(categoryId) {
    return apiRequest(`/categories/${encodeURIComponent(categoryId)}`, {
      method: 'DELETE',
      auth: true,
    });
  },

  create(payload) {
    return apiRequest('/events/', {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  update(eventId, payload) {
    return apiRequest(`/events/${encodeURIComponent(eventId)}`, {
      method: 'PATCH',
      body: payload,
      auth: true,
    });
  },

  remove(eventId) {
    return apiRequest(`/events/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
      auth: true,
    });
  },

  publish(eventId) {
    return apiRequest(`/events/${encodeURIComponent(eventId)}/publish`, {
      method: 'POST',
      auth: true,
    });
  },

  cancel(eventId) {
    return apiRequest(`/events/${encodeURIComponent(eventId)}/cancel`, {
      method: 'POST',
      auth: true,
    });
  },

  addImage(eventId, payload) {
    return apiRequest(`/events/${encodeURIComponent(eventId)}/images`, {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  updateImage(eventId, imageId, payload) {
    return apiRequest(
      `/events/${encodeURIComponent(eventId)}/images/${encodeURIComponent(imageId)}`,
      {
        method: 'PATCH',
        body: payload,
        auth: true,
      }
    );
  },

  deleteImage(eventId, imageId) {
    return apiRequest(
      `/events/${encodeURIComponent(eventId)}/images/${encodeURIComponent(imageId)}`,
      {
        method: 'DELETE',
        auth: true,
      }
    );
  },
};

export const registrationsApi = {
  registerForEvent(eventId) {
    return apiRequest('/registrations/', {
      method: 'POST',
      body: { event_id: eventId },
      auth: true,
    });
  },

  cancelRegistration(registrationId) {
    return apiRequest(`/registrations/${encodeURIComponent(registrationId)}/cancel`, {
      method: 'POST',
      auth: true,
    });
  },

  getMyRegistrations(params = {}, { signal } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    });
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiRequest(`/registrations/my${suffix}`, { auth: true, signal });
  },

  getRegistration(registrationId, { signal } = {}) {
    return apiRequest(`/registrations/${encodeURIComponent(registrationId)}`, {
      auth: true,
      signal,
    });
  },

  getEventRegistrations(eventId, params = {}, { signal } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    });
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiRequest(`/events/${encodeURIComponent(eventId)}/registrations${suffix}`, {
      auth: true,
      signal,
    });
  },
};

export const adminApi = {
  getDashboard({ signal } = {}) {
    return apiRequest('/admin/dashboard', { auth: true, signal });
  },

  listUsers(params = {}, { signal } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    });
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiRequest(`/admin/users${suffix}`, { auth: true, signal });
  },

  updateUser(userId, payload) {
    return apiRequest(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: payload,
      auth: true,
    });
  },

  listRegistrations(params = {}, { signal } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    });
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiRequest(`/admin/registrations${suffix}`, { auth: true, signal });
  },
};
