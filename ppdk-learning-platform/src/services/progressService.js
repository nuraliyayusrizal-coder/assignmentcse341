import { apiRequest, readStoredSession } from "./apiClient";
import {
  getPendingSessions,
  removePendingSessions,
  savePendingSession,
  startOfflineSync,
} from "../utils/offlineStorage";

const SYNC_BATCH_SIZE = 20;

// Teachers and admins can open the activities too, but only students have progress.
function getStudentId() {
  const session = readStoredSession();
  return session?.role === "student" ? session.user?.id || null : null;
}

// Record a finished activity. Call it without await: it never throws, so a
// progress problem can never affect the rewards or the activity screens.
export async function recordProgress({
  completionId,
  activityName,
  score,
  totalQuestions,
  wrongQuestionIds,
  startTime,
}) {
  try {
    const studentId = getStudentId();
    if (!studentId) return;

    const endTime = new Date().toISOString();
    const session = {
      completionId,
      activityName,
      score,
      totalQuestions,
      wrongQuestionIds: [...new Set(wrongQuestionIds)],
      startTime: startTime || endTime,
      endTime,
    };

    // Save on the device first, so nothing is lost if the connection drops.
    try {
      await savePendingSession(studentId, session);
    } catch (error) {
      console.error("Offline storage is unavailable:", error);
    }

    // Another child may have logged in meanwhile; the saved copy will wait.
    if (getStudentId() !== studentId) return;

    try {
      await apiRequest("/progress/record", {
        method: "POST",
        body: JSON.stringify(session),
      });
    } catch (error) {
      // 400 and 409 can never succeed later. Anything else is kept for a retry.
      if (error.status !== 400 && error.status !== 409) throw error;
      console.error("Progress was rejected by the server:", error);
    }

    await removePendingSessions([completionId]);
    await syncPendingProgress();
  } catch (error) {
    console.error("Failed to record progress:", error);
  }
}

let activeSync = null;

async function flushPending() {
  try {
    const studentId = getStudentId();
    if (!studentId) return;

    const pending = await getPendingSessions(studentId);

    for (let i = 0; i < pending.length; i += SYNC_BATCH_SIZE) {
      if (getStudentId() !== studentId) return;

      const { results } = await apiRequest("/progress/sync", {
        method: "POST",
        body: JSON.stringify({ sessions: pending.slice(i, i + SYNC_BATCH_SIZE) }),
      });

      // Keep only the sessions the server had trouble saving.
      const finished = results
        .filter((item) => item.completionId && item.status !== "error")
        .map((item) => item.completionId);
      await removePendingSessions(finished);
    }
  } catch (error) {
    console.error("Failed to sync offline progress:", error);
  }
}

// Send everything buffered for the logged-in student. Never throws.
export function syncPendingProgress() {
  if (!activeSync) {
    activeSync = flushPending().finally(() => {
      activeSync = null;
    });
  }
  return activeSync;
}

// How many finished activities are still waiting on this device.
export async function countPendingProgress() {
  try {
    const studentId = getStudentId();
    return studentId ? (await getPendingSessions(studentId)).length : 0;
  } catch {
    return 0;
  }
}

// Get the logged-in student's progress, analytics and milestones.
export async function getMyProgress() {
  return apiRequest("/progress/me");
}

startOfflineSync(syncPendingProgress);
