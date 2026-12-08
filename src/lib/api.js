// Small wrapper around /api/npi. Every call sends the saved password.

const API = '/api/npi';
export const PASS_KEY = 'npi_pass';
export const ROLE_KEY = 'npi_role';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(action, opts = {}) {
  const { method = 'GET', body, params = {} } = opts;
  const url = new URL(API, window.location.origin);
  url.searchParams.set('action', action);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  }

  const headers = { 'X-NPI-Pass': opts.pass ?? sessionStorage.getItem(PASS_KEY) ?? '' };
  const init = { method, headers };
  if (body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url.toString(), init);
  } catch {
    throw new ApiError('Could not reach the server. Check the internet connection and try again.', 0);
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const fallback =
      res.status === 401
        ? 'Wrong password'
        : res.status === 403
          ? 'This login can only view, not change things.'
          : `Something went wrong (${res.status})`;
    throw new ApiError(err.error || fallback, res.status);
  }
  return res.json();
}

/** Read a File as base64 (no data: prefix). */
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}
