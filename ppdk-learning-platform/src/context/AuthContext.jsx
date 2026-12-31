import { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  checkBackendHealth,
  loginStaffWithEmail,
  loginStudentWithPin,
  logoutSession,
  restoreSession,
  updateStoredSessionUser,
} from "../services/authService";
import {
  saveStudentAccessibilitySettings,
  updateMyProfile,
} from "../services/userService";
import { DEFAULT_ACCESSIBILITY_SETTINGS } from "../constants/avatars";
// START - PART ZULAIKHA (MODULE 3: OFFLINE REWARD SYNC)
import { syncPendingRewards } from "../services/rewardService";
// END - PART ZULAIKHA (MODULE 3: OFFLINE REWARD SYNC)

const AuthContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export function getHomePathForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "teacher") return "/teacher";
  return "/dashboard";
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [backendMode, setBackendMode] = useState("checking"); // 'checking' | 'supabase' | 'demo' | 'offline'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([checkBackendHealth(), restoreSession()])
      .then(([health, restored]) => {
        if (!active) return;
        setBackendMode(health.mode || "offline");
        setSession(restored);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

    // START - PART ZULAIKHA (MODULE 3: OFFLINE REWARD SYNC)
  // Retry pending rewards when a student session becomes available.
  useEffect(() => {
    if (session?.role === "student") {
      syncPendingRewards();
    }
  }, [session]);
  // END - PART ZULAIKHA (MODULE 3: OFFLINE REWARD SYNC)

  const accessibilitySettings = {
    ...DEFAULT_ACCESSIBILITY_SETTINGS,
    ...(session?.user?.accessibilitySettings || {}),
  };
  const { largeText, highContrast, reduceMotion } = accessibilitySettings;

  // Apply global accessibility classes to document.body so every page adapts
  useEffect(() => {
    document.body.classList.toggle("ppdk-large-text", Boolean(largeText));
    document.body.classList.toggle("ppdk-high-contrast", Boolean(highContrast));
    document.body.classList.toggle("ppdk-reduce-motion", Boolean(reduceMotion));
  }, [largeText, highContrast, reduceMotion]);

  const loginStudent = useCallback(async (studentId, pin) => {
    const nextSession = await loginStudentWithPin(studentId, pin);
    setBackendMode(nextSession.mode || "demo");
    setSession(nextSession);
    return nextSession;
  }, []);

  const loginStaff = useCallback(async (email, password) => {
    const nextSession = await loginStaffWithEmail(email, password);
    setBackendMode(nextSession.mode || "demo");
    setSession(nextSession);
    return nextSession;
  }, []);

  const logout = useCallback(async (reason = "manual") => {
    await logoutSession(reason);
    setSession(null);
  }, []);

  const updateAccessibility = useCallback(
    async (partial) => {
      const merged = {
        ...DEFAULT_ACCESSIBILITY_SETTINGS,
        ...(session?.user?.accessibilitySettings || {}),
        ...partial,
      };
      const result = await saveStudentAccessibilitySettings(session, merged);
      const updatedSession = updateStoredSessionUser((prev) => ({
        ...prev,
        accessibilitySettings: result.settings,
      }));
      if (updatedSession) {
        setSession(updatedSession);
      }
      return result;
    },
    [session]
  );

  const updateStaffProfile = useCallback(async (payload) => {
    const updatedUser = await updateMyProfile(payload);
    const updatedSession = updateStoredSessionUser((prev) => ({
      ...prev,
      ...updatedUser,
      lastLoginAt: prev?.lastLoginAt,
      accessibilitySettings: prev?.accessibilitySettings,
    }));
    if (updatedSession) {
      setSession(updatedSession);
    }
    return updatedUser;
  }, []);

  const value = {
    session,
    user: session?.user || null,
    role: session?.role || null,
    isAuthenticated: Boolean(session?.user),
    loading,
    backendMode,
    isSupabaseConfigured: backendMode === "supabase",
    accessibilitySettings,
    loginStudent,
    loginStaff,
    logout,
    updateAccessibility,
    updateStaffProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return ctx;
}
