import { useEffect, useState } from "react";
import "./StudentDashboard.css";

import maskot from "../assets/mascot.png";
import literacyIcon from "../assets/cate1.png";
import numeracyIcon from "../assets/cate2.png";
import cognitiveIcon from "../assets/cate3.png";
import communicationIcon from "../assets/cate4.png";
import basicLivingIcon from "../assets/cate5.png";
import socialSkillsIcon from "../assets/cate6.png";

import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getAvatarMeta } from "../constants/avatars";
import { playTapSound } from "../utils/feedbackAudio";
import { getMyAssignedActivities } from "../services/teacherService";

function getDueBadge(dueDate, status) {
  if (status === "Completed" || !dueDate) return null;
  const due = new Date(`${dueDate}T23:59:59`);
  if (Number.isNaN(due.getTime())) return null;
  const diffDays = Math.ceil((due.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: "Overdue", tone: "overdue" };
  if (diffDays <= 2) return { label: "Due soon", tone: "soon" };
  return null;
}

function getCategorySlug(category) {
  return String(category || "general")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
}

function formatTeacherLabel(assignedBy) {
  const raw = String(assignedBy || "").trim();
  if (!raw || raw.toLowerCase() === "teacher") return "Teacher Nurul";
  if (raw.toLowerCase().includes("nurul")) return "Teacher Nurul";
  return raw;
}

function StudentDashboard() {
  const { user, role, logout, accessibilitySettings } = useAuth();
  const navigate = useNavigate();
  const studentName = user?.name || "Friend";
  const avatar = role === "student" ? getAvatarMeta(user?.avatarKey) : null;

  const [assignedTasks, setAssignedTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [showPendingOnly, setShowPendingOnly] = useState(false);

  const handleLogout = async () => {
    playTapSound(accessibilitySettings.audioCues);
    await logout();
    navigate("/login", { replace: true });
  };

  const categories = [
    {
      name: "Literacy",
      image: literacyIcon,
      color: "pink",
      path: "/literacy",
    },
    {
      name: "Numeracy",
      image: numeracyIcon,
      color: "blue",
      path: "/numeracy",
    },
    {
      name: "Cognitive",
      image: cognitiveIcon,
      color: "purple",
      path: "/cognitive",
    },
    {
      name: "Communication",
      image: communicationIcon,
      color: "green",
      path: "/communication",
    },
    {
      name: "Basic Living",
      image: basicLivingIcon,
      color: "yellow",
      path: "/basic-living",
    },
    {
      name: "Social Skills",
      image: socialSkillsIcon,
      color: "orange",
      path: "/social-skills",
    },
  ];

  useEffect(() => {
    if (role !== "student") return;
    let active = true;

    async function loadAssigned() {
      setLoadingTasks(true);
      try {
        const list = await getMyAssignedActivities();
        if (active) setAssignedTasks(Array.isArray(list) ? list : []);
      } finally {
        if (active) setLoadingTasks(false);
      }
    }

    loadAssigned();
    return () => {
      active = false;
    };
  }, [role]);

  const categoryPathMap = Object.fromEntries(
    categories.map((c) => [c.name.toLowerCase(), c.path])
  );

  const visibleTasks = showPendingOnly
    ? assignedTasks.filter((t) => t.status !== "Completed")
    : assignedTasks;

  return (
    <div className="dashboard">
      <header className="navbar">
        <h2>PPDK Learning World</h2>
        <div className="navbar-actions">
          {role === "admin" && (
            <button
              type="button"
              className="nav-pill-btn"
              onClick={() => navigate("/admin")}
            >
              Admin Panel
            </button>
          )}
          {(role === "teacher" || role === "admin") && (
            <button
              type="button"
              className="nav-pill-btn"
              onClick={() => navigate("/teacher")}
            >
              Teacher View
            </button>
          )}
          <button
            type="button"
            className="profile nav-pill-btn"
            onClick={() => {
              playTapSound(accessibilitySettings.audioCues);
              navigate("/profile");
            }}
          >
            {avatar ? `${avatar.emoji} ` : ""}My Profile
          </button>
          {/* START - PART ZULAIKHA (MODULE 3: MY REWARDS NAVIGATION) */}
          {role === "student" && (
            <button
              type="button"
              className="profile nav-pill-btn"
              onClick={() => {
                playTapSound(accessibilitySettings.audioCues);
                navigate("/rewards");
              }}
            >
              🏆 My Rewards
            </button>
          )}
          {/* END - PART ZULAIKHA (MODULE 3: MY REWARDS NAVIGATION) */}

          {/* START - PART AMNY (MODULE 4: MY PROGRESS NAVIGATION) */}
          {role === "student" && (
            <button
              type="button"
              className="profile nav-pill-btn"
              onClick={() => {
                playTapSound(accessibilitySettings.audioCues);
                navigate("/progress");
              }}
            >
              📊 My Progress
            </button>
          )}
          {/* END - PART AMNY (MODULE 4: MY PROGRESS NAVIGATION) */}

          <button
            type="button"
            className="nav-pill-btn logout-pill"
            onClick={handleLogout}
          >
            Log Out
          </button>
        </div>
      </header>

      <section className="welcome">
        <div>
          <h1>Hello, {studentName}!</h1>
          <h2>Let's Learn & Play!</h2>
          <p>Are you ready for adventure?</p>
        </div>

        <div className="mascot-container">
          <img src={maskot} alt="Welcome Buddy" />
        </div>
      </section>

      {/* START - PART SYAHZANI (MODULE 5: ASSIGNED BY TEACHER) */}
      {role === "student" && (
        <section className="assigned-section">
          <div className="assigned-header">
            <div className="assigned-heading-group">
              <h2>Assigned by Teacher 📌</h2>
              {!loadingTasks && assignedTasks.length > 0 && (
                <span className="assigned-count">
                  {assignedTasks.filter((t) => t.status !== "Completed").length} pending
                </span>
              )}
            </div>
            {assignedTasks.length > 0 && (
              <button
                type="button"
                className={`assigned-filter-btn ${showPendingOnly ? "active" : ""}`}
                onClick={() => {
                  playTapSound(accessibilitySettings.audioCues);
                  setShowPendingOnly((prev) => !prev);
                }}
              >
                {showPendingOnly ? "Show All" : "Pending Only"}
              </button>
            )}
          </div>

          {loadingTasks ? (
            <p className="assigned-empty">Loading your tasks...</p>
          ) : visibleTasks.length === 0 ? (
            <p className="assigned-empty">
              {showPendingOnly
                ? "All assigned tasks are completed! 🎉"
                : "No activities assigned yet."}
            </p>
          ) : (
            <div className="assigned-list">
              {visibleTasks.map((task) => {
                const targetPath =
                  categoryPathMap[String(task.category || "").toLowerCase()] ||
                  "/dashboard";
                const statusClass = String(task.status || "Assigned")
                  .toLowerCase()
                  .replace(/\s+/g, "-");
                const categorySlug = getCategorySlug(task.category);
                const dueBadge = getDueBadge(task.dueDate, task.status);
                const isDone = task.status === "Completed";

                return (
                  <div
                    key={task.id}
                    className={`assigned-card ${isDone ? "is-done" : ""}`}
                  >
                    <div className="assigned-card-body">
                      <div className="assigned-top-row">
                        <span className={`assigned-cat-chip cat-${categorySlug}`}>
                          ✨ {task.category}
                        </span>
                        <span className={`assigned-pill status-${statusClass}`}>
                          {task.status}
                        </span>
                        {dueBadge && (
                          <span className={`assigned-due-flag ${dueBadge.tone}`}>
                            {dueBadge.label}
                          </span>
                        )}
                      </div>

                      <h3 className="assigned-title">{task.activityTitle}</h3>

                      <div className="assigned-meta">
                        <span>🗓️ Due: {task.dueDate || "-"}</span>
                        {task.assignedBy && (
                          <span>· From {formatTeacherLabel(task.assignedBy)}</span>
                        )}
                        {isDone && <span>· Great job! ⭐</span>}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`assigned-open-btn ${isDone ? "done-btn" : ""}`}
                      onClick={() => {
                        playTapSound(accessibilitySettings.audioCues);
                        navigate(targetPath);
                      }}
                    >
                      {isDone ? "Play Again ↺" : "Open →"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
      {/* END - PART SYAHZANI (MODULE 5: ASSIGNED BY TEACHER) */}

      <section className="learning-section">
        <h2>Choose Your Adventure! 🎨</h2>
        <p>What would you like to learn today?</p>

        <div className="category-grid">
          {categories.map((category) => (
            <button
              key={category.name}
              className={`category-card ${category.color}`}
              onClick={() => navigate(category.path)}
            >
              <img
                src={category.image}
                alt={category.name}
                className="category-image"
              />

              <h3>{category.name}</h3>
              <span>Let's explore! ✨</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export default StudentDashboard;