// AuthService (Frontend -> Backend /api/auth/*)
// Talks strictly to the Node.js + Express backend API.

import { apiRequest, readStoredSession, writeStoredSession } from "./apiClient";

export async function checkBackendHealth() {
  try {
    return await apiRequest("/health", { skipAuth: true });
  } catch {
    return { status: "offline", mode: "offline" };
  }
}

export async function listStudentAvatars() {
  const data = await apiRequest("/auth/students/avatars", { skipAuth: true });
  return data.students || [];
}

export async function loginStudentWithPin(studentId, pin) {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error("Please enter your 4-number PIN.");
  }

  const data = await apiRequest("/auth/student/login", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ studentId, pin }),
  });

  const session = {
    mode: data.mode,
    token: data.token,
    expiresAt: data.expiresAt,
    role: data.role,
    user: data.user,
  };
  writeStoredSession(session);
  return session;
}

export async function loginStaffWithEmail(email, password) {
  if (!email.trim() || !password) {
    throw new Error("Please enter both email and password.");
  }

  const data = await apiRequest("/auth/staff/login", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ email: email.trim(), password }),
  });

  const session = {
    mode: data.mode,
    token: data.token,
    expiresAt: data.expiresAt,
    role: data.role,
    user: data.user,
  };
  writeStoredSession(session);
  return session;
}

export async function restoreSession() {
  const stored = readStoredSession();
  if (!stored?.token) return null;

  try {
    const data = await apiRequest("/auth/me");
    const refreshed = {
      ...stored,
      mode: data.mode,
      role: data.role,
      user: data.user,
    };
    writeStoredSession(refreshed);
    return refreshed;
  } catch (err) {
    // Only clear session if backend explicitly rejected the token (401/403).
    // If temporarily offline, keep the cached session so kids aren't kicked out!
    if (err.status === 401 || err.status === 403) {
      writeStoredSession(null);
      return null;
    }
    return stored;
  }
}

export async function logoutSession(reason = "manual") {
  try {
    await apiRequest("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  } catch {
    // Always clear local session even if backend is unreachable
  } finally {
    writeStoredSession(null);
  }
}

export function updateStoredSessionUser(updater) {
  const current = readStoredSession();
  if (!current) return null;
  const nextUser =
    typeof updater === "function" ? updater(current.user) : { ...current.user, ...updater };
  const nextSession = { ...current, user: nextUser };
  writeStoredSession(nextSession);
  return nextSession;
}
