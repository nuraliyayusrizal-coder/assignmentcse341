import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getHomePathForRole, useAuth } from "../../context/AuthContext";
import { changeMyPassword } from "../../services/userService";
import { getAvatarMeta } from "../../constants/avatars";
import { playSuccessSound, playTapSound } from "../../utils/feedbackAudio";
import "./StudentProfile.css";

function formatShortDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

const ROLE_PERMISSIONS = {
  teacher: [
    { allowed: true, text: "View student roster & support needs" },
    { allowed: true, text: "Preview student learning activities" },
    { allowed: true, text: "Update own profile & change password" },
    { allowed: false, text: "Create, edit, or delete user accounts" },
    { allowed: false, text: "View system login activity logs" },
  ],
  admin: [
    { allowed: true, text: "Manage all student accounts & reset PINs" },
    { allowed: true, text: "Manage teacher & admin accounts & reset passwords" },
    { allowed: true, text: "View & filter system login activity logs" },
    { allowed: true, text: "Access Teacher View & preview activities" },
    { allowed: true, text: "Update own profile & change password" },
  ],
};

function StudentProfile() {
  const navigate = useNavigate();
  const {
    user,
    role,
    accessibilitySettings,
    updateAccessibility,
    updateStaffProfile,
    logout,
  } = useAuth();

  // Student accessibility state
  const [statusMessage, setStatusMessage] = useState("");
  const [savingKey, setSavingKey] = useState("");

  // Staff Profile Details state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [unit, setUnit] = useState(user?.unit || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: "", text: "" });

  // Staff Change Password state
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwFeedback, setPwFeedback] = useState({ type: "", text: "" });

  const isStudent = role === "student";
  const avatar = isStudent ? getAvatarMeta(user?.avatarKey) : null;
  const permissions = ROLE_PERMISSIONS[role] || [];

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

  const handleStartEditProfile = () => {
    setDisplayName(user?.displayName || "");
    setPhone(user?.phone || "");
    setUnit(user?.unit || "");
    setBio(user?.bio || "");
    setProfileFeedback({ type: "", text: "" });
    setIsEditingProfile(true);
  };

  const handleCancelEditProfile = () => {
    setDisplayName(user?.displayName || "");
    setPhone(user?.phone || "");
    setUnit(user?.unit || "");
    setBio(user?.bio || "");
    setProfileFeedback({ type: "", text: "" });
    setIsEditingProfile(false);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileFeedback({ type: "", text: "" });
    try {
      await updateStaffProfile({ displayName, phone, unit, bio });
      setProfileFeedback({ type: "success", text: "Profile updated!" });
      setIsEditingProfile(false);
    } catch (err) {
      setProfileFeedback({
        type: "error",
        text: err.message || "Could not update profile.",
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleCancelPassword = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowPasswords(false);
    setPwFeedback({ type: "", text: "" });
    setIsChangingPassword(false);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwFeedback({ type: "", text: "" });

    if (newPassword.length < 8) {
      setPwFeedback({
        type: "error",
        text: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({
        type: "error",
        text: "New password and confirm password do not match.",
      });
      return;
    }

    setPwSaving(true);
    try {
      await changeMyPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswords(false);
      setIsChangingPassword(false);
      setPwFeedback({ type: "success", text: "Password changed successfully!" });
    } catch (err) {
      setPwFeedback({
        type: "error",
        text: err.message || "Could not change password.",
      });
    } finally {
      setPwSaving(false);
    }
  };

  const handleLogout = async () => {
    if (isStudent) {
      playTapSound(accessibilitySettings.audioCues);
    }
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
          <h1>{user?.displayName || user?.name}</h1>
          <div className="profile-badge-row">
            <span className="role-pill">{role}</span>
            {!isStudent && (
              <span
                className={`status-pill ${user?.isActive === false ? "inactive" : "active"}`}
              >
                {user?.isActive === false ? "Inactive" : "Active"}
              </span>
            )}
          </div>

          <dl className="profile-details">
            {!isStudent && user?.displayName && (
              <div>
                <dt>Full Name</dt>
                <dd>{user?.name}</dd>
              </div>
            )}
            <div>
              <dt>{isStudent ? "Student ID" : "Staff ID"}</dt>
              <dd>{user?.studentCode || user?.staffCode || "—"}</dd>
            </div>
            {isStudent ? (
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
              <>
                <div>
                  <dt>Email</dt>
                  <dd>{user?.email || "—"}</dd>
                </div>
                <div>
                  <dt>Serving Since</dt>
                  <dd>{formatShortDate(user?.createdAt)}</dd>
                </div>
                <div>
                  <dt>Last Login</dt>
                  <dd>{formatDateTime(user?.lastLoginAt)}</dd>
                </div>
              </>
            )}
          </dl>

          <button type="button" className="logout-btn" onClick={handleLogout}>
            Log Out
          </button>
        </section>

        {isStudent ? (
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
        ) : (
          <div className="staff-profile-stack">
            <section className="profile-card staff-form-card">
              <div className="section-head-row">
                <div>
                  <h2>Profile Details</h2>
                  <p className="profile-sub no-gap">
                    Your contact info and specialization at PPDK USM.
                  </p>
                </div>
                {!isEditingProfile && (
                  <button
                    type="button"
                    className="ppdk-secondary-btn"
                    onClick={handleStartEditProfile}
                  >
                    Edit Profile
                  </button>
                )}
              </div>

              {!isEditingProfile ? (
                <>
                  <div className="info-view-grid">
                    <div className="info-view-item">
                      <span className="info-label">Display Name</span>
                      <span className={`info-value ${!user?.displayName ? "muted" : ""}`}>
                        {user?.displayName || "Not set"}
                      </span>
                    </div>
                    <div className="info-view-item">
                      <span className="info-label">Phone Number</span>
                      <span className={`info-value ${!user?.phone ? "muted" : ""}`}>
                        {user?.phone || "Not added yet"}
                      </span>
                    </div>
                    <div className="info-view-item full">
                      <span className="info-label">Unit / Class</span>
                      <span className={`info-value ${!user?.unit ? "muted" : ""}`}>
                        {user?.unit || "Not added yet"}
                      </span>
                    </div>
                    <div className="info-view-item full">
                      <span className="info-label">Short Bio / Specialization</span>
                      <span className={`info-value ${!user?.bio ? "muted" : ""}`}>
                        {user?.bio || "Not added yet"}
                      </span>
                    </div>
                  </div>

                  {profileFeedback.text && (
                    <div
                      className={
                        profileFeedback.type === "error"
                          ? "auth-error-box"
                          : "profile-saved-note"
                      }
                      role={profileFeedback.type === "error" ? "alert" : "status"}
                    >
                      {profileFeedback.type === "success" ? "✓ " : ""}
                      {profileFeedback.text}
                    </div>
                  )}
                </>
              ) : (
                <form className="auth-form edit-form-gap" onSubmit={handleSaveProfile}>
                  <div className="form-two-col">
                    <div>
                      <label className="auth-label" htmlFor="profile-display-name">
                        Display Name
                      </label>
                      <input
                        id="profile-display-name"
                        type="text"
                        className="auth-input"
                        maxLength={60}
                        placeholder={
                          role === "admin" ? "e.g. PPDK Admin" : "e.g. Cikgu Nurul"
                        }
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="auth-label" htmlFor="profile-phone">
                        Phone Number
                      </label>
                      <input
                        id="profile-phone"
                        type="tel"
                        className="auth-input"
                        maxLength={30}
                        placeholder="e.g. 012-345 6789"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="auth-label" htmlFor="profile-unit">
                      Unit / Class
                    </label>
                    <input
                      id="profile-unit"
                      type="text"
                      className="auth-input"
                      maxLength={80}
                      placeholder="e.g. Class A – Early Intervention"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="auth-label" htmlFor="profile-bio">
                      Short Bio / Specialization
                    </label>
                    <textarea
                      id="profile-bio"
                      className="auth-input profile-textarea"
                      rows={3}
                      maxLength={280}
                      placeholder="e.g. Focuses on Autism Spectrum & Audio-Guided Literacy"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                    />
                  </div>

                  {profileFeedback.text && (
                    <div
                      className={
                        profileFeedback.type === "error"
                          ? "auth-error-box"
                          : "profile-saved-note compact"
                      }
                      role={profileFeedback.type === "error" ? "alert" : "status"}
                    >
                      {profileFeedback.type === "success" ? "✓ " : ""}
                      {profileFeedback.text}
                    </div>
                  )}

                  <div className="profile-form-actions">
                    <button
                      type="button"
                      className="ppdk-secondary-btn"
                      onClick={handleCancelEditProfile}
                      disabled={profileSaving}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="ppdk-primary-btn"
                      disabled={profileSaving}
                    >
                      {profileSaving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </form>
              )}
            </section>

            <section className="profile-card staff-form-card">
              <h2>Role &amp; Permissions</h2>
              <p className="profile-sub">
                What your <strong>{role}</strong> account can access on PPDK Learning World.
              </p>

              <ul className="permissions-list">
                {permissions.map((perm) => (
                  <li
                    key={perm.text}
                    className={`permission-item ${perm.allowed ? "allowed" : "restricted"}`}
                  >
                    <span className="perm-icon" aria-hidden="true">
                      {perm.allowed ? "✅" : "🔒"}
                    </span>
                    <span>{perm.text}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="profile-card staff-form-card">
              <div className="section-head-row">
                <div>
                  <h2>Password &amp; Security</h2>
                  <p className="profile-sub no-gap">
                    Change your login password anytime using your current password.
                  </p>
                </div>
                {!isChangingPassword ? (
                  <button
                    type="button"
                    className="ppdk-secondary-btn"
                    onClick={() => {
                      setPwFeedback({ type: "", text: "" });
                      setIsChangingPassword(true);
                    }}
                  >
                    Change Password
                  </button>
                ) : (
                  <button
                    type="button"
                    className="row-btn"
                    onClick={() => setShowPasswords((prev) => !prev)}
                  >
                    {showPasswords ? "Hide" : "Show"}
                  </button>
                )}
              </div>

              {!isChangingPassword && pwFeedback.text && (
                <div
                  className={
                    pwFeedback.type === "error"
                      ? "auth-error-box"
                      : "profile-saved-note"
                  }
                  role={pwFeedback.type === "error" ? "alert" : "status"}
                >
                  {pwFeedback.type === "success" ? "✓ " : ""}
                  {pwFeedback.text}
                </div>
              )}

              {isChangingPassword && (
                <form className="auth-form edit-form-gap" onSubmit={handleChangePassword}>
                  <label className="auth-label" htmlFor="current-pw">
                    Current Password
                  </label>
                  <input
                    id="current-pw"
                    type={showPasswords ? "text" : "password"}
                    className="auth-input"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />

                  <div className="form-two-col">
                    <div>
                      <label className="auth-label" htmlFor="new-pw">
                        New Password (min 8 chars)
                      </label>
                      <input
                        id="new-pw"
                        type={showPasswords ? "text" : "password"}
                        className="auth-input"
                        autoComplete="new-password"
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="auth-label" htmlFor="confirm-pw">
                        Confirm New Password
                      </label>
                      <input
                        id="confirm-pw"
                        type={showPasswords ? "text" : "password"}
                        className="auth-input"
                        autoComplete="new-password"
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {pwFeedback.text && (
                    <div
                      className={
                        pwFeedback.type === "error"
                          ? "auth-error-box"
                          : "profile-saved-note compact"
                      }
                      role={pwFeedback.type === "error" ? "alert" : "status"}
                    >
                      {pwFeedback.type === "success" ? "✓ " : ""}
                      {pwFeedback.text}
                    </div>
                  )}

                  <div className="profile-form-actions">
                    <button
                      type="button"
                      className="ppdk-secondary-btn"
                      onClick={handleCancelPassword}
                      disabled={pwSaving}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="ppdk-primary-btn"
                      disabled={pwSaving}
                    >
                      {pwSaving ? "Updating..." : "Update Password"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default StudentProfile;
