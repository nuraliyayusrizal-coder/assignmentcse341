// TeacherService (Frontend -> Backend /api/teacher/*)
// Module 5: Teacher Dashboard & Reporting
import { apiRequest } from "./apiClient";

// --- 1. Progress Overview ---
export async function getTeacherOverview() {
  const data = await apiRequest("/teacher/overview");
  return data;
}

// --- 2. Activity Assignments ---
export async function getAssignments(studentId = "") {
  const query = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
  const data = await apiRequest(`/teacher/assignments${query}`);
  return data.assignments || [];
}

// Read-only assigned tasks for the logged-in student
export async function getMyAssignedActivities() {
  try {
    const data = await apiRequest("/teacher/my-assignments");
    return data.assignments || [];
  } catch {
    return [];
  }
}

export async function assignActivity(payload) {
  const data = await apiRequest("/teacher/assignments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.assignment;
}

export async function updateAssignmentStatus(assignmentId, status) {
  const data = await apiRequest(`/teacher/assignments/${assignmentId}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return data.assignment;
}

export async function deleteAssignment(assignmentId) {
  await apiRequest(`/teacher/assignments/${assignmentId}`, {
    method: "DELETE",
  });
}

// --- 3. Progress Reports ---
export async function getReports(studentId = "") {
  const query = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
  const data = await apiRequest(`/teacher/reports${query}`);
  return data.reports || [];
}

export async function generateProgressReport(payload) {
  const data = await apiRequest("/teacher/reports", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.report;
}

export async function updateReport(reportId, payload) {
  const data = await apiRequest(`/teacher/reports/${reportId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return data.report;
}

export async function deleteReport(reportId) {
  await apiRequest(`/teacher/reports/${reportId}`, {
    method: "DELETE",
  });
}

// --- 4. Module 2 Catalog (Read-only) ---
export async function getModule2Catalog() {
  try {
    const data = await apiRequest("/questions");
    const list = Array.isArray(data) ? data : data.questions || [];
    const seen = new Set();
    const presets = [];

    for (const q of list) {
      const category = String(q.category || q.subject || "").trim();
      const title = String(
        q.activity || q.activity_title || q.activityName || q.topic || ""
      ).trim();
      if (!category || !title) continue;
      const key = `${category.toLowerCase()}::${title.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      presets.push({ title, category });
    }
    return presets;
  } catch {
    return [];
  }
}

// --- 5. Module 4 Student Progress (Read-only) ---
export async function getStudentProgressFromModule4(studentUuid) {
  if (!studentUuid) return null;
  try {
    return await apiRequest(`/progress/student/${encodeURIComponent(studentUuid)}`);
  } catch {
    return null;
  }
}