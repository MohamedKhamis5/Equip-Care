const API_BASE = '/api';

export function getStoredToken(): string | null {
  return localStorage.getItem('equipcare_token') || sessionStorage.getItem('equipcare_token');
}

export function setStoredToken(token: string, remember = true) {
  if (remember) {
    localStorage.setItem('equipcare_token', token);
    sessionStorage.removeItem('equipcare_token');
  } else {
    sessionStorage.setItem('equipcare_token', token);
    localStorage.removeItem('equipcare_token');
  }
}

export function clearStoredToken() {
  localStorage.removeItem('equipcare_token');
  sessionStorage.removeItem('equipcare_token');
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json errors
    }
    if (res.status === 401 && !endpoint.startsWith('/auth/login')) {
      clearStoredToken();
    }
    throw new Error(message);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res as unknown as T;
}

export const api = {
  get: <T>(url: string) => request<T>(url, { method: 'GET' }),
  post: <T>(url: string, body?: unknown) =>
    request<T>(url, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
    }),
  put: <T>(url: string, body?: unknown) =>
    request<T>(url, {
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
    }),
  patch: <T>(url: string, body?: unknown) =>
    request<T>(url, {
      method: 'PATCH',
      body: JSON.stringify(body ?? {}),
    }),
  delete: <T>(url: string) => request<T>(url, { method: 'DELETE' }),
  downloadUrl: (path: string) => {
    const token = getStoredToken();
    const sep = path.includes('?') ? '&' : '?';
    return `${API_BASE}${path}${token ? `${sep}token=${encodeURIComponent(token)}` : ''}`;
  },
};
