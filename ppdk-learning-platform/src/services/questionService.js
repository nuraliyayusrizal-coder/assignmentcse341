// QuestionService (Frontend -> Backend /api/questions/*)
// Connects to Module 2's public.learning_questions table in Supabase.

import { apiRequest } from "./apiClient";

export async function getQuestions(category = "all") {
  const query =
    category && category !== "all"
      ? `?category=${encodeURIComponent(category)}`
      : "";
  const data = await apiRequest(`/questions${query}`);
  return data.questions || [];
}

export async function createQuestion(payload) {
  const data = await apiRequest("/questions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.question;
}

export async function updateQuestion(id, payload) {
  const data = await apiRequest(`/questions/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return data.question;
}

export async function deleteQuestion(id) {
  await apiRequest(`/questions/${id}`, {
    method: "DELETE",
  });
}
