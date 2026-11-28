export const FILE_BASE = "http://localhost:8081";
export const API_BASE = `${FILE_BASE}/api`;

// Turn a stored image path like /uploads/abc.jpg into a full URL
export function imageSrc(url) {
  if (!url) return null;
  return url.startsWith("http") ? url : `${FILE_BASE}${url}`;
}

// Fetch with the logged-in user's JWT attached
export function authFetch(path, user, options = {}) {
  const headers = { ...(options.headers || {}), Authorization: `Bearer ${user.token}` };
  // For file uploads the browser must set the multipart Content-Type itself
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  return fetch(`${API_BASE}${path}`, { ...options, headers });
}