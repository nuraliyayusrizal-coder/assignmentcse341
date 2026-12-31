import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getAllStudents } from "../../services/userService";
import {
  assignActivity,
  deleteAssignment,
  deleteReport,
  generateProgressReport,
  getAssignments,
  getModule2Catalog, // Import read-only helper from Module 2 catalog
  getReports,
  getStudentProgressFromModule4, // Import read-only helper from Module 4 progress
  updateAssignmentStatus,
  updateReport,
} from "../../services/teacherService";
import { getAvatarMeta } from "../../constants/avatars";
import "./TeacherDashboard.css";

const CATEGORIES = [
  "Literacy",
  "Numeracy",
  "Cognitive",
  "Communication",
  "Basic Living",
  "Social Skills",
];

// Fallback 18 activities matching Module 2's 6 categories
const ACTIVITY_PRESETS = [
  { title: "Arrange the Letters", category: "Literacy" },
  { title: "Complete the Word", category: "Literacy" },
  { title: "Match the Letter", category: "Literacy" },
  { title: "Choose the Number", category: "Numeracy" },
  { title: "Count the Objects", category: "Numeracy" },
  { title: "Simple Addition", category: "Numeracy" },
  { title: "Follow the Instructions", category: "Cognitive" },
  { title: "Guess the Shape", category: "Cognitive" },
  { title: "Match the Colour", category: "Cognitive" },
  { title: "How Do You Feel?", category: "Communication" },
  { title: "What Is It Used For?", category: "Communication" },
  { title: "What Should I Say?", category: "Communication" },
  { title: "Daily Routine", category: "Basic Living" },
  { title: "Household Chores", category: "Basic Living" },
  { title: "Personal Hygiene", category: "Basic Living" },
  { title: "Making Friends", category: "Social Skills" },
  { title: "Social Situations", category: "Social Skills" },
  { title: "Understanding Emotions", category: "Social Skills" },
];

const PERIOD_OPTIONS = ["Weekly", "Monthly", "Term / Semester", "Custom"];

const PASTEL_THEMES = {
  pink: { bar: "#f472b6", soft: "#fce7f3", text: "#be185d" },
  sky: { bar: "#38bdf8", soft: "#e0f2fe", text: "#0369a1" },
  mint: { bar: "#34d399", soft: "#d1fae5", text: "#047857" },
  peach: { bar: "#fb923c", soft: "#ffedd5", text: "#c2410c" },
  lavender: { bar: "#a78bfa", soft: "#ede9fe", text: "#6d28d9" },
  lemon: { bar: "#facc15", soft: "#fef9c3", text: "#a16207" },
};

