
import { apiRequest } from "./apiClient";

// Retrieve all learning questions for student activities
export async function getLearningQuestions() {
  const data = await apiRequest("/activities/questions");

  // Return the questions received from the backend
  return data.questions || [];
}
