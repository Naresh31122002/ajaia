export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(method, url, body) {
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (body instanceof FormData) {
    opts.body = body;
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`/api${url}`, opts);
  } catch {
    throw new ApiError(0, 'Network error. Check your connection and try again.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  users: () => request('GET', '/users'),
  me: () => request('GET', '/auth/me'),
  login: (email) => request('POST', '/auth/login', { email }),
  logout: () => request('POST', '/auth/logout'),

  listDocuments: () => request('GET', '/documents'),
  createDocument: (title) => request('POST', '/documents', title ? { title } : {}),
  getDocument: (id) => request('GET', `/documents/${id}`),
  updateDocument: (id, patch) => request('PATCH', `/documents/${id}`, patch),
  deleteDocument: (id) => request('DELETE', `/documents/${id}`),
  importFile: (file) => {
    const form = new FormData();
    form.append('file', file);
    return request('POST', '/documents/import', form);
  },

  share: (id, email, role) => request('POST', `/documents/${id}/shares`, { email, role }),
  unshare: (id, userId) => request('DELETE', `/documents/${id}/shares/${userId}`),
};
