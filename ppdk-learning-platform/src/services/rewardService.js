
import { apiRequest, readStoredSession } from "./apiClient";
import {
  savePendingReward,
  getPendingRewards,
  removePendingRewards,
} from "../utils/offlineStorage";

// START - PART ZULAIKHA (MODULE 3: OFFLINE REWARD SYNC)

function getCurrentStudentId() {
  const session = readStoredSession();

  return session?.role === "student"
    ? session.user?.id || null
    : null;
}

let activeSync = null;

// Send saved rewards to the backend.
async function flushPendingRewards() {
  const studentId = getCurrentStudentId();

  if (!studentId) return;

  try {
    const pendingRewards = await getPendingRewards(studentId);

    for (const reward of pendingRewards) {
      // Stop if another student logs in.
      if (getCurrentStudentId() !== studentId) return;

      try {
        await apiRequest("/rewards/complete", {
          method: "POST",
          body: JSON.stringify({
            completionId: reward.completionId,
            activityName: reward.activityName,
            score: reward.score,
            totalQuestions: reward.totalQuestions,
          }),
        });

        await removePendingRewards([reward.completionId]);
      } catch (error) {
        // Invalid or conflicting rewards cannot be retried.
        if (error.status === 400 || error.status === 409) {
          await removePendingRewards([reward.completionId]);
          continue;
        }

        // Keep pending rewards for the next retry.
        break;
      }
    }
  } catch (error) {
    console.error("Unable to sync pending rewards:", error);
  }
}

export function syncPendingRewards() {
  if (activeSync) return activeSync;

  activeSync = flushPendingRewards().finally(() => {
    activeSync = null;
  });

  return activeSync;
}

// Retry automatically when the internet connection returns.
if (typeof window !== "undefined") {
  window.addEventListener("online", syncPendingRewards);
}

// Award stars after a student completes a learning activity.
export async function completeActivityReward({
  completionId,
  activityName,
  score,
  totalQuestions,
}) {
  const studentId = getCurrentStudentId();

  if (!studentId) {
    throw new Error("Student session not found. Please log in again.");
  }

  const reward = {
    completionId,
    activityName,
    score,
    totalQuestions,
  };

  // Save locally first, before attempting the API request.
  await savePendingReward(studentId, reward);

  try {
    const result = await apiRequest("/rewards/complete", {
      method: "POST",
      body: JSON.stringify(reward),
    });

    // Remove from queue after backend confirmation.
    await removePendingRewards([completionId]);

    // Also retry any older pending rewards.
    syncPendingRewards();

    return result;
  } catch (error) {
    // Do not keep permanently invalid or conflicting rewards.
    if (error.status === 400 || error.status === 409) {
      await removePendingRewards([completionId]);
    }

    // Keep network/server failures for automatic retry.
    throw error;
  }
}

// END - PART ZULAIKHA (MODULE 3: OFFLINE REWARD SYNC)

// Get the student's total stars and reward history.
export async function getRewardHistory() {
  return apiRequest("/rewards/history");
}
