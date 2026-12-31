// Shared HTTP client for calling the PPDK Node.js + Express Backend API.
// Automatically attaches the Bearer session token and turns network/API errors
// into clear messages so frontend vs backend issues are easy to debug.

const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
const TOKEN_STORAGE_KEY = "ppdk_active_session_v1";

export function readStoredSession() {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() < Date.now()) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredSession(session) {
  if (!session) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return;
  }
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(session));
}

export async function apiRequest(path, options = {}) {
  const session = readStoredSession();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (session?.token && !options.skipAuth) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  let response;
  try {
    // Disable caching to always retrieve the latest API response
response = await fetch(`${API_BASE}${path}`, {
  ...options,
  headers,
  cache: "no-store",
});
  } catch {
    const message =
      typeof navigator !== "undefined" && !navigator.onLine
        ? "No internet connection. Please check your connection and try again."
        : "Unable to connect to the server right now. Please try again later.";
    throw new Error(message);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.error || `Request failed (${response.status} ${response.statusText})`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
