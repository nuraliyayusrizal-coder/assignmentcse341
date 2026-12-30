import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listStudentAvatars } from "../../services/authService";
import { useAuth } from "../../context/AuthContext";
import { getAvatarMeta } from "../../constants/avatars";
import {
  playErrorSound,
  playSuccessSound,
  playTapSound,
  speakText,
} from "../../utils/feedbackAudio";
import "./PictureLogin.css";

const PIN_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

function PictureLogin() {
  const navigate = useNavigate();
  const { loginStudent, accessibilitySettings } = useAuth();
  const audioEnabled = accessibilitySettings.audioCues;

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Per-student lockout countdown in seconds (synced with server HTTP 429)
  const [lockoutMap, setLockoutMap] = useState({});

  const lockoutSecondsLeft = selectedStudent
    ? lockoutMap[selectedStudent.id] || 0
    : 0;
  const isLocked = lockoutSecondsLeft > 0;
  const hasAnyLockout = Object.values(lockoutMap).some((sec) => sec > 0);

  useEffect(() => {
    let active = true;
    listStudentAvatars()
      .then((list) => {
        if (active) setStudents(list);
      })
      .catch((err) => {
        if (active) setLoadError(err.message || "Could not load student list.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Tick every second while any student is in cooldown
  useEffect(() => {
    if (!hasAnyLockout) return undefined;
    const timer = setInterval(() => {
      setLockoutMap((prev) => {
        const next = {};
        let changed = false;
        for (const [id, sec] of Object.entries(prev)) {
          if (sec > 1) {
            next[id] = sec - 1;
            changed = true;
          } else if (sec === 1) {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [hasAnyLockout]);

  const handleSelectStudent = (student) => {
    playTapSound(audioEnabled);
    const secondsLeft = lockoutMap[student.id] || 0;
    if (secondsLeft > 0) {
      speakText(
        `Let's take a short break. Please wait ${secondsLeft} seconds.`,
        audioEnabled
      );
    } else {
      speakText(`Hello ${student.name}! Please tap your 4 numbers.`, audioEnabled);
    }
    setSelectedStudent(student);
    setPin("");
    setError("");
  };

  const handleVerifyPin = async (enteredPin) => {
    if (!selectedStudent || submitting || isLocked) return;
    setSubmitting(true);
    setError("");
    try {
      await loginStudent(selectedStudent.id, enteredPin);
      playSuccessSound(audioEnabled);
      speakText(`Welcome back, ${selectedStudent.name}!`, audioEnabled);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      playErrorSound(audioEnabled);
      const retrySec = Number(err.data?.retryAfterSeconds || 0);
      const serverLocked = Boolean(err.status === 429 || err.data?.locked);

      if (serverLocked && retrySec > 0) {
        setLockoutMap((prev) => ({ ...prev, [selectedStudent.id]: retrySec }));
        setError("");
        speakText(
          `Oops! Too many wrong tries. Let's take a ${retrySec} second break.`,
          audioEnabled
        );
      } else {
        const msg = err.message || "Wrong PIN. Please try again.";
        speakText(msg, audioEnabled);
        setError(msg);
      }
      setPin("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigit = (digit) => {
    if (submitting || isLocked || pin.length >= 4) return;
    playTapSound(audioEnabled);
    const nextPin = pin + digit;
    setPin(nextPin);
    setError("");
    if (nextPin.length === 4) {
      handleVerifyPin(nextPin);
    }
  };

  const handleBackspace = () => {
    if (submitting || isLocked || pin.length === 0) return;
    playTapSound(audioEnabled);
    setPin((prev) => prev.slice(0, -1));
    setError("");
  };

  const handleClear = () => {
    if (submitting || isLocked) return;
    playTapSound(audioEnabled);
    setPin("");
    setError("");
  };

  const selectedAvatar = selectedStudent
    ? getAvatarMeta(selectedStudent.avatarKey)
    : null;

  return (
    <div className="pic-login-page">
      <header className="pic-topbar">
        <button
          type="button"
          className="back-button pic-back-btn"
          onClick={() => {
            playTapSound(audioEnabled);
            if (selectedStudent) {
              setSelectedStudent(null);
              setPin("");
              setError("");
            } else {
              navigate("/login");
            }
          }}
        >
          {selectedStudent ? "← Choose Another Picture" : "← Back"}
        </button>
      </header>

      <main className="pic-main">
        {!selectedStudent ? (
          <section className="pic-card">
            <h1>Tap Your Picture!</h1>
            <p className="pic-subtitle">
              Find your friend avatar to enter PPDK Learning World.
            </p>

            {loading ? (
              <div className="pic-empty">Loading friendly avatars...</div>
            ) : loadError ? (
              <div className="auth-error-box" role="alert">
                {loadError}
              </div>
            ) : students.length === 0 ? (
              <div className="pic-empty">
                No student accounts yet. Please ask your teacher or admin to add
                your profile.
              </div>
            ) : (
              <div className="avatar-grid">
                {students.map((student) => {
                  const avatar = getAvatarMeta(student.avatarKey);
                  return (
                    <button
                      key={student.id}
                      type="button"
                      className="avatar-tile"
                      style={{ backgroundColor: avatar.bg }}
                      onClick={() => handleSelectStudent(student)}
                    >
                      <span className="avatar-tile-emoji" aria-hidden="true">
                        {avatar.emoji}
                      </span>
                      <span className="avatar-tile-name">{student.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="pin-card">
            <div
              className="pin-avatar-badge"
              style={{ backgroundColor: selectedAvatar.bg }}
            >
              <span aria-hidden="true">{selectedAvatar.emoji}</span>
            </div>
            <h1>Hello, {selectedStudent.name}!</h1>
            <p className="pic-subtitle">Tap your 4 secret numbers</p>

            <button
              type="button"
              className="speak-btn"
              onClick={() =>
                speakText(
                  isLocked
                    ? `Let's take a short break. Please wait ${lockoutSecondsLeft} seconds.`
                    : `Hello ${selectedStudent.name}! Tap your 4 secret numbers to start learning.`,
                  true
                )
              }
            >
              🔊 Hear Instructions
            </button>

            <div className="pin-dots" aria-label={`Entered ${pin.length} of 4 digits`}>
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`pin-dot ${idx < pin.length ? "filled" : ""}`}
                />
              ))}
            </div>

            {isLocked && (
              <div className="pin-lockout-box" role="alert">
                <span className="lockout-icon" aria-hidden="true">
                  ⏳
                </span>
                <div>
                  <strong>Let&apos;s take a short break!</strong>
                  <p>
                    Too many wrong tries. Try again in{" "}
                    <span className="lockout-timer">{lockoutSecondsLeft}s</span>
                  </p>
                </div>
              </div>
            )}

            {!isLocked && error && (
              <div className="auth-error-box pin-error" role="alert">
                {error}
              </div>
            )}

            <div className="pin-pad">
              {PIN_DIGITS.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  className="pin-key"
                  disabled={submitting || isLocked}
                  onClick={() => handleDigit(digit)}
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                className="pin-key action clear"
                disabled={submitting || isLocked || pin.length === 0}
                onClick={handleClear}
              >
                Clear
              </button>
              <button
                type="button"
                className="pin-key"
                disabled={submitting || isLocked}
                onClick={() => handleDigit("0")}
              >
                0
              </button>
              <button
                type="button"
                className="pin-key action"
                disabled={submitting || isLocked || pin.length === 0}
                onClick={handleBackspace}
                aria-label="Delete last number"
              >
                ⌫
              </button>
            </div>

            {submitting && <p className="pic-subtitle">Opening your dashboard...</p>}
          </section>
        )}
      </main>
    </div>
  );
}

export default PictureLogin;