function parseHexRgb(hex) {
  const clean = String(hex || "").replace("#", "").trim();
  if (clean.length !== 6) return null;
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return null;
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function getAvatarPastelTheme(student) {
  const avatarKey = String(student?.avatarKey || "").toLowerCase();
  const name = String(student?.name || "").toLowerCase();
  const bg = String(getAvatarMeta(student?.avatarKey)?.bg || "").toLowerCase();

  // 1) Direct key/name hints for common roster avatars
  if (avatarKey.includes("cat") || name.includes("amina")) return PASTEL_THEMES.pink;
  if (avatarKey.includes("dolphin") || name.includes("adam")) return PASTEL_THEMES.sky;
  if (avatarKey.includes("dino") || name.includes("daniel")) return PASTEL_THEMES.mint;
  if (avatarKey.includes("bear") || name.includes("haziq")) return PASTEL_THEMES.peach;
  if (avatarKey.includes("bunny") || avatarKey.includes("rabbit") || name.includes("siti")) {
    return PASTEL_THEMES.lavender;
  }

  // 2) Hex RGB hue detection from avatar.bg
  const rgb = parseHexRgb(bg);
  if (rgb) {
    const { r, g, b } = rgb;
    if (r > g + 25 && b > g + 10 && r >= b) return PASTEL_THEMES.pink;
    if (b > r + 15 && b >= g) return PASTEL_THEMES.sky;
    if (g > r + 12 && g >= b) return PASTEL_THEMES.mint;
    if (r > b + 45 && g > b + 15 && r > g) return PASTEL_THEMES.peach;
    if (r > 180 && g > 170 && b < 150) return PASTEL_THEMES.lemon;
    if (b > g + 10 && r > g) return PASTEL_THEMES.lavender;
  }

  // 3) Keyword fallback
  if (bg.includes("pink") || bg.includes("rose") || bg.includes("fce7f3") || bg.includes("fbcfe8")) {
    return PASTEL_THEMES.pink;
  }
  if (bg.includes("blue") || bg.includes("sky") || bg.includes("dbeafe") || bg.includes("e0f2fe")) {
    return PASTEL_THEMES.sky;
  }
  if (bg.includes("green") || bg.includes("mint") || bg.includes("d1fae5") || bg.includes("dcfce7")) {
    return PASTEL_THEMES.mint;
  }
  if (bg.includes("orange") || bg.includes("peach") || bg.includes("amber") || bg.includes("ffedd5")) {
    return PASTEL_THEMES.peach;
  }
  if (bg.includes("yellow") || bg.includes("lemon") || bg.includes("fef9c3")) {
    return PASTEL_THEMES.lemon;
  }

  return PASTEL_THEMES.lavender;
}

function defaultLabelForPeriodType(periodType) {
  if (periodType === "Weekly") return "Weekly Summary";
  if (periodType === "Term / Semester") return "Term 1 / 2026–2027";
  if (periodType === "Custom") return "Custom Range";
  return "December 2026";
}

function buildPeriodLabel(periodType, startDate, endDate, fallback) {
  const customLabel = String(fallback || "").trim();
  if (periodType === "Custom") {
    if (startDate && endDate) return `${startDate} to ${endDate}`;
    return customLabel || "Custom Range";
  }
  return customLabel || defaultLabelForPeriodType(periodType);
}

// Show a short readable badge (e.g. RPT-8888) while keeping the real UUID in the database
function formatReportBadge(id) {
  const raw = String(id || "").trim();
  if (!raw) return "RPT";
  if (/^RPT-/i.test(raw)) return raw;
  const compact = raw.replace(/-/g, "").slice(-4).toUpperCase();
  return `RPT-${compact}`;
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total < 60) return `${total} sec`;
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function formatSessionDate(iso) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function TeacherDashboard() {
  const navigate = useNavigate();
  const { user, role, logout } = useAuth();

  const [activeTab, setActiveTab] = useState("overview");
  const [students, setStudents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [reports, setReports] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [selectedStudentFilter, setSelectedStudentFilter] = useState("ALL");

  // Assign form state
  // Keep dynamic presets list with fallback to ACTIVITY_PRESETS
  const [activityPresets, setActivityPresets] = useState(ACTIVITY_PRESETS);
  const [assignStudentId, setAssignStudentId] = useState("");
  const [activityTitle, setActivityTitle] = useState("Match the Colour");
  const [category, setCategory] = useState("Cognitive");
  const [dueDate, setDueDate] = useState("2027-01-10");
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Report generator state
  const [reportStudentId, setReportStudentId] = useState("");
  const [periodType, setPeriodType] = useState("Monthly");
  const [periodLabel, setPeriodLabel] = useState("December 2026");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [strengths, setStrengths] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  // Inline edit report state
  const [editingReportId, setEditingReportId] = useState(null);
  const [editForm, setEditForm] = useState({
    periodType: "Monthly",
    periodLabel: "",
    startDate: "",
    endDate: "",
    strengths: "",
    recommendations: "",
  });
  const [savingReportEdit, setSavingReportEdit] = useState(false);

  // Print mode state: null = overall reports, reportId = single student report
  const [printingReportId, setPrintingReportId] = useState(null);

  // Student Progress modal state (read-only from Module 4)
  const [progressStudent, setProgressStudent] = useState(null);
  const [progressData, setProgressData] = useState(null);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [progressError, setProgressError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboardData() {
      setLoading(true);
      setError("");
      try {
        // Load Module 2 presets once when dashboard opens
        const [studentList, assignmentList, reportList, module2List] =
          await Promise.all([
            getAllStudents(),
            getAssignments().catch(() => []),
            getReports().catch(() => []),
            getModule2Catalog().catch(() => []),
          ]);

        if (!active) return;

        setStudents(studentList);
        if (studentList.length > 0) {
          const defaultId = studentList[0].studentCode || studentList[0].id;
          setAssignStudentId((prev) => prev || defaultId);
          setReportStudentId((prev) => prev || defaultId);
        }

        setAssignments(assignmentList);
        // Reverse so older reports sit on top and the latest sits at the bottom
        setReports([...reportList].reverse());

        // Sort Module 2 presets A-Z so the dropdown is in alphabetical order
        if (module2List && module2List.length > 0) {
          const sortedPresets = [...module2List].sort((a, b) =>
            a.title.localeCompare(b.title)
          );
          setActivityPresets(sortedPresets);
          setActivityTitle((prev) => {
            const exists = sortedPresets.some((p) => p.title === prev);
            const chosenTitle = exists ? prev : sortedPresets[0].title;
            const matched =
              sortedPresets.find((p) => p.title === chosenTitle) ||
              sortedPresets[0];
            if (matched) setCategory(matched.category);
            return chosenTitle;
          });
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Could not load teacher dashboard data.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      active = false;
    };
  }, []);

  const filteredAssignments = useMemo(() => {
    if (selectedStudentFilter === "ALL") return assignments;
    return assignments.filter((a) => a.studentId === selectedStudentFilter);
  }, [assignments, selectedStudentFilter]);

  const filteredReports = useMemo(() => {
    if (selectedStudentFilter === "ALL") return reports;
    return reports.filter((r) => r.studentId === selectedStudentFilter);
  }, [reports, selectedStudentFilter]);

  const computedStats = useMemo(() => {
    const total = assignments.length;
    const completed = assignments.filter((a) => a.status === "Completed").length;
    const inProgress = assignments.filter(
      (a) => a.status === "In Progress"
    ).length;
    const assigned = assignments.filter((a) => a.status === "Assigned").length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      rosterCount: students.length,
      totalAssignments: total,
      completedAssignments: completed,
      inProgressAssignments: inProgress,
      pendingAssignments: assigned,
      completionRate: rate,
      reportCount: reports.length,
    };
  }, [students, assignments, reports]);

  const findStudentName = (codeOrId) => {
    const found = students.find(
      (s) => s.studentCode === codeOrId || String(s.id) === String(codeOrId)
    );
    return found ? found.name : codeOrId;
  };

  const handleOpenProgress = async (student) => {
    setProgressStudent(student);
    setProgressData(null);
    setProgressError("");
    setLoadingProgress(true);
    try {
      const data = await getStudentProgressFromModule4(student.id);
      if (!data) {
        setProgressError("No progress log found for this student yet.");
      } else {
        setProgressData(data);
      }
    } catch (err) {
      setProgressError(err.message || "Could not load student progress.");
    } finally {
      setLoadingProgress(false);
    }
  };

  const handleCloseProgress = () => {
    setProgressStudent(null);
    setProgressData(null);
    setProgressError("");
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignStudentId || !activityTitle.trim()) return;

    setSubmittingAssign(true);
    setNotice("");
    setError("");
    try {
      const created = await assignActivity({
        studentId: assignStudentId,
        studentName: findStudentName(assignStudentId),
        activityTitle: activityTitle.trim(),
        category,
        dueDate,
        assignedBy: user?.name || "Teacher",
      });
      setAssignments((prev) => [created, ...prev]);
      setNotice(`Activity assigned to ${created.studentName}.`);
    } catch (err) {
      setError(err.message || "Failed to assign activity.");
    } finally {
      setSubmittingAssign(false);
    }
  };

  const handleStatusChange = async (assignmentId, nextStatus) => {
    setError("");
    try {
      const updated = await updateAssignmentStatus(assignmentId, nextStatus);
      setAssignments((prev) =>
        prev.map((item) => (item.id === assignmentId ? updated : item))
      );
    } catch (err) {
      setError(err.message || "Could not update assignment status.");
    }
  };

  const handleDeleteAssignment = async (assignmentId) => {
    setError("");
    try {
      await deleteAssignment(assignmentId);
      setAssignments((prev) => prev.filter((item) => item.id !== assignmentId));
      setNotice("Assignment removed.");
    } catch (err) {
      setError(err.message || "Could not delete assignment.");
    }
  };

  const handlePeriodTypeChange = (nextType) => {
    setPeriodType(nextType);
    if (nextType === "Weekly") setPeriodLabel("Weekly Summary");
    else if (nextType === "Monthly") setPeriodLabel("December 2026");
    else if (nextType === "Term / Semester") setPeriodLabel("Term 1 / 2026–2027");
    else setPeriodLabel(buildPeriodLabel("Custom", startDate, endDate, ""));
  };

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    if (!reportStudentId) return;

    if (periodType === "Custom" && startDate && endDate && startDate > endDate) {
      setError("Start date cannot be later than end date.");
      return;
    }

    setSubmittingReport(true);
    setNotice("");
    setError("");
    try {
      // Find the student's UUID to load real progress from Module 4
      const targetStudent = students.find(
        (s) =>
          s.studentCode === reportStudentId ||
          String(s.id) === String(reportStudentId)
      );
      const module4Data = targetStudent?.id
        ? await getStudentProgressFromModule4(targetStudent.id)
        : null;

      // Keep assignment-based calculation as fallback if Module 4 has no sessions yet
      const studentItems = assignments.filter(
        (a) => a.studentId === reportStudentId
      );
      const completedCount = studentItems.filter(
        (a) => a.status === "Completed"
      ).length;
      const fallbackCompletionRate =
        studentItems.length > 0
          ? Math.round((completedCount / studentItems.length) * 100)
          : 0;

      const completionRate =
        module4Data?.summary?.totalSessions > 0
          ? Math.round(module4Data.summary.completionRate)
          : fallbackCompletionRate;
      const averageScore =
        module4Data?.summary?.totalSessions > 0
          ? Math.round(module4Data.summary.averageScore)
          : studentItems.length > 0
          ? 80
          : 0;

      const resolvedLabel = buildPeriodLabel(
        periodType,
        startDate,
        endDate,
        periodLabel
      );

      const created = await generateProgressReport({
        studentId: reportStudentId,
        studentName: findStudentName(reportStudentId),
        periodType,
        periodLabel: resolvedLabel,
        startDate: periodType === "Custom" ? startDate : "",
        endDate: periodType === "Custom" ? endDate : "",
        completionRate,
        averageScore,
        strengths: strengths.trim() || "Engaged with guided learning tasks.",
        recommendations:
          recommendations.trim() || "Continue short daily practice sessions.",
        generatedBy: user?.name || "Teacher",
      });

      // Append so the newest report sits at the bottom
      setReports((prev) => [...prev, created]);
      setStrengths("");
      setRecommendations("");
      setNotice(
        `Report ${formatReportBadge(created.id)} generated for ${created.studentName}.`
      );
    } catch (err) {
      setError(err.message || "Failed to generate report.");
    } finally {
      setSubmittingReport(false);
    }
  };

  const startEditingReport = (report) => {
    setEditingReportId(report.id);
    setEditForm({
      periodType: report.periodType || "Monthly",
      periodLabel: report.periodLabel || "",
      startDate: report.startDate || "",
      endDate: report.endDate || "",
      strengths: report.strengths || "",
      recommendations: report.recommendations || "",
    });
  };

  const handleSaveReportEdit = async (reportId) => {
    if (
      editForm.periodType === "Custom" &&
      editForm.startDate &&
      editForm.endDate &&
      editForm.startDate > editForm.endDate
    ) {
      setError("Start date cannot be later than end date.");
      return;
    }

    setSavingReportEdit(true);
    setError("");
    setNotice("");
    try {
      const isCustom = editForm.periodType === "Custom";
      const resolvedLabel = buildPeriodLabel(
        editForm.periodType,
        isCustom ? editForm.startDate : "",
        isCustom ? editForm.endDate : "",
        editForm.periodLabel
      );
      const updated = await updateReport(reportId, {
        ...editForm,
        startDate: isCustom ? editForm.startDate : "",
        endDate: isCustom ? editForm.endDate : "",
        periodLabel: resolvedLabel,
      });
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? updated : r))
      );
      setEditingReportId(null);
      setNotice(`Report ${formatReportBadge(reportId)} updated.`);
    } catch (err) {
      setError(err.message || "Failed to update report.");
    } finally {
      setSavingReportEdit(false);
    }
  };

  const handleDeleteReport = async (reportId) => {
    if (!window.confirm(`Delete report ${formatReportBadge(reportId)}?`)) return;
    setError("");
    try {
      await deleteReport(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      if (editingReportId === reportId) setEditingReportId(null);
      setNotice(`Report ${formatReportBadge(reportId)} deleted.`);
    } catch (err) {
      setError(err.message || "Failed to delete report.");
    }
  };

  const handlePrintAllReports = () => {
    setPrintingReportId(null);
    setTimeout(() => window.print(), 50);
  };

  const handlePrintSingleReport = (reportId) => {
    setPrintingReportId(reportId);
    const cleanup = () => {
      setPrintingReportId(null);
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setPrintingReportId(null);
        window.removeEventListener("afterprint", cleanup);
      }, 1000);
    }, 50);
  };

  const handleExportCsv = () => {
    const rows = [
      [
        "Report ID",
        "Student",
        "Period Type",
        "Period",
        "Completion Rate (%)",
        "Average Score",
        "Generated Date",
        "Strengths",
        "Recommendations",
      ],
      ...filteredReports.map((r) => [
        r.id,
        r.studentName,
        r.periodType || "Monthly",
        r.periodLabel,
        r.completionRate,
        r.averageScore,
        r.generatedDate,
        r.strengths || "",
        r.recommendations || "",
      ]),
    ];

    const csvContent = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ppdk-progress-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const statusTotal = Math.max(1, computedStats.totalAssignments);
  const completedPct = Math.round(
    (computedStats.completedAssignments / statusTotal) * 100
  );
  const inProgressPct = Math.round(
    (computedStats.inProgressAssignments / statusTotal) * 100
  );
  const pendingPct = Math.round(
    (computedStats.pendingAssignments / statusTotal) * 100
  );

  const modalStudentTasks = useMemo(() => {
    if (!progressStudent) return [];
    const code = progressStudent.studentCode || progressStudent.id;
    return assignments.filter(
      (a) =>
        a.studentId === code || String(a.studentId) === String(progressStudent.id)
    );
  }, [progressStudent, assignments]);

  const modalStudentTheme = useMemo(() => {
    if (!progressStudent) return getAvatarPastelTheme(null);
    return getAvatarPastelTheme(progressStudent);
  }, [progressStudent]);

  const teacherDisplayName =
    user?.name === "Cikgu Nurul"
      ? "Nurul Binti Mahmud"
      : user?.name || "Nurul Binti Mahmud";

  const printingReportObj = useMemo(
    () => reports.find((r) => r.id === printingReportId) || null,
    [reports, printingReportId]
  );

  return (
    <div
      className={`staff-page ${
        printingReportId ? "printing-single-report" : "printing-all-reports"
      }`}
    >
      <header className="staff-topbar">
        <div>
          <h1>Teacher Dashboard</h1>
          <p>
            Welcome, <strong>{teacherDisplayName}</strong> ({user?.email})
          </p>
        </div>
        <div className="staff-topbar-actions no-print">
          {role === "admin" && (
            <button
              type="button"
              className="ppdk-secondary-btn"
              onClick={() => navigate("/admin")}
            >
              Admin Panel
            </button>
          )}
          <button
            type="button"
            className="ppdk-secondary-btn"
            onClick={() => navigate("/dashboard")}
          >
            Preview Student View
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

      <nav className="module-tabs no-print" aria-label="Module 5 Sections">
        <button
          type="button"
          className={`module-tab ${activeTab === "overview" ? "active" : ""}`}
          onClick={() => setActiveTab("overview")}
        >
          Overview & Roster
        </button>
        <button
          type="button"
          className={`module-tab ${activeTab === "assign" ? "active" : ""}`}
          onClick={() => setActiveTab("assign")}
        >
          Assign Activity ({assignments.length})
        </button>
        <button
          type="button"
          className={`module-tab ${activeTab === "reports" ? "active" : ""}`}
          onClick={() => setActiveTab("reports")}
        >
          Reports ({reports.length})
        </button>
      </nav>

      {notice && (
        <div className="module-notice no-print" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="auth-error-box" role="alert">
          {error}
        </div>
      )}

      <section className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Students</span>
          <strong className="kpi-value">{computedStats.rosterCount}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Assigned Tasks</span>
          <strong className="kpi-value">{computedStats.totalAssignments}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Completed</span>
          <strong className="kpi-value">{computedStats.completedAssignments}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Completion Rate</span>
          <strong className="kpi-value">{computedStats.completionRate}%</strong>
        </article>
      </section>

      {activeTab === "overview" && (
        <>
          {/* Class Visual Overview Charts */}
          <section className="staff-panel">
            <div className="staff-panel-head">
              <h2>Class Progress Overview</h2>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "16px",
              }}
            >
              <div
                style={{
                  background: "#f8f7ff",
                  borderRadius: "14px",
                  padding: "16px",
                  border: "1px solid #ebe7ff",
                }}
              >
                <h3 style={{ margin: "0 0 12px", fontSize: "0.98rem" }}>
                  Assignment Status Breakdown
                </h3>
                {[
                  {
                    label: "Completed",
                    count: computedStats.completedAssignments,
                    pct: computedStats.totalAssignments > 0 ? completedPct : 0,
                    color: "#22c55e",
                  },
                  {
                    label: "In Progress",
                    count: computedStats.inProgressAssignments,
                    pct: computedStats.totalAssignments > 0 ? inProgressPct : 0,
                    color: "#f59e0b",
                  },
                  {
                    label: "Assigned",
                    count: computedStats.pendingAssignments,
                    pct: computedStats.totalAssignments > 0 ? pendingPct : 0,
                    color: "#7c3aed",
                  },
                ].map((bar) => (
                  <div key={bar.label} style={{ marginBottom: "10px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.86rem",
                        marginBottom: "4px",
                      }}
                    >
                      <span>{bar.label}</span>
                      <strong>
                        {bar.count} ({bar.pct}%)
                      </strong>
                    </div>
                    <div
                      style={{
                        height: "10px",
                        borderRadius: "999px",
                        background: "#e9e5ff",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${bar.pct}%`,
                          height: "100%",
                          background: bar.color,
                          borderRadius: "999px",
                          transition: "width 0.3s ease",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  background: "#f8f7ff",
                  borderRadius: "14px",
                  padding: "16px",
                  border: "1px solid #ebe7ff",
                }}
              >
                <h3 style={{ margin: "0 0 12px", fontSize: "0.98rem" }}>
                  Task Completion by Student
                </h3>
                {students.length === 0 ? (
                  <p className="staff-empty">No student data yet.</p>
                ) : (
                  students.map((student) => {
                    const code = student.studentCode || student.id;
                    const studentTasks = assignments.filter(
                      (a) => a.studentId === code
                    );
                    const doneTasks = studentTasks.filter(
                      (a) => a.status === "Completed"
                    ).length;
                    const pct =
                      studentTasks.length > 0
                        ? Math.round((doneTasks / studentTasks.length) * 100)
                        : 0;
                    const theme = getAvatarPastelTheme(student);

                    return (
                      <div key={student.id} style={{ marginBottom: "10px" }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "0.86rem",
                            marginBottom: "4px",
                          }}
                        >
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <span
                              style={{
                                width: "10px",
                                height: "10px",
                                borderRadius: "999px",
                                backgroundColor: theme.bar,
                                display: "inline-block",
                              }}
                            />
                            {student.name}
                          </span>
                          <strong style={{ color: theme.text }}>
                            {doneTasks}/{studentTasks.length} ({pct}%)
                          </strong>
                        </div>
                        <div
                          style={{
                            height: "10px",
                            borderRadius: "999px",
                            backgroundColor: theme.soft,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${pct}%`,
                              height: "100%",
                              backgroundColor: theme.bar,
                              borderRadius: "999px",
                              transition: "width 0.3s ease",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          <section className="staff-panel">
            <div className="staff-panel-head">
              <h2>Student Roster ({students.length})</h2>
            </div>

            {loading ? (
              <p className="staff-empty">Loading student roster...</p>
            ) : students.length === 0 ? (
              <p className="staff-empty">No student accounts registered yet.</p>
            ) : (
              <div className="roster-grid">
                {students.map((student) => {
                  const avatar = getAvatarMeta(student.avatarKey);
                  const code = student.studentCode || student.id;
                  const studentTasks = assignments.filter(
                    (a) => a.studentId === code
                  );
                  const doneTasks = studentTasks.filter(
                    (a) => a.status === "Completed"
                  ).length;
                  const theme = getAvatarPastelTheme(student);

                  return (
                    <article key={student.id} className="roster-card">
                      <div
                        className="roster-avatar"
                        style={{ backgroundColor: avatar.bg }}
                      >
                        <span aria-hidden="true">{avatar.emoji}</span>
                      </div>
                      <div className="roster-info">
                        <h3>
                          {student.name}{" "}
                          <span
                            className={`status-dot ${student.isActive ? "active" : "inactive"}`}
                          >
                            {student.isActive ? "Active" : "Inactive"}
                          </span>
                        </h3>
                        <p className="roster-code">{student.studentCode}</p>
                        <p className="roster-meta">{student.specialNeedType}</p>
                        <p className="roster-meta">
                          Prefers: {student.learningPreference}
                        </p>
                        <p className="roster-meta">
                          Tasks: {doneTasks}/{studentTasks.length} completed
                        </p>
                        <button
                          type="button"
                          className="mini-secondary-btn no-print"
                          style={{
                            marginTop: "8px",
                            backgroundColor: theme.soft,
                            color: theme.text,
                            border: `1.5px solid ${theme.bar}`,
                            fontWeight: 700,
                          }}
                          onClick={() => handleOpenProgress(student)}
                        >
                          View Progress →
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <div className="teacher-bottom-grid no-print">
            <section className="staff-panel question-link-panel">
              <div className="q-panel-icon" aria-hidden="true">
                📝
              </div>
              <h2>Learning Questions</h2>
              <p className="staff-hint">
                Add, edit, or remove quiz questions across all 6 learning categories.
              </p>
              <button
                type="button"
                className="ppdk-primary-btn full"
                onClick={() => navigate("/teacher/questions")}
              >
                Manage Questions →
              </button>
            </section>
          </div>
        </>
      )}

      {activeTab === "assign" && (
        <>
          <section className="staff-panel no-print">
            <div className="staff-panel-head">
              <h2>Assign Learning Activity</h2>
            </div>

            <form className="module-form-grid" onSubmit={handleAssignSubmit}>
              <label className="module-field">
                <span>Student</span>
                <select
                  value={assignStudentId}
                  onChange={(e) => setAssignStudentId(e.target.value)}
                  required
                >
                  {students.map((s) => {
                    const code = s.studentCode || s.id;
                    return (
                      <option key={s.id} value={code}>
                        {s.name} ({code})
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="module-field">
                <span>Preset Activity</span>
                {/* Show activities sorted A-Z and auto-update category */}
                <select
                  value={activityTitle}
                  onChange={(e) => {
                    const chosen = activityPresets.find(
                      (p) => p.title === e.target.value
                    );
                    setActivityTitle(e.target.value);
                    if (chosen) setCategory(chosen.category);
                  }}
                >
                  {[...activityPresets]
                    .sort((a, b) => a.title.localeCompare(b.title))
                    .map((p) => (
                      <option key={`${p.category}-${p.title}`} value={p.title}>
                        {p.title}
                      </option>
                    ))}
                </select>
              </label>

              <label className="module-field">
                <span>Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="module-field">
                <span>Due Date</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </label>

              <div className="module-form-submit">
                <button
                  type="submit"
                  className="module-primary-btn"
                  disabled={submittingAssign}
                >
                  {submittingAssign ? "Assigning..." : "Assign Activity"}
                </button>
              </div>
            </form>
          </section>

          <section className="staff-panel">
            <div className="staff-panel-head">
              <h2>Assigned Activities ({filteredAssignments.length})</h2>
              <select
                className="module-filter-select"
                value={selectedStudentFilter}
                onChange={(e) => setSelectedStudentFilter(e.target.value)}
              >
                <option value="ALL">All Students</option>
                {students.map((s) => {
                  const code = s.studentCode || s.id;
                  return (
                    <option key={s.id} value={code}>
                      {s.name} ({code})
                    </option>
                  );
                })}
              </select>
            </div>

            {filteredAssignments.length === 0 ? (
              <p className="staff-empty">No activities assigned yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="module-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Activity</th>
                      <th>Category</th>
                      <th>Due Date</th>
                      <th>Status</th>
                      <th className="no-print">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAssignments.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.studentName}</strong>{" "}
                          <span className="muted-code">({item.studentId})</span>
                        </td>
                        <td>{item.activityTitle}</td>
                        <td>{item.category}</td>
                        <td>{item.dueDate || "-"}</td>
                        <td>
                          <select
                            className="status-select"
                            value={item.status}
                            onChange={(e) =>
                              handleStatusChange(item.id, e.target.value)
                            }
                          >
                            <option value="Assigned">Assigned</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                          </select>
                        </td>
                        <td className="no-print">
                          <button
                            type="button"
                            className="mini-danger-btn"
                            onClick={() => handleDeleteAssignment(item.id)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {activeTab === "reports" && (
        <>
          <section className="staff-panel no-print">
            <div className="staff-panel-head">
              <h2>Generate Progress Report</h2>
              <div className="report-actions">
                <button
                  type="button"
                  className="module-secondary-btn"
                  onClick={handleExportCsv}
                  disabled={filteredReports.length === 0}
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  className="module-primary-btn"
                  onClick={handlePrintAllReports}
                >
                  Print / Save PDF
                </button>
              </div>
            </div>

            <form className="module-form-grid" onSubmit={handleGenerateReport}>
              <label className="module-field">
                <span>Student</span>
                <select
                  value={reportStudentId}
                  onChange={(e) => setReportStudentId(e.target.value)}
                  required
                >
                  {students.map((s) => {
                    const code = s.studentCode || s.id;
                    return (
                      <option key={s.id} value={code}>
                        {s.name} ({code})
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="module-field">
                <span>Period Type</span>
                <select
                  value={periodType}
                  onChange={(e) => handlePeriodTypeChange(e.target.value)}
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              {periodType === "Custom" ? (
                <>
                  <label className="module-field">
                    <span>From</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </label>
                  <label className="module-field">
                    <span>To</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </label>
                </>
              ) : (
                <label className="module-field">
                  <span>Period Label</span>
                  <input
                    type="text"
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    placeholder="e.g. December 2026"
                  />
                </label>
              )}

              <label className="module-field">
                <span>Strengths</span>
                <input
                  type="text"
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  placeholder="Visual attention, task completion..."
                />
              </label>

              <label className="module-field">
                <span>Recommendations</span>
                <input
                  type="text"
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
                  placeholder="Audio prompts, shorter sets..."
                />
              </label>

              <div className="module-form-submit">
                <button
                  type="submit"
                  className="module-primary-btn"
                  disabled={submittingReport}
                >
                  {submittingReport ? "Generating..." : "Generate Report"}
                </button>
              </div>
            </form>
          </section>

          <section className="staff-panel">
            <div className="print-only-header" style={{ display: "none" }}>
              <h2 style={{ margin: 0 }}>
                {printingReportObj
                  ? `PPDK USM — Individual Progress Report (${printingReportObj.studentName})`
                  : "PPDK USM — Student Progress Report"}
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: "0.9rem" }}>
                Prepared by: {teacherDisplayName} ·{" "}
                {printingReportObj
                  ? `Student: ${printingReportObj.studentName} (${printingReportObj.studentId}) · Ref: ${formatReportBadge(printingReportObj.id)}`
                  : `Filter: ${
                      selectedStudentFilter === "ALL"
                        ? "All Students"
                        : findStudentName(selectedStudentFilter)
                    }`}{" "}
                · Printed: {new Date().toLocaleDateString("en-MY")}
              </p>
            </div>

            <div className="staff-panel-head">
              <h2>
                {printingReportObj
                  ? "Individual Progress Report (1)"
                  : `Generated Reports (${filteredReports.length})`}
              </h2>
              <select
                className="module-filter-select no-print"
                value={selectedStudentFilter}
                onChange={(e) => setSelectedStudentFilter(e.target.value)}
              >
                <option value="ALL">All Students</option>
                {students.map((s) => {
                  const code = s.studentCode || s.id;
                  return (
                    <option key={s.id} value={code}>
                      {s.name} ({code})
                    </option>
                  );
                })}
              </select>
            </div>

            {filteredReports.length === 0 ? (
              <p className="staff-empty">No progress reports generated yet.</p>
            ) : (
              <div className="report-grid">
                {filteredReports.map((report) => {
                  const isEditing = editingReportId === report.id;
                  const isPrintingThis = printingReportId === report.id;
                  return (
                    <article
                      key={report.id}
                      className={`report-card ${isPrintingThis ? "is-printing" : ""}`}
                    >
                      <div className="report-card-head">
                        <div>
                          <h3>
                            {report.studentName}{" "}
                            <span className="muted-code">
                              ({report.studentId})
                            </span>
                          </h3>
                          <p className="roster-meta">
                            {report.periodType || "Monthly"} ·{" "}
                            {report.periodLabel} · Generated{" "}
                            {report.generatedDate}
                            {report.updatedAt ? " (Edited)" : ""}
                          </p>
                        </div>
                        <div className="report-card-tools no-print">
                          <span className="report-badge" title={report.id}>
                            {formatReportBadge(report.id)}
                          </span>
                          <button
                            type="button"
                            className="mini-secondary-btn"
                            onClick={() => handlePrintSingleReport(report.id)}
                          >
                            Print PDF
                          </button>
                          <button
                            type="button"
                            className="mini-secondary-btn"
                            onClick={() => startEditingReport(report)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="mini-danger-btn"
                            onClick={() => handleDeleteReport(report.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="report-metrics">
                        <span>Completion: {report.completionRate}%</span>
                        <span>Avg Score: {report.averageScore}</span>
                      </div>
                      <p className="roster-meta">
                        <strong>Reference:</strong> {formatReportBadge(report.id)} ·{" "}
                        {report.generatedBy || teacherDisplayName}
                      </p>

                      {isEditing ? (
                        <div className="report-edit-box no-print">
                          <label className="module-field">
                            <span>Period Type</span>
                            <select
                              value={editForm.periodType}
                              onChange={(e) => {
                                const nextType = e.target.value;
                                setEditForm((prev) => ({
                                  ...prev,
                                  periodType: nextType,
                                  periodLabel:
                                    nextType === "Custom"
                                      ? buildPeriodLabel(
                                          "Custom",
                                          prev.startDate,
                                          prev.endDate,
                                          ""
                                        )
                                      : defaultLabelForPeriodType(nextType),
                                }));
                              }}
                            >
                              {PERIOD_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </label>
                          {editForm.periodType === "Custom" ? (
                            <div className="report-edit-dates">
                              <label className="module-field">
                                <span>From</span>
                                <input
                                  type="date"
                                  value={editForm.startDate}
                                  onChange={(e) =>
                                    setEditForm((prev) => ({
                                      ...prev,
                                      startDate: e.target.value,
                                    }))
                                  }
                                />
                              </label>
                              <label className="module-field">
                                <span>To</span>
                                <input
                                  type="date"
                                  value={editForm.endDate}
                                  onChange={(e) =>
                                    setEditForm((prev) => ({
                                      ...prev,
                                      endDate: e.target.value,
                                    }))
                                  }
                                />
                              </label>
                            </div>
                          ) : (
                            <label className="module-field">
                              <span>Period Label</span>
                              <input
                                type="text"
                                value={editForm.periodLabel}
                                onChange={(e) =>
                                  setEditForm((prev) => ({
                                    ...prev,
                                    periodLabel: e.target.value,
                                  }))
                                }
                              />
                            </label>
                          )}
                          <label className="module-field">
                            <span>Strengths</span>
                            <input
                              type="text"
                              value={editForm.strengths}
                              onChange={(e) =>
                                setEditForm((prev) => ({
                                  ...prev,
                                  strengths: e.target.value,
                                }))
                              }
                            />
                          </label>
                          <label className="module-field">
                            <span>Recommendations</span>
                            <input
                              type="text"
                              value={editForm.recommendations}
                              onChange={(e) =>
                                setEditForm((prev) => ({
                                  ...prev,
                                  recommendations: e.target.value,
                                }))
                              }
                            />
                          </label>
                          <div className="report-actions">
                            <button
                              type="button"
                              className="module-primary-btn"
                              disabled={savingReportEdit}
                              onClick={() => handleSaveReportEdit(report.id)}
                            >
                              {savingReportEdit ? "Saving..." : "Save"}
                            </button>
                            <button
                              type="button"
                              className="module-secondary-btn"
                              onClick={() => setEditingReportId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="roster-meta">
                            <strong>Strengths:</strong> {report.strengths || "-"}
                          </p>
                          <p className="roster-meta">
                            <strong>Recommendations:</strong>{" "}
                            {report.recommendations || "-"}
                          </p>
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Read-only Student Progress Modal (from Module 4) */}
      {progressStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Progress for ${progressStudent.name}`}
          onClick={handleCloseProgress}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              width: "100%",
              maxWidth: "760px",
              maxHeight: "88vh",
              overflowY: "auto",
              padding: "24px",
              borderTop: `6px solid ${modalStudentTheme.bar}`,
              boxShadow: "0 20px 50px rgba(15, 23, 42, 0.2)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <span>{progressStudent.name}</span>
                  <span className="muted-code">
                    ({progressStudent.studentCode || progressStudent.id})
                  </span>
                  <span
                    style={{
                      fontSize: "0.78rem",
                      padding: "2px 10px",
                      borderRadius: "999px",
                      backgroundColor: modalStudentTheme.soft,
                      color: modalStudentTheme.text,
                    }}
                  >
                    Assigned:{" "}
                    {
                      modalStudentTasks.filter((t) => t.status === "Completed")
                        .length
                    }
                    /{modalStudentTasks.length} completed
                  </span>
                </h2>
                <p className="roster-meta" style={{ margin: "4px 0 0" }}>
                  Student Learning Progress & Activity Log
                </p>
              </div>
              <button
                type="button"
                className="mini-secondary-btn"
                onClick={handleCloseProgress}
              >
                Close ✕
              </button>
            </div>

            {loadingProgress ? (
              <p className="staff-empty">Loading student progress...</p>
            ) : progressError ? (
              <p className="staff-empty">{progressError}</p>
            ) : progressData ? (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                    gap: "12px",
                    marginBottom: "20px",
                  }}
                >
                  <div className="kpi-card">
                    <span className="kpi-label">Completion</span>
                    <strong className="kpi-value">
                      {Math.round(progressData.summary?.completionRate || 0)}%
                    </strong>
                  </div>
                  <div className="kpi-card">
                    <span className="kpi-label">Avg Score</span>
                    <strong className="kpi-value">
                      {Math.round(progressData.summary?.averageScore || 0)}%
                    </strong>
                  </div>
                  <div className="kpi-card">
                    <span className="kpi-label">Sessions</span>
                    <strong className="kpi-value">
                      {progressData.summary?.totalSessions || 0}
                    </strong>
                  </div>
                  <div className="kpi-card">
                    <span className="kpi-label">Time Spent</span>
                    <strong className="kpi-value" style={{ fontSize: "1.2rem" }}>
                      {formatDuration(progressData.summary?.timeSpentSeconds || 0)}
                    </strong>
                  </div>
                </div>

                <div style={{ marginBottom: "20px" }}>
                  <h3 style={{ margin: "0 0 10px", fontSize: "1rem" }}>
                    Progress by Category
                  </h3>
                  {(progressData.categories || []).map((cat) => {
                    const pct = Math.round(cat.completionRate || 0);
                    return (
                      <div key={cat.category} style={{ marginBottom: "8px" }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "0.86rem",
                            marginBottom: "3px",
                          }}
                        >
                          <span>{cat.category}</span>
                          <strong style={{ color: modalStudentTheme.text }}>
                            {cat.activitiesCompleted}/{cat.totalActivities} ({pct}
                            %)
                          </strong>
                        </div>
                        <div
                          style={{
                            height: "9px",
                            borderRadius: "999px",
                            backgroundColor: modalStudentTheme.soft,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${pct}%`,
                              height: "100%",
                              backgroundColor: modalStudentTheme.bar,
                              borderRadius: "999px",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div>
                  <h3 style={{ margin: "0 0 12px", fontSize: "1rem" }}>
                    📜 What {progressStudent.name} did (
                    {progressData.recentSessions?.length || 0})
                  </h3>
                  {!progressData.recentSessions ||
                  progressData.recentSessions.length === 0 ? (
                    <p className="staff-empty">No activity sessions recorded yet.</p>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                      }}
                    >
                      {progressData.recentSessions.map((session) => {
                        const isPerfect =
                          Number(session.totalQuestions) > 0 &&
                          Number(session.score) >=
                            Number(session.totalQuestions);
                        return (
                          <div
                            key={session.sessionID || session.completionId}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "16px",
                              padding: "14px 16px",
                              borderRadius: "14px",
                              border: "1px solid #ece9ff",
                              background: "#fcfbff",
                            }}
                          >
                            <div>
                              <div
                                style={{ fontWeight: 700, color: "#1e1b4b" }}
                              >
                                {session.activityName}
                              </div>
                              <div
                                style={{
                                  fontSize: "0.84rem",
                                  color: "#64748b",
                                  marginTop: "2px",
                                }}
                              >
                                {formatSessionDate(session.endTime)}
                              </div>
                              <div
                                style={{
                                  fontSize: "0.82rem",
                                  color: "#64748b",
                                  marginTop: "2px",
                                }}
                              >
                                Try {session.attemptCount || 1} ·{" "}
                                {formatDuration(session.timeSpentSeconds)}
                              </div>
                            </div>
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: "1rem",
                                color: isPerfect ? "#16a34a" : "#7c3aed",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {session.score}/{session.totalQuestions}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherDashboard;