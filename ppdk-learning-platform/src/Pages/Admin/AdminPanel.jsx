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
  getLoginLogs,
  resetStaffPassword,
  resetStudentPin,
  updateStaffProfile,
  updateStudent,
} from "../../services/userService";

const EVENT_LABELS = {
  LOGIN_SUCCESS: "Login Success",
  LOGIN_FAILED: "Failed Login",
  PIN_LOCKED: "PIN Locked",
  LOGOUT: "Log Out",
  IDLE_LOGOUT: "Idle Auto-Logout",
};

function formatLogTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function toLocalDateKey(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
import {
  LEARNING_PREFERENCE_OPTIONS,
  SPECIAL_NEED_OPTIONS,
  STUDENT_AVATARS,
  getAvatarMeta,
} from "../../constants/avatars";
import ConfirmModal from "../../components/common/ConfirmModal";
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
  displayName: "",
  email: "",
  role: "teacher",
  password: "",
  isActive: true,
};

function getNextCode(prefix, rows, key) {
  const regex = new RegExp(`^${prefix}-(\\d+)$`, "i");
  const maxNum = rows.reduce((max, item) => {
    const match = String(item?.[key] || "").trim().match(regex);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

function getPagination(items, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageItems = items.slice(startIdx, startIdx + pageSize);
  const showingFrom = items.length === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + pageSize, items.length);
  return { totalPages, safePage, pageItems, showingFrom, showingTo };
}

function AdminPanel() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [tab, setTab] = useState("students"); // 'students' | 'staff' | 'logs'
  const [students, setStudents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [logs, setLogs] = useState([]);
  const [logsError, setLogsError] = useState("");
  const [logsLoading, setLogsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [supportFilter, setSupportFilter] = useState("all");
  const [preferenceFilter, setPreferenceFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [studentsPageSize, setStudentsPageSize] = useState(10);
  const [studentsPage, setStudentsPage] = useState(1);
  const [staffPageSize, setStaffPageSize] = useState(10);
  const [staffPage, setStaffPage] = useState(1);
  const [logsPageSize, setLogsPageSize] = useState(10);
  const [logsPage, setLogsPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: "", text: "" });

  // Student form modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [studentForm, setStudentForm] = useState(EMPTY_STUDENT_FORM);

  // PIN reset modal
  const [pinTarget, setPinTarget] = useState(null);
  const [newPin, setNewPin] = useState("");

  // Staff password reset modal
  const [pwTarget, setPwTarget] = useState(null);
  const [newStaffPassword, setNewStaffPassword] = useState("");

  // Staff form modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [staffForm, setStaffForm] = useState(EMPTY_STAFF_FORM);

  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'student' | 'staff', item }

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    setLogsError("");
    try {
      const logRows = await getLoginLogs(100);
      setLogs(logRows);
    } catch (err) {
      setLogsError(err.message || "Could not load login logs.");
    } finally {
      setLogsLoading(false);
    }
  }, []);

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
    getLoginLogs(100)
      .then((logRows) => {
        if (active) setLogs(logRows);
      })
      .catch((err) => {
        if (active) setLogsError(err.message || "Could not load login logs.");
      });
    return () => {
      active = false;
    };
  }, []);

  const showSuccess = (text) => setBanner({ type: "success", text });
  const showError = (text) => setBanner({ type: "error", text });

  // --- Student actions ---
  const openCreateStudent = () => {
    const nextCode = getNextCode("STU", students, "studentCode");
    setEditingStudentId(null);
    setModalError("");
    setStudentForm({ ...EMPTY_STUDENT_FORM, studentCode: nextCode });
    setStudentModalOpen(true);
  };

  const openEditStudent = (student) => {
    setEditingStudentId(student.id);
    setModalError("");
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
    setModalError("");
    setBanner({ type: "", text: "" });
    try {
      if (editingStudentId) {
        await updateStudent(editingStudentId, studentForm);
        showSuccess(`Updated student account for ${studentForm.name}.`);
      } else {
        await createStudent(studentForm);
        showSuccess(`Created student account for ${studentForm.name}.`);
      }
      setStudentModalOpen(false);
      await refreshAll();
    } catch (err) {
      setModalError(err.message || "Could not save student.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPin = async (e) => {
    e.preventDefault();
    if (!pinTarget) return;
    setSaving(true);
    setModalError("");
    try {
      await resetStudentPin(pinTarget.id, newPin);
      showSuccess(`Reset PIN for ${pinTarget.name}. Old sessions revoked.`);
      setPinTarget(null);
      setNewPin("");
    } catch (err) {
      setModalError(err.message || "Could not reset PIN.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = (student) => {
    setModalError("");
    setDeleteTarget({ type: "student", item: student });
  };

  // --- Staff actions ---
  const openCreateStaff = () => {
    setEditingStaffId(null);
    setModalError("");
    setStaffForm({
      ...EMPTY_STAFF_FORM,
      role: "teacher",
      staffCode: getNextCode("TCH", staff, "staffCode"),
    });
    setStaffModalOpen(true);
  };

  const openEditStaff = (member) => {
    setEditingStaffId(member.id);
    setModalError("");
    setStaffForm({
      staffCode: member.staffCode || "",
      name: member.name,
      displayName: member.displayName || "",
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
    setModalError("");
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
      setModalError(err.message || "Could not save staff account.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetStaffPassword = async (e) => {
    e.preventDefault();
    if (!pwTarget) return;
    setSaving(true);
    setModalError("");
    setBanner({ type: "", text: "" });
    try {
      await resetStaffPassword(pwTarget.id, newStaffPassword);
      showSuccess(`Reset password for ${pwTarget.displayName || pwTarget.name}.`);
      setPwTarget(null);
      setNewStaffPassword("");
    } catch (err) {
      setModalError(err.message || "Could not reset password.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = (member) => {
    if (member.id === user?.id) {
      showError("You cannot delete your own active administrator account.");
      return;
    }
    setModalError("");
    setDeleteTarget({ type: "staff", item: member });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setModalError("");
    try {
      if (deleteTarget.type === "student") {
        await deleteStudent(deleteTarget.item.id);
        showSuccess(`Deleted student account for ${deleteTarget.item.name}.`);
      } else {
        await deleteStaffProfile(deleteTarget.item.id);
        showSuccess(`Removed staff account for ${deleteTarget.item.name}.`);
      }
      setDeleteTarget(null);
      await refreshAll();
    } catch (err) {
      setModalError(err.message || "Could not delete account.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const query = search.trim().toLowerCase();
  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      !query ||
      s.name.toLowerCase().includes(query) ||
      (s.studentCode || "").toLowerCase().includes(query) ||
      (s.specialNeedType || "").toLowerCase().includes(query) ||
      (s.learningPreference || "").toLowerCase().includes(query);
    const matchesSupport =
      supportFilter === "all" || s.specialNeedType === supportFilter;
    const matchesPreference =
      preferenceFilter === "all" || s.learningPreference === preferenceFilter;
    return matchesSearch && matchesSupport && matchesPreference;
  });
  const hasActiveStudentFilters =
    Boolean(query) || supportFilter !== "all" || preferenceFilter !== "all";
  const filteredStaff = staff.filter((s) => {
    const matchesSearch =
      !query ||
      s.name.toLowerCase().includes(query) ||
      (s.displayName || "").toLowerCase().includes(query) ||
      (s.staffCode || "").toLowerCase().includes(query) ||
      s.email.toLowerCase().includes(query) ||
      s.role.toLowerCase().includes(query);
    const matchesRole = roleFilter === "all" || s.role === roleFilter;
    return matchesSearch && matchesRole;
  });
  const hasActiveStaffFilters = Boolean(query) || roleFilter !== "all";

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      !query ||
      (log.userName || "").toLowerCase().includes(query) ||
      (log.userEmail || "").toLowerCase().includes(query) ||
      (log.role || "").toLowerCase().includes(query) ||
      (log.eventType || "").toLowerCase().includes(query) ||
      (log.details || "").toLowerCase().includes(query);
    const matchesEvent = eventFilter === "all" || log.eventType === eventFilter;
    const matchesDate = !dateFilter || toLocalDateKey(log.createdAt) === dateFilter;
    return matchesSearch && matchesEvent && matchesDate;
  });
  const hasActiveLogFilters =
    Boolean(query) || eventFilter !== "all" || Boolean(dateFilter);
  const studentsPager = getPagination(filteredStudents, studentsPage, studentsPageSize);
  const staffPager = getPagination(filteredStaff, staffPage, staffPageSize);
  const logsPager = getPagination(filteredLogs, logsPage, logsPageSize);

  const renderEntriesControl = (pageSize, setPageSize, setPage, ariaLabel) => (
    <label className="entries-control">
      <span>Show</span>
      <select
        className="auth-input entries-select"
        aria-label={ariaLabel}
        value={pageSize}
        onChange={(e) => {
          setPageSize(Number(e.target.value));
          setPage(1);
        }}
      >
        <option value={10}>10</option>
        <option value={20}>20</option>
        <option value={50}>50</option>
      </select>
      <span>entries</span>
    </label>
  );

  const renderPaginationBar = (pager, filteredCount, totalCount, setPage) => (
    <div className="logs-pagination">
      <span className="logs-entries-info">
        Showing <strong>{pager.showingFrom}</strong>–<strong>{pager.showingTo}</strong> of{" "}
        <strong>{filteredCount}</strong> entries
        {filteredCount !== totalCount && ` (filtered from ${totalCount})`}
      </span>
      <div className="logs-page-controls">
        <button
          type="button"
          className="row-btn"
          onClick={() => setPage(Math.max(1, pager.safePage - 1))}
          disabled={pager.safePage <= 1}
        >
          ← Prev
        </button>
        <span className="logs-page-label">
          Page <strong>{pager.safePage}</strong> of <strong>{pager.totalPages}</strong>
        </span>
        <button
          type="button"
          className="row-btn"
          onClick={() => setPage(Math.min(pager.totalPages, pager.safePage + 1))}
          disabled={pager.safePage >= pager.totalPages}
        >
          Next →
        </button>
      </div>
    </div>
  );

  return (
    <div className="staff-page">
      <header className="staff-topbar">
        <div>
          <h1>Admin User Management</h1>
          <p>
            Signed in as <strong>{user?.displayName || user?.name}</strong> (Administrator)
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
            <button
              type="button"
              className={`tab-btn ${tab === "logs" ? "active" : ""}`}
              onClick={() => {
                setTab("logs");
                setLogsPage(1);
                loadLogs();
              }}
            >
              Login Logs
            </button>
          </div>

          <div className="admin-toolbar-right">
            <input
              type="search"
              className="auth-input admin-search"
              placeholder={
                tab === "students"
                  ? "Search name or ID..."
                  : tab === "logs"
                    ? "Search user, role, event..."
                    : "Search name, ID, email..."
              }
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setStudentsPage(1);
                setStaffPage(1);
                setLogsPage(1);
              }}
            />
            {tab === "students" ? (
              <button
                type="button"
                className="ppdk-primary-btn"
                onClick={openCreateStudent}
              >
                + Add Student
              </button>
            ) : tab === "staff" ? (
              <button
                type="button"
                className="ppdk-primary-btn"
                onClick={openCreateStaff}
              >
                + Add Staff
              </button>
            ) : (
              <button
                type="button"
                className="ppdk-secondary-btn"
                onClick={() => {
                  setLogsPage(1);
                  loadLogs();
                }}
                disabled={logsLoading}
              >
                {logsLoading ? "Refreshing..." : "Refresh Logs"}
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <p className="staff-empty">Loading accounts...</p>
        ) : tab === "students" ? (
          <>
            <div className="student-filters logs-filters-row">
              <div className="logs-filters-left">
                <select
                  className="auth-input filter-select"
                  aria-label="Filter by support needs"
                  value={supportFilter}
                  onChange={(e) => {
                    setSupportFilter(e.target.value);
                    setStudentsPage(1);
                  }}
                >
                  <option value="all">All Support Needs</option>
                  {SPECIAL_NEED_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>

                <select
                  className="auth-input filter-select"
                  aria-label="Filter by learning preference"
                  value={preferenceFilter}
                  onChange={(e) => {
                    setPreferenceFilter(e.target.value);
                    setStudentsPage(1);
                  }}
                >
                  <option value="all">All Learning Preferences</option>
                  {LEARNING_PREFERENCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>

                {hasActiveStudentFilters && (
                  <button
                    type="button"
                    className="row-btn"
                    onClick={() => {
                      setSearch("");
                      setSupportFilter("all");
                      setPreferenceFilter("all");
                      setStudentsPage(1);
                    }}
                  >
                    Clear Filters
                  </button>
                )}
              </div>

              {renderEntriesControl(
                studentsPageSize,
                setStudentsPageSize,
                setStudentsPage,
                "Student entries per page"
              )}
            </div>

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
                {studentsPager.pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="table-empty">
                      No matching student accounts.
                    </td>
                  </tr>
                ) : (
                  studentsPager.pageItems.map((student) => {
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
                                setModalError("");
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

            {renderPaginationBar(
              studentsPager,
              filteredStudents.length,
              students.length,
              setStudentsPage
            )}
          </>
        ) : tab === "staff" ? (
          <>
            <div className="student-filters logs-filters-row">
              <div className="logs-filters-left">
                <select
                  className="auth-input filter-select"
                  aria-label="Filter by staff role"
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setStaffPage(1);
                  }}
                >
                  <option value="all">All Roles</option>
                  <option value="teacher">Teacher</option>
                  <option value="admin">Administrator</option>
                </select>

                {hasActiveStaffFilters && (
                  <button
                    type="button"
                    className="row-btn"
                    onClick={() => {
                      setSearch("");
                      setRoleFilter("all");
                      setStaffPage(1);
                    }}
                  >
                    Clear Filters
                  </button>
                )}
              </div>

              {renderEntriesControl(
                staffPageSize,
                setStaffPageSize,
                setStaffPage,
                "Staff entries per page"
              )}
            </div>

            <div className="table-wrap">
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
                {staffPager.pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="table-empty">
                      No matching staff accounts.
                    </td>
                  </tr>
                ) : (
                  staffPager.pageItems.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <strong>{member.name}</strong>
                        {member.displayName && (
                          <div className="log-sub-email">
                            Display: {member.displayName}
                          </div>
                        )}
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
                            className="row-btn"
                            onClick={() => {
                              setModalError("");
                              setPwTarget(member);
                              setNewStaffPassword("");
                            }}
                          >
                            Reset Password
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

            {renderPaginationBar(
              staffPager,
              filteredStaff.length,
              staff.length,
              setStaffPage
            )}
          </>
        ) : (
          <>
            <div className="student-filters logs-filters-row">
              <div className="logs-filters-left">
                <select
                  className="auth-input filter-select"
                  aria-label="Filter by login event"
                  value={eventFilter}
                  onChange={(e) => {
                    setEventFilter(e.target.value);
                    setLogsPage(1);
                  }}
                >
                  <option value="all">All Events</option>
                  {Object.entries(EVENT_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                <input
                  type="date"
                  className="auth-input filter-select"
                  aria-label="Filter by date"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setLogsPage(1);
                  }}
                />

                {hasActiveLogFilters && (
                  <button
                    type="button"
                    className="row-btn"
                    onClick={() => {
                      setSearch("");
                      setEventFilter("all");
                      setDateFilter("");
                      setLogsPage(1);
                    }}
                  >
                    Clear Filters
                  </button>
                )}
              </div>

              {renderEntriesControl(
                logsPageSize,
                setLogsPageSize,
                setLogsPage,
                "Entries per page"
              )}
            </div>

            <div className="table-wrap">
            {logsError ? (
              <div className="auth-error-box" role="alert">
                {logsError}
              </div>
            ) : logsLoading && logs.length === 0 ? (
              <p className="staff-empty">Loading login activity...</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>User</th>
                    <th>Role</th>
                    <th>Event</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logsPager.pageItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="table-empty">
                        {logs.length === 0
                          ? "No login activity recorded yet."
                          : "No login logs match your current filters."}
                      </td>
                    </tr>
                  ) : (
                    logsPager.pageItems.map((log) => (
                      <tr key={log.id}>
                        <td className="log-time">{formatLogTime(log.createdAt)}</td>
                        <td>
                          <strong>{log.userName || log.userEmail || "Unknown"}</strong>
                          {log.userName && log.userEmail && (
                            <div className="log-sub-email">{log.userEmail}</div>
                          )}
                        </td>
                        <td>
                          <span className={`role-tag ${log.role}`}>
                            {log.role}
                          </span>
                        </td>
                        <td>
                          <span className={`log-badge ${log.eventType}`}>
                            {EVENT_LABELS[log.eventType] || log.eventType}
                          </span>
                        </td>
                        <td>{log.details || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
            </div>

            {!logsError && !(logsLoading && logs.length === 0) &&
              renderPaginationBar(
                logsPager,
                filteredLogs.length,
                logs.length,
                setLogsPage
              )}
          </>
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
                {STUDENT_AVATARS.map((item) => {
                  const usedBy = students.find(
                    (s) => s.avatarKey === item.key && s.id !== editingStudentId
                  );
                  return (
                    <button
                      key={item.key}
                      type="button"
                      title={
                        usedBy
                          ? `${item.label} (used by ${usedBy.name})`
                          : item.label
                      }
                      className={`avatar-pick-btn ${studentForm.avatarKey === item.key ? "selected" : ""} ${usedBy ? "used" : ""}`}
                      style={{ backgroundColor: item.bg }}
                      onClick={() =>
                        setStudentForm((p) => ({ ...p, avatarKey: item.key }))
                      }
                    >
                      {item.emoji}
                    </button>
                  );
                })}
              </div>
              {(() => {
                const usedBy = students.find(
                  (s) =>
                    s.avatarKey === studentForm.avatarKey &&
                    s.id !== editingStudentId
                );
                return usedBy ? (
                  <small className="form-help">
                    Already chosen by <strong>{usedBy.name}</strong> — consider
                    picking another avatar.
                  </small>
                ) : null;
              })()}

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

              {modalError && (
                <div className="auth-error-box" role="alert">
                  {modalError}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => {
                    setModalError("");
                    setStudentModalOpen(false);
                  }}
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
              Enter a new 4-digit PIN. Existing sessions will be logged out.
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
              {modalError && (
                <div className="auth-error-box" role="alert">
                  {modalError}
                </div>
              )}
              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => {
                    setModalError("");
                    setPinTarget(null);
                  }}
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

      {/* Reset Staff Password Modal */}
      {pwTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card small">
            <h2>Reset Password</h2>
            <p className="staff-hint">
              Set a new password for{" "}
              <strong>{pwTarget.displayName || pwTarget.name}</strong> (
              {pwTarget.email}).
            </p>
            <form className="auth-form" onSubmit={handleResetStaffPassword}>
              <label className="auth-label">New Password (min 8 chars)</label>
              <input
                type="password"
                className="auth-input"
                minLength={8}
                placeholder="Enter new password"
                value={newStaffPassword}
                onChange={(e) => setNewStaffPassword(e.target.value)}
                required
              />
              {modalError && (
                <div className="auth-error-box" role="alert">
                  {modalError}
                </div>
              )}
              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => {
                    setModalError("");
                    setPwTarget(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="ppdk-primary-btn" disabled={saving}>
                  {saving ? "Updating..." : "Update Password"}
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
                  <label className="auth-label">Role</label>
                  <select
                    className="auth-input"
                    value={staffForm.role}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setStaffForm((p) => ({
                        ...p,
                        role: nextRole,
                        staffCode: editingStaffId
                          ? p.staffCode
                          : getNextCode(
                              nextRole === "admin" ? "ADM" : "TCH",
                              staff,
                              "staffCode"
                            ),
                      }));
                    }}
                  >
                    <option value="teacher">Teacher</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
                <div>
                  <label className="auth-label">Staff ID</label>
                  <input
                    className="auth-input"
                    value={staffForm.staffCode}
                    onChange={(e) =>
                      setStaffForm((p) => ({ ...p, staffCode: e.target.value }))
                    }
                    placeholder={staffForm.role === "admin" ? "ADM-002" : "TCH-003"}
                  />
                </div>
              </div>

              <div className="form-two-col">
                <div>
                  <label className="auth-label">Full Name</label>
                  <input
                    className="auth-input"
                    value={staffForm.name}
                    onChange={(e) =>
                      setStaffForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="e.g. Siti Binti Abdullah"
                    required
                  />
                </div>
                <div>
                  <label className="auth-label">Display Name (optional)</label>
                  <input
                    className="auth-input"
                    value={staffForm.displayName}
                    onChange={(e) =>
                      setStaffForm((p) => ({ ...p, displayName: e.target.value }))
                    }
                    placeholder="e.g. Cikgu Siti"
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

              {modalError && (
                <div className="auth-error-box" role="alert">
                  {modalError}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => {
                    setModalError("");
                    setStaffModalOpen(false);
                  }}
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === "student"
            ? "Delete Student Account?"
            : "Remove Staff Account?"
        }
        message={
          deleteTarget?.type === "student"
            ? `Are you sure you want to delete "${deleteTarget.item.name}" (${deleteTarget.item.studentCode})? This action cannot be undone.`
            : deleteTarget
              ? `Are you sure you want to remove "${deleteTarget.item.name}" (${deleteTarget.item.email})? This action cannot be undone.`
              : ""
        }
        confirmLabel={deleteTarget?.type === "student" ? "Delete" : "Remove"}
        loading={saving}
        error={modalError}
        onCancel={() => {
          setModalError("");
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default AdminPanel;
