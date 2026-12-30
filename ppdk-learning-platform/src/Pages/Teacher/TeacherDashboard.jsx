import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getAllStudents } from "../../services/userService";
import { getAvatarMeta } from "../../constants/avatars";
import "./TeacherDashboard.css";

function TeacherDashboard() {
  const navigate = useNavigate();
  const { user, role, logout } = useAuth();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAllStudents()
      .then((list) => {
        if (active) setStudents(list);
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load students.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="staff-page">
      <header className="staff-topbar">
        <div>
          <h1>Teacher Dashboard</h1>
          <p>
            Welcome, <strong>{user?.displayName || user?.name}</strong> ({user?.email})
          </p>
        </div>
        <div className="staff-topbar-actions">
          {role === "admin" && (
            <button
              type="button"
              className="ppdk-secondary-btn"
              onClick={() => navigate("/admin")}
            >
              Admin Panel
            </button>
          )}
          <button
            type="button"
            className="ppdk-secondary-btn"
            onClick={() => navigate("/dashboard")}
          >
            Preview Student View
          </button>
          <button
            type="button"
            className="ppdk-secondary-btn"
            onClick={() => navigate("/profile")}
          >
            My Profile
          </button>
          <button type="button" className="ppdk-danger-btn" onClick={handleLogout}>
            Log Out
          </button>
        </div>
      </header>

      <section className="staff-panel">
        <div className="staff-panel-head">
          <h2>Student Roster ({students.length})</h2>
        </div>

        {loading ? (
          <p className="staff-empty">Loading student roster...</p>
        ) : error ? (
          <div className="auth-error-box" role="alert">
            {error}
          </div>
        ) : students.length === 0 ? (
          <p className="staff-empty">No student accounts registered yet.</p>
        ) : (
          <div className="roster-grid">
            {students.map((student) => {
              const avatar = getAvatarMeta(student.avatarKey);
              return (
                <article key={student.id} className="roster-card">
                  <div
                    className="roster-avatar"
                    style={{ backgroundColor: avatar.bg }}
                  >
                    <span aria-hidden="true">{avatar.emoji}</span>
                  </div>
                  <div className="roster-info">
                    <h3>
                      {student.name}{" "}
                      <span
                        className={`status-dot ${student.isActive ? "active" : "inactive"}`}
                      >
                        {student.isActive ? "Active" : "Inactive"}
                      </span>
                    </h3>
                    <p className="roster-code">{student.studentCode}</p>
                    <p className="roster-meta">{student.specialNeedType}</p>
                    <p className="roster-meta">
                      Prefers: {student.learningPreference}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="teacher-bottom-grid">
        <section className="staff-panel question-link-panel">
          <div className="q-panel-icon" aria-hidden="true">
            📝
          </div>
          <h2>Learning Questions</h2>
          <p className="staff-hint">
            Add, edit, or remove quiz questions across all 6 learning categories.
          </p>
          <button
            type="button"
            className="ppdk-primary-btn full"
            onClick={() => navigate("/teacher/questions")}
          >
            Manage Questions →
          </button>
        </section>
      </div>
    </div>
  );
}

export default TeacherDashboard;
