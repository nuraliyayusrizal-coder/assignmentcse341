import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { getHomePathForRole, useAuth } from "../../context/AuthContext";
import { playErrorSound, playSuccessSound, playTapSound } from "../../utils/feedbackAudio";
import mascot from "../../assets/mascot.png";
import "./LoginPage.css";

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginStaff, accessibilitySettings } = useAuth();
  const idleLoggedOut = location.state?.reason === "idle";

  const [mode, setMode] = useState("choose"); // 'choose' | 'staff'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const audioEnabled = accessibilitySettings.audioCues;

  const handleStaffSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const session = await loginStaff(email, password);
      playSuccessSound(audioEnabled);
      navigate(getHomePathForRole(session.role), { replace: true });
    } catch (err) {
      playErrorSound(audioEnabled);
      setError(err.message || "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <div className="auth-brand">
          <img src={mascot} alt="PPDK Buddy" className="auth-brand-img" />
          <div>
            <h2>PPDK Learning World</h2>
            <span>USM Special Needs Learning Platform</span>
          </div>
        </div>
      </div>

      <main className="auth-main">
        {mode === "choose" ? (
          <section className="auth-chooser-card">
            <div className="auth-hero">
              <img src={mascot} alt="Welcome Buddy" className="auth-mascot" />
              <h1>Welcome to PPDK Learning!</h1>
              <p>Who is using this device today?</p>
            </div>

            {idleLoggedOut && (
              <div className="idle-notice-box" role="status">
                ⏰ You were logged out automatically after 30 minutes of inactivity.
              </div>
            )}

            <div className="role-card-grid">
              <Link
                to="/login/student"
                className="role-choice-card student"
                onClick={() => playTapSound(audioEnabled)}
              >
                <span className="role-emoji" aria-hidden="true">
                  🧒
                </span>
                <h2>I am a Student</h2>
                <p>Tap your picture &amp; secret 4 numbers to play and learn!</p>
                <span className="role-cta">Start Picture Login →</span>
              </Link>

              <button
                type="button"
                className="role-choice-card staff"
                onClick={() => {
                  playTapSound(audioEnabled);
                  setShowForgotHelp(false);
                  setMode("staff");
                }}
              >
                <span className="role-emoji" aria-hidden="true">
                  👩‍🏫
                </span>
                <h2>Teacher / Admin</h2>
                <p>Sign in with your email and password to manage &amp; monitor.</p>
                <span className="role-cta">Staff Login →</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="staff-login-card">
            <button
              type="button"
              className="auth-back-link"
              onClick={() => {
                playTapSound(audioEnabled);
                setError("");
                setShowForgotHelp(false);
                setMode("choose");
              }}
            >
              ← Back to Role Selection
            </button>

            <div className="staff-login-header">
              <span className="role-emoji small" aria-hidden="true">
                🔐
              </span>
              <h1>Teacher &amp; Admin Login</h1>
              <p>Use your registered PPDK email and password.</p>
            </div>

            <form className="auth-form" onSubmit={handleStaffSubmit}>
              <label className="auth-label" htmlFor="staff-email">
                Email Address
              </label>
              <input
                id="staff-email"
                type="email"
                className="auth-input"
                placeholder="teacher@ppdk-usm.my"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />

              <label className="auth-label" htmlFor="staff-password">
                Password
              </label>
              <div className="password-field">
                <input
                  id="staff-password"
                  type={showPassword ? "text" : "password"}
                  className="auth-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              {error && (
                <div className="auth-error-box" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="ppdk-primary-btn full"
                disabled={submitting}
              >
                {submitting ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className="forgot-pw-area">
              <button
                type="button"
                className="forgot-pw-link"
                onClick={() => setShowForgotHelp((prev) => !prev)}
              >
                Forgot password?
              </button>
              {showForgotHelp && (
                <p className="forgot-pw-note" role="status">
                  Please contact a PPDK Administrator to reset your password.
                </p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default LoginPage;
