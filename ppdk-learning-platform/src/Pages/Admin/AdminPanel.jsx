import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  createStaffAccount,
  createStudent,
  deleteStaffProfile,
  deleteStudent,
  getAllStaff,
  getAllStudents,
  resetStudentPin,
  updateStaffProfile,
  updateStudent,
} from "../../services/userService";
import {
  LEARNING_PREFERENCE_OPTIONS,
  SPECIAL_NEED_OPTIONS,
  STUDENT_AVATARS,
  getAvatarMeta,
} from "../../constants/avatars";
import "./AdminPanel.css";

const EMPTY_STUDENT_FORM = {
  studentCode: "",
  name: "",
  avatarKey: "cat",
  pin: "",
  specialNeedType: SPECIAL_NEED_OPTIONS[0],
  learningPreference: LEARNING_PREFERENCE_OPTIONS[0],
  isActive: true,
};

const EMPTY_STAFF_FORM = {
  staffCode: "",
  name: "",
  email: "",
  role: "teacher",
  password: "",
  isActive: true,
};

function AdminPanel() {
  const navigate = useNavigate();
  const { user, logout, isSupabaseConfigured } = useAuth();

  const [tab, setTab] = useState("students"); // 'students' | 'staff'
  const [students, setStudents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: "", text: "" });

  // Student form modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [studentForm, setStudentForm] = useState(EMPTY_STUDENT_FORM);

  // PIN reset modal
  const [pinTarget, setPinTarget] = useState(null);
  const [newPin, setNewPin] = useState("");

  // Staff form modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [staffForm, setStaffForm] = useState(EMPTY_STAFF_FORM);

  const [saving, setSaving] = useState(false);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [studentRows, staffRows] = await Promise.all([
        getAllStudents(),
        getAllStaff(),
      ]);
      setStudents(studentRows);
      setStaff(staffRows);
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Failed to load accounts." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getAllStudents(), getAllStaff()])
      .then(([studentRows, staffRows]) => {
        if (!active) return;
        setStudents(studentRows);
        setStaff(staffRows);
      })
      .catch((err) => {
        if (active) {
          setBanner({ type: "error", text: err.message || "Failed to load accounts." });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showSuccess = (text) => setBanner({ type: "success", text });
  const showError = (text) => setBanner({ type: "error", text });

  // --- Student actions ---
  const openCreateStudent = () => {
    const nextCode = `STU-${String(students.length + 1).padStart(3, "0")}`;
    setEditingStudentId(null);
    setStudentForm({ ...EMPTY_STUDENT_FORM, studentCode: nextCode });
    setStudentModalOpen(true);
  };

  const openEditStudent = (student) => {
    setEditingStudentId(student.id);
    setStudentForm({
      studentCode: student.studentCode,
      name: student.name,
      avatarKey: student.avatarKey,
      pin: "",
      specialNeedType: student.specialNeedType,
      learningPreference: student.learningPreference,
      isActive: student.isActive,
    });
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    setSaving(true);
    setBanner({ type: "", text: "" });
    try {
      if (editingStudentId) {
        await updateStudent(editingStudentId, studentForm);
        showSuccess(`Updated student account for ${studentForm.name}.`);
      } else {
        await createStudent(studentForm);
        showSuccess(`Created student account for ${studentForm.name} (PIN hashed).`);
      }
      setStudentModalOpen(false);
      await refreshAll();
    } catch (err) {
      showError(err.message || "Could not save student.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPin = async (e) => {
    e.preventDefault();
    if (!pinTarget) return;
    setSaving(true);
    try {
      await resetStudentPin(pinTarget.id, newPin);
      showSuccess(`Reset PIN for ${pinTarget.name}. Old sessions revoked.`);
      setPinTarget(null);
      setNewPin("");
    } catch (err) {
      showError(err.message || "Could not reset PIN.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async (student) => {
    if (!window.confirm(`Delete student account "${student.name}" (${student.studentCode})?`)) {
      return;
    }
    try {
      await deleteStudent(student.id);
      showSuccess(`Deleted student account for ${student.name}.`);
      await refreshAll();
    } catch (err) {
      showError(err.message || "Could not delete student.");
    }
  };

  // --- Staff actions ---
  const openCreateStaff = () => {
    setEditingStaffId(null);
    setStaffForm({
      ...EMPTY_STAFF_FORM,
      staffCode: `TCH-${String(staff.length + 1).padStart(3, "0")}`,
    });
    setStaffModalOpen(true);
  };

  const openEditStaff = (member) => {
    setEditingStaffId(member.id);
    setStaffForm({
      staffCode: member.staffCode || "",
      name: member.name,
      email: member.email,
      role: member.role,
      password: "",
      isActive: member.isActive,
    });
    setStaffModalOpen(true);
  };

  const handleSaveStaff = async (e) => {
    e.preventDefault();
    setSaving(true);
    setBanner({ type: "", text: "" });
    try {
      if (editingStaffId) {
        await updateStaffProfile(editingStaffId, staffForm);
        showSuccess(`Updated staff profile for ${staffForm.name}.`);
      } else {
        await createStaffAccount(staffForm);
        showSuccess(`Created ${staffForm.role} account for ${staffForm.name}.`);
      }
      setStaffModalOpen(false);
      await refreshAll();
    } catch (err) {
      showError(err.message || "Could not save staff account.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async (member) => {
    if (member.id === user?.id) {
      showError("You cannot delete your own active administrator account.");
      return;
    }
    if (!window.confirm(`Remove staff account "${member.name}" (${member.email})?`)) {
      return;
    }
    try {
      await deleteStaffProfile(member.id);
      showSuccess(`Removed staff account for ${member.name}.`);
      await refreshAll();
    } catch (err) {
      showError(err.message || "Could not remove staff account.");
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const query = search.trim().toLowerCase();
  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(query) ||
      s.studentCode.toLowerCase().includes(query) ||
      s.specialNeedType.toLowerCase().includes(query)
  );
  const filteredStaff = staff.filter(
    (s) =>
      s.name.toLowerCase().includes(query) ||
      s.email.toLowerCase().includes(query) ||
      s.role.toLowerCase().includes(query)
  );

  return (
    <div className="staff-page">
      <header className="staff-topbar">
        <div>
          <h1>Admin User Management</h1>
          <p>
            Signed in as <strong>{user?.name}</strong> (Administrator)
          </p>
        </div>
        <div className="staff-topbar-actions">
          <button
            type="button"
            className="ppdk-secondary-btn"
            onClick={() => navigate("/teacher")}
          >
            Teacher View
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

      <div className="admin-stats">
        <div className="stat-card">
          <span className="stat-num">{students.length}</span>
          <span className="stat-label">Total Students</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">
            {staff.filter((s) => s.role === "teacher").length}
          </span>
          <span className="stat-label">Teachers</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">
            {staff.filter((s) => s.role === "admin").length}
          </span>
          <span className="stat-label">Administrators</span>
        </div>
      </div>

      {banner.text && (
        <div
          className={`admin-banner ${banner.type}`}
          role={banner.type === "error" ? "alert" : "status"}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => setBanner({ type: "", text: "" })}
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      <section className="staff-panel">
        <div className="admin-toolbar">
          <div className="admin-tabs">
            <button
              type="button"
              className={`tab-btn ${tab === "students" ? "active" : ""}`}
              onClick={() => setTab("students")}
            >
              Students ({students.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "staff" ? "active" : ""}`}
              onClick={() => setTab("staff")}
            >
              Teachers &amp; Admins ({staff.length})
            </button>
          </div>

          <div className="admin-toolbar-right">
            <input
              type="search"
              className="auth-input admin-search"
              placeholder="Search name, ID, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {tab === "students" ? (
              <button
                type="button"
                className="ppdk-primary-btn"
                onClick={openCreateStudent}
              >
                + Add Student
              </button>
            ) : (
              <button
                type="button"
                className="ppdk-primary-btn"
                onClick={openCreateStaff}
              >
                + Add Staff
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <p className="staff-empty">Loading accounts...</p>
        ) : tab === "students" ? (
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>ID Code</th>
                  <th>Support Needs</th>
                  <th>Learning Pref.</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="table-empty">
                      No matching student accounts.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student) => {
                    const avatar = getAvatarMeta(student.avatarKey);
                    return (
                      <tr key={student.id}>
                        <td>
                          <div className="cell-user">
                            <span
                              className="mini-avatar"
                              style={{ backgroundColor: avatar.bg }}
                            >
                              {avatar.emoji}
                            </span>
                            <strong>{student.name}</strong>
                          </div>
                        </td>
                        <td>{student.studentCode}</td>
                        <td>{student.specialNeedType}</td>
                        <td>{student.learningPreference}</td>
                        <td>
                          <span
                            className={`status-dot ${student.isActive ? "active" : "inactive"}`}
                          >
                            {student.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="row-btn"
                              onClick={() => openEditStudent(student)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="row-btn"
                              onClick={() => {
                                setPinTarget(student);
                                setNewPin("");
                              }}
                            >
                              Reset PIN
                            </button>
                            <button
                              type="button"
                              className="row-btn danger"
                              onClick={() => handleDeleteStudent(student)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-wrap">
            {isSupabaseConfigured && (
              <p className="supabase-staff-note">
                Connected to Live Supabase via backend API. Creating a new staff
                account uses <code>SUPABASE_SERVICE_ROLE_KEY</code> in{" "}
                <code>backend/.env</code> (kept server-side only).
              </p>
            )}
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Staff ID</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="table-empty">
                      No matching staff accounts.
                    </td>
                  </tr>
                ) : (
                  filteredStaff.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <strong>{member.name}</strong>
                      </td>
                      <td>{member.staffCode || "—"}</td>
                      <td>{member.email}</td>
                      <td>
                        <span className={`role-tag ${member.role}`}>
                          {member.role}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`status-dot ${member.isActive ? "active" : "inactive"}`}
                        >
                          {member.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-btn"
                            onClick={() => openEditStaff(member)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="row-btn danger"
                            disabled={member.id === user?.id}
                            onClick={() => handleDeleteStaff(member)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Student Create/Edit Modal */}
      {studentModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>{editingStudentId ? "Edit Student" : "Add New Student"}</h2>
            <form className="auth-form" onSubmit={handleSaveStudent}>
              <div className="form-two-col">
                <div>
                  <label className="auth-label">Student ID Code</label>
                  <input
                    className="auth-input"
                    value={studentForm.studentCode}
                    onChange={(e) =>
                      setStudentForm((p) => ({ ...p, studentCode: e.target.value }))
                    }
                    placeholder="STU-005"
                    required
                  />
                </div>
                <div>
                  <label className="auth-label">Student Name</label>
                  <input
                    className="auth-input"
                    value={studentForm.name}
                    onChange={(e) =>
                      setStudentForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="e.g. Adam"
                    required
                  />
                </div>
              </div>

              <label className="auth-label">Choose Friendly Avatar</label>
              <div className="avatar-picker-row">
                {STUDENT_AVATARS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    title={item.label}
                    className={`avatar-pick-btn ${studentForm.avatarKey === item.key ? "selected" : ""}`}
                    style={{ backgroundColor: item.bg }}
                    onClick={() =>
                      setStudentForm((p) => ({ ...p, avatarKey: item.key }))
                    }
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>

              {!editingStudentId && (
                <div>
                  <label className="auth-label">4-Digit Login PIN</label>
                  <input
                    className="auth-input"
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    placeholder="e.g. 1234"
                    value={studentForm.pin}
                    onChange={(e) =>
                      setStudentForm((p) => ({
                        ...p,
                        pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                      }))
                    }
                    required
                  />
                  <small className="form-help">
                    Stored securely as a hash — never saved in plaintext.
                  </small>
                </div>
              )}

              <div className="form-two-col">
                <div>
                  <label className="auth-label">Special Need / Support Type</label>
                  <select
                    className="auth-input"
                    value={studentForm.specialNeedType}
                    onChange={(e) =>
                      setStudentForm((p) => ({
                        ...p,
                        specialNeedType: e.target.value,
                      }))
                    }
                  >
                    {SPECIAL_NEED_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="auth-label">Learning Preference</label>
                  <select
                    className="auth-input"
                    value={studentForm.learningPreference}
                    onChange={(e) =>
                      setStudentForm((p) => ({
                        ...p,
                        learningPreference: e.target.value,
                      }))
                    }
                  >
                    {LEARNING_PREFERENCE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editingStudentId && (
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={studentForm.isActive}
                    onChange={(e) =>
                      setStudentForm((p) => ({ ...p, isActive: e.target.checked }))
                    }
                  />
                  Account Active (can log in on tablets)
                </label>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => setStudentModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="ppdk-primary-btn" disabled={saving}>
                  {saving ? "Saving..." : "Save Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset PIN Modal */}
      {pinTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card small">
            <h2>Reset PIN for {pinTarget.name}</h2>
            <p className="staff-hint">
              Enter a new 4-digit PIN. It will be hashed and existing sessions
              will be logged out.
            </p>
            <form className="auth-form" onSubmit={handleResetPin}>
              <label className="auth-label">New 4-Digit PIN</label>
              <input
                className="auth-input"
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                placeholder="4 digits"
                value={newPin}
                onChange={(e) =>
                  setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                required
              />
              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => setPinTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="ppdk-primary-btn" disabled={saving}>
                  {saving ? "Updating..." : "Update PIN"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Staff Create/Edit Modal */}
      {staffModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>{editingStaffId ? "Edit Staff Account" : "Add Staff Account"}</h2>
            <form className="auth-form" onSubmit={handleSaveStaff}>
              <div className="form-two-col">
                <div>
                  <label className="auth-label">Staff ID</label>
                  <input
                    className="auth-input"
                    value={staffForm.staffCode}
                    onChange={(e) =>
                      setStaffForm((p) => ({ ...p, staffCode: e.target.value }))
                    }
                    placeholder="TCH-002"
                  />
                </div>
                <div>
                  <label className="auth-label">Full Name</label>
                  <input
                    className="auth-input"
                    value={staffForm.name}
                    onChange={(e) =>
                      setStaffForm((p) => ({ ...p, name: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              {!editingStaffId && (
                <>
                  <label className="auth-label">Email Address</label>
                  <input
                    type="email"
                    className="auth-input"
                    value={staffForm.email}
                    onChange={(e) =>
                      setStaffForm((p) => ({ ...p, email: e.target.value }))
                    }
                    required
                  />
                  <label className="auth-label">Password (min 8 chars)</label>
                  <input
                    type="password"
                    className="auth-input"
                    minLength={8}
                    value={staffForm.password}
                    onChange={(e) =>
                      setStaffForm((p) => ({ ...p, password: e.target.value }))
                    }
                    required
                  />
                </>
              )}

              <label className="auth-label">Role</label>
              <select
                className="auth-input"
                value={staffForm.role}
                onChange={(e) =>
                  setStaffForm((p) => ({ ...p, role: e.target.value }))
                }
              >
                <option value="teacher">Teacher</option>
                <option value="admin">Administrator</option>
              </select>

              {editingStaffId && (
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={staffForm.isActive}
                    onChange={(e) =>
                      setStaffForm((p) => ({ ...p, isActive: e.target.checked }))
                    }
                  />
                  Account Active
                </label>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => setStaffModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="ppdk-primary-btn" disabled={saving}>
                  {saving ? "Saving..." : "Save Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPanel;
