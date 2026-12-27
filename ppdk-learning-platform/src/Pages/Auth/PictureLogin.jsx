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

  const handleSelectStudent = (student) => {
    playTapSound(audioEnabled);
    speakText(`Hello ${student.name}! Please tap your 4 numbers.`, audioEnabled);
    setSelectedStudent(student);
    setPin("");
    setError("");
  };

  const handleVerifyPin = async (enteredPin) => {
    if (!selectedStudent || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await loginStudent(selectedStudent.id, enteredPin);
      playSuccessSound(audioEnabled);
      speakText(`Welcome back, ${selectedStudent.name}!`, audioEnabled);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      playErrorSound(audioEnabled);
      speakText("Oops! Try your numbers again.", audioEnabled);
      setError(err.message || "Wrong PIN. Please try again.");
      setPin("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigit = (digit) => {
    if (submitting || pin.length >= 4) return;
    playTapSound(audioEnabled);
    const nextPin = pin + digit;
    setPin(nextPin);
    setError("");
    if (nextPin.length === 4) {
      handleVerifyPin(nextPin);
    }
  };

  const handleBackspace = () => {
    if (submitting || pin.length === 0) return;
    playTapSound(audioEnabled);
    setPin((prev) => prev.slice(0, -1));
    setError("");
  };

  const handleClear = () => {
    if (submitting) return;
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
                  `Hello ${selectedStudent.name}! Tap your 4 secret numbers to start learning.`,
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

            {error && (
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
                  disabled={submitting}
                  onClick={() => handleDigit(digit)}
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                className="pin-key action clear"
                disabled={submitting || pin.length === 0}
                onClick={handleClear}
              >
                Clear
              </button>
              <button
                type="button"
                className="pin-key"
                disabled={submitting}
                onClick={() => handleDigit("0")}
              >
                0
              </button>
              <button
                type="button"
                className="pin-key action"
                disabled={submitting || pin.length === 0}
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
