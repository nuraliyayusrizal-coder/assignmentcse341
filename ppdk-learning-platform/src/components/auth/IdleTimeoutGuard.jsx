import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { playTapSound, speakText } from "../../utils/feedbackAudio";
import "./IdleTimeoutGuard.css";

// Shared classroom tablet protection:
// Logs out automatically after 30 minutes of inactivity, with a 60-second warning first.
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const WARNING_BEFORE_MS = 60 * 1000;

const LAST_ACTIVITY_KEY = "ppdk_last_activity_at";
const ACTIVITY_EVENTS = [
  "mousedown",
  "mousemove",
  "keydown",
  "touchstart",
  "scroll",
  "click",
];

function IdleTimeoutGuard() {
  const { isAuthenticated, logout, accessibilitySettings } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const audioEnabled = accessibilitySettings.audioCues;

  const [warningSecondsLeft, setWarningSecondsLeft] = useState(0);
  const warningShownRef = useRef(false);
  const lastActivityRef = useRef(0);
  const loggingOutRef = useRef(false);

  const performIdleLogout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setWarningSecondsLeft(0);
    warningShownRef.current = false;
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    await logout("idle");
    navigate("/login", { replace: true, state: { reason: "idle" } });
    loggingOutRef.current = false;
  }, [logout, navigate]);

  const resetActivity = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
  }, []);

  const handleStayLoggedIn = useCallback(() => {
    playTapSound(audioEnabled);
    warningShownRef.current = false;
    setWarningSecondsLeft(0);
    resetActivity();
  }, [audioEnabled, resetActivity]);

  const handleLogoutNow = useCallback(async () => {
    playTapSound(audioEnabled);
    setWarningSecondsLeft(0);
    warningShownRef.current = false;
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    await logout();
    navigate("/login", { replace: true });
  }, [audioEnabled, logout, navigate]);

  useEffect(() => {
    const isAuthRoute =
      location.pathname === "/login" || location.pathname === "/login/student";

    if (!isAuthenticated || isAuthRoute) {
      return undefined;
    }

    // Initialize activity timestamp on mount / login
    const stored = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
    const now = Date.now();
    lastActivityRef.current = stored > 0 && now - stored < IDLE_TIMEOUT_MS ? stored : now;
    localStorage.setItem(LAST_ACTIVITY_KEY, String(lastActivityRef.current));

    let throttleTimer = null;
    const onActivity = () => {
      // Once the warning popup is open, require an explicit button tap
      if (warningShownRef.current || throttleTimer) return;
      resetActivity();
      throttleTimer = setTimeout(() => {
        throttleTimer = null;
      }, 1000);
    };

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, onActivity, { passive: true });
    });

    // Also sync across tabs (if user interacts in another tab of the same browser)
    const onStorage = (e) => {
      if (e.key === LAST_ACTIVITY_KEY && e.newValue) {
        const ts = Number(e.newValue);
        if (ts > lastActivityRef.current) {
          lastActivityRef.current = ts;
          if (warningShownRef.current) {
            warningShownRef.current = false;
            setWarningSecondsLeft(0);
          }
        }
      }
    };
    window.addEventListener("storage", onStorage);

    const checkInterval = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remainingMs = IDLE_TIMEOUT_MS - elapsed;

      if (remainingMs <= 0) {
        performIdleLogout();
      } else if (remainingMs <= WARNING_BEFORE_MS) {
        const secs = Math.max(1, Math.ceil(remainingMs / 1000));
        if (!warningShownRef.current) {
          warningShownRef.current = true;
          speakText(
            "Are you still there? Tap the button to keep learning.",
            audioEnabled
          );
        }
        setWarningSecondsLeft(secs);
      } else if (warningShownRef.current) {
        warningShownRef.current = false;
        setWarningSecondsLeft(0);
      }
    }, 1000);

    return () => {
      clearInterval(checkInterval);
      if (throttleTimer) clearTimeout(throttleTimer);
      window.removeEventListener("storage", onStorage);
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, onActivity);
      });
    };
  }, [isAuthenticated, location.pathname, audioEnabled, performIdleLogout, resetActivity]);

  if (!isAuthenticated || warningSecondsLeft <= 0) {
    return null;
  }

  return (
    <div className="idle-backdrop" role="dialog" aria-modal="true" aria-labelledby="idle-title">
      <div className="idle-modal">
        <div className="idle-icon" aria-hidden="true">
          ⏰
        </div>
        <h2 id="idle-title">Are you still there?</h2>
        <p className="idle-text">
          You haven&apos;t touched the screen for a while. For safety, you will
          be logged out in{" "}
          <span className="idle-countdown">{warningSecondsLeft}s</span>.
        </p>
        <div className="idle-actions">
          <button
            type="button"
            className="ppdk-primary-btn idle-stay-btn"
            onClick={handleStayLoggedIn}
          >
            Yes, I&apos;m still here!
          </button>
          <button
            type="button"
            className="ppdk-secondary-btn"
            onClick={handleLogoutNow}
          >
            Log Out Now
          </button>
        </div>
      </div>
    </div>
  );
}

export default IdleTimeoutGuard;
