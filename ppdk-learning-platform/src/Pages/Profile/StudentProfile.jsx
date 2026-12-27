import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getHomePathForRole, useAuth } from "../../context/AuthContext";
import { getAvatarMeta } from "../../constants/avatars";
import { playSuccessSound, playTapSound } from "../../utils/feedbackAudio";
import "./StudentProfile.css";

function StudentProfile() {
  const navigate = useNavigate();
  const { user, role, accessibilitySettings, updateAccessibility, logout } = useAuth();
  const [statusMessage, setStatusMessage] = useState("");
  const [savingKey, setSavingKey] = useState("");

  const avatar = role === "student" ? getAvatarMeta(user?.avatarKey) : null;

  const handleToggle = async (key) => {
    setSavingKey(key);
    setStatusMessage("");
    const nextValue = !accessibilitySettings[key];
    playTapSound(key === "audioCues" ? nextValue : accessibilitySettings.audioCues);

    const result = await updateAccessibility({ [key]: nextValue });
    setSavingKey("");
    setStatusMessage(
      result.synced
        ? "Saved your preference!"
        : "Saved on this tablet (will sync when online)."
    );
    if (key === "audioCues" ? nextValue : accessibilitySettings.audioCues) {
      playSuccessSound(true);
    }
  };

  const handleLogout = async () => {
    playTapSound(accessibilitySettings.audioCues);
    await logout();
    navigate("/login", { replace: true });
  };

  const toggles = [
    {
      key: "largeText",
      icon: "🔤",
      title: "Bigger Text",
      desc: "Makes words larger and easier to read.",
    },
    {
      key: "highContrast",
      icon: "🌓",
      title: "High Contrast Mode",
      desc: "Stronger borders and darker text for clarity.",
    },
    {
      key: "audioCues",
      icon: "🔊",
      title: "Sound & Voice Help",
      desc: "Plays gentle sounds and reads instructions aloud.",
    },
    {
      key: "reduceMotion",
      icon: "🐢",
      title: "Calm Screen (Less Motion)",
      desc: "Reduces animations for sensory comfort.",
    },
  ];

  return (
    <div className="profile-page">
      <header className="profile-topbar">
        <button
          type="button"
          className="back-button pic-back-btn"
          onClick={() => navigate(getHomePathForRole(role))}
        >
          ← Back
        </button>
      </header>

      <main className="profile-grid">
        <section className="profile-card">
          <div
            className="profile-avatar-circle"
            style={{ backgroundColor: avatar ? avatar.bg : "#e4d9ff" }}
          >
            <span aria-hidden="true">
              {avatar ? avatar.emoji : role === "admin" ? "🛡️" : "👩‍🏫"}
            </span>
          </div>
          <h1>{user?.name}</h1>
          <span className="role-pill">{role}</span>

          <dl className="profile-details">
            <div>
              <dt>{role === "student" ? "Student ID" : "Staff ID"}</dt>
              <dd>{user?.studentCode || user?.staffCode || "—"}</dd>
            </div>
            {role === "student" ? (
              <>
                <div>
                  <dt>Support Needs</dt>
                  <dd>{user?.specialNeedType || "General Learning Support"}</dd>
                </div>
                <div>
                  <dt>Learning Preference</dt>
                  <dd>{user?.learningPreference || "Visual & Audio"}</dd>
                </div>
              </>
            ) : (
              <div>
                <dt>Email</dt>
                <dd>{user?.email || "—"}</dd>
              </div>
            )}
          </dl>

          <button
            type="button"
            className="logout-btn"
            onClick={handleLogout}
          >
            Log Out
          </button>
        </section>

        <section className="profile-card accessibility-card">
          <h2>Accessibility Settings</h2>
          <p className="profile-sub">
            Adjust the screen to make learning comfortable.
          </p>

          <div className="toggle-list">
            {toggles.map((item) => {
              const enabled = Boolean(accessibilitySettings[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  disabled={savingKey === item.key}
                  className={`toggle-row ${enabled ? "on" : ""}`}
                  onClick={() => handleToggle(item.key)}
                >
                  <div className="toggle-info">
                    <span className="toggle-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <span>{item.desc}</span>
                    </div>
                  </div>
                  <span className="toggle-pill">{enabled ? "ON" : "OFF"}</span>
                </button>
              );
            })}
          </div>

          {statusMessage && (
            <div className="profile-saved-note" role="status">
              ✓ {statusMessage}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default StudentProfile;
