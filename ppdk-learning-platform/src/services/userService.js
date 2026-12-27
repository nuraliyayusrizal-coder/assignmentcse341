// UserService (Frontend -> Backend /api/users/*)
// Talks strictly to the Node.js + Express backend API.
// Module 5 (Teacher Dashboard) can reuse getAllStudents() directly!

import { apiRequest } from "./apiClient";

// --- Students ---
export async function getAllStudents() {
  const data = await apiRequest("/users/students");
  return data.students || [];
}

export async function createStudent(payload) {
  const data = await apiRequest("/users/students", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.student;
}

export async function updateStudent(studentId, payload) {
  const data = await apiRequest(`/users/students/${studentId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return data.student;
}

export async function resetStudentPin(studentId, newPin) {
  await apiRequest(`/users/students/${studentId}/pin`, {
    method: "PATCH",
    body: JSON.stringify({ pin: String(newPin) }),
  });
}

export async function deleteStudent(studentId) {
  await apiRequest(`/users/students/${studentId}`, {
    method: "DELETE",
  });
}

// --- Current User Accessibility Preferences ---
export async function saveStudentAccessibilitySettings(session, settings) {
  try {
    return await apiRequest("/users/me/accessibility", {
      method: "PATCH",
      body: JSON.stringify(settings),
    });
  } catch {
    return { settings, synced: false };
  }
}

// --- Staff (Teachers & Admins) ---
export async function getAllStaff() {
  const data = await apiRequest("/users/staff");
  return data.staff || [];
}

export async function createStaffAccount(payload) {
  const data = await apiRequest("/users/staff", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.staff;
}

export async function updateStaffProfile(staffId, payload) {
  const data = await apiRequest(`/users/staff/${staffId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return data.staff;
}

export async function deleteStaffProfile(staffId) {
  await apiRequest(`/users/staff/${staffId}`, {
    method: "DELETE",
  });
}
