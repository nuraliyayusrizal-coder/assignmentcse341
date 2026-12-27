
import { apiRequest } from "./apiClient";

// Award stars after a student completes a learning activity.
export async function completeActivityReward({
  completionId,
  activityName,
  score,
  totalQuestions,
}) {
  return apiRequest("/rewards/complete", {
    method: "POST",
    body: JSON.stringify({
      completionId,
      activityName,
      score,
      totalQuestions,
    }),
  });
}

// Get the student's total stars and reward history.
export async function getRewardHistory() {
  return apiRequest("/rewards/history");
}
