import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  countPendingProgress,
  getMyProgress,
  syncPendingProgress,
} from "../../services/progressService";
import { useAuth } from "../../context/AuthContext";
import { playTapSound } from "../../utils/feedbackAudio";
import "./MyProgress.css";

const CATEGORY_ICONS = {
  Literacy: "📖",
  Numeracy: "🔢",
  Cognitive: "🧩",
  Communication: "💬",
  "Basic Living": "🏠",
  "Social Skills": "🤝",
};

const MILESTONE_ICONS = {
  "first-activity": "👣",
  "five-activities": "🎒",
  "all-categories": "🧭",
  "strong-skill": "🌟",
  "improved-score": "📈",
};

const RING_RADIUS = 52;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function formatTime(seconds) {
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

function MyProgress() {
  const navigate = useNavigate();
  const { accessibilitySettings } = useAuth();
  const [progress, setProgress] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadProgress = async () => {
      // Send anything saved offline first, so it is included below.
      await syncPendingProgress();
      const pending = await countPendingProgress();
      if (isMounted) setPendingCount(pending);

      try {
        const data = await getMyProgress();
        if (isMounted) {
          setProgress(data);
          setError("");
        }
      } catch (err) {
        console.error("Failed to load progress:", err);
        if (isMounted) {
          setError("We can't show your progress right now. Please try again later.");
        }
      }
    };

    loadProgress();
    window.addEventListener("online", loadProgress);

    return () => {
      isMounted = false;
      window.removeEventListener("online", loadProgress);
    };
  }, []);

  const handleBack = () => {
    playTapSound(accessibilitySettings.audioCues);
    navigate("/dashboard");
  };

  const summary = progress?.summary;

  return (
    <main className="progress-page">
      <header className="progress-page-header">
        <button type="button" onClick={handleBack}>
          ← Back to Dashboard
        </button>
        <h1>📊 My Progress</h1>
        <p>Look how much you have learned!</p>
      </header>

      {pendingCount > 0 && (
        <p className="progress-notice" role="status">
          📥 {pendingCount} finished {pendingCount === 1 ? "activity is" : "activities are"}{" "}
          safe on this device and will be sent when the internet is back.
        </p>
      )}

      {error && (
        <p className="progress-notice" role="alert">
          {error}
        </p>
      )}

      {!progress && !error && <p className="progress-notice">Loading your progress...</p>}

      {progress && (
        <>
          <section className="progress-summary">
            <div className="progress-tile">
              <div className="progress-ring">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle className="progress-ring-track" cx="60" cy="60" r={RING_RADIUS} />
                  {summary.completionRate > 0 && (
                    <circle
                      className="progress-ring-fill"
                      cx="60"
                      cy="60"
                      r={RING_RADIUS}
                      strokeDasharray={RING_LENGTH}
                      strokeDashoffset={RING_LENGTH * (1 - summary.completionRate / 100)}
                    />
                  )}
                </svg>
                <strong>{Math.round(summary.completionRate)}%</strong>
              </div>
              <p>
                {summary.activitiesCompleted} of {summary.totalActivities} activities
              </p>
            </div>

            <div className="progress-tile">
              <span aria-hidden="true">🎯</span>
              <strong>{Math.round(summary.averageScore)}%</strong>
              <p>Average Score</p>
            </div>

            <div className="progress-tile">
              <span aria-hidden="true">⏰</span>
              <strong>{formatTime(summary.timeSpentSeconds)}</strong>
              <p>Learning Time</p>
            </div>
          </section>

          <section className="progress-card">
            <h2>🏅 My Milestones</h2>
            <div className="milestone-grid">
              {progress.milestones.map((milestone) => (
                <div
                  key={milestone.id}
                  className={`milestone ${milestone.achieved ? "achieved" : ""}`}
                >
                  <div className="milestone-icon" aria-hidden="true">
                    {MILESTONE_ICONS[milestone.id] || "🏅"}
                  </div>
                  <h3>{milestone.title}</h3>
                  <p>{milestone.description}</p>
                  <span className="milestone-status">
                    {milestone.achieved
                      ? "✓ Done!"
                      : milestone.target > 1
                        ? `${milestone.current} of ${milestone.target}`
                        : "Not yet"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="progress-card">
            <h2>🎨 My Learning Areas</h2>
            <p className="progress-card-hint">Activities finished in each area</p>
            <ul className="category-bars">
              {progress.categories.map((item) => (
                <li key={item.category}>
                  <span className="category-bar-name">
                    <span aria-hidden="true">{CATEGORY_ICONS[item.category]}</span>{" "}
                    {item.category}
                  </span>
                  <div className="category-bar-track" aria-hidden="true">
                    <div
                      className="category-bar-fill"
                      style={{ width: `${item.completionRate}%` }}
                    />
                  </div>
                  <span className="category-bar-value">
                    {item.activitiesCompleted} of {item.totalActivities}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="progress-card">
            <h2>📜 What I Did</h2>
            {progress.recentSessions.length === 0 ? (
              <p className="progress-empty">
                Nothing here yet. Finish an activity to see it here!
              </p>
            ) : (
              <div className="session-list" tabIndex={0} role="group" aria-label="Finished activities">
                {progress.recentSessions.map((session) => (
                  <div className="session-item" key={session.sessionID}>
                    <div>
                      <strong>{session.activityName}</strong>
                      <p>
                        {new Date(session.endTime).toLocaleString("en-MY", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                      </p>
                      <p>
                        Try {session.attemptCount} · {formatTime(session.timeSpentSeconds)}
                      </p>
                    </div>
                    <strong className="session-score">
                      {session.score}/{session.totalQuestions}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

export default MyProgress;
