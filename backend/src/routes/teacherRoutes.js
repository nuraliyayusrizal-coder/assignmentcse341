const express = require("express");
const router = express.Router();
const { isSupabaseConfigured, supabaseAdmin } = require("../config/supabase");
const { requireAuth, requireRole } = require("../middleware/accessControl");

// Map Supabase snake_case rows to frontend camelCase
function mapAssignment(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    activityTitle: row.activity_title,
    category: row.category,
    dueDate: row.due_date || "",
    status: row.status,
    assignedBy: row.assigned_by || "Teacher",
    createdAt: row.created_at,
  };
}

function mapReport(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    periodType: row.period_type || "Monthly",
    periodLabel: row.period_label || "Current Term",
    startDate: row.start_date || "",
    endDate: row.end_date || "",
    completionRate: Number(row.completion_rate) || 0,
    averageScore: Number(row.average_score) || 0,
    strengths: row.strengths || "",
    recommendations: row.recommendations || "",
    generatedBy: row.generated_by || "Teacher",
    generatedDate: row.generated_date || "",
    updatedAt: row.updated_at || null,
  };
}

// Helper: clean activity names like "Cognitive - Match the Colour!" -> "match the colour"
function normalizeActivityTitle(name) {
  return String(name || "")
    .replace(/^[^-]+-\s*/, "")
    .replace(/[!?.]+$/g, "")
    .replace(/\bshapes\b/g, "shape")
    .replace(/\bcolours\b/g, "colour")
    .replace(/\bcolors\b/g, "color")
    .trim()
    .toLowerCase();
}

// Helper: map student_code (e.g. STU-001) <-> students.id (UUID) for Module 4 matching
async function buildStudentUuidMap(studentIds) {
  const map = new Map();
  if (!isSupabaseConfigured || !studentIds.length) return map;

  const { data, error } = await supabaseAdmin
    .from("students")
    .select("id, student_code");

  if (error || !data) return map;

  const wanted = new Set(studentIds.map((id) => String(id)));
  for (const s of data) {
    if (wanted.has(String(s.id)) || wanted.has(String(s.student_code))) {
      map.set(String(s.id), String(s.id));
      if (s.student_code) map.set(String(s.student_code), String(s.id));
    }
  }
  return map;
}

// Helper: sync status with Module 4 activity_sessions and persist to Supabase
async function syncAssignmentsWithModule4(assignments) {
  if (!isSupabaseConfigured || !assignments.length) return assignments;

  const studentUuidMap = await buildStudentUuidMap(
    assignments.map((item) => item.studentId)
  );
  const uuidList = [...new Set(studentUuidMap.values())];
  if (uuidList.length === 0) return assignments;

  const { data: sessions, error: sessionErr } = await supabaseAdmin
    .from("activity_sessions")
    .select("student_id, activity_name, score, total_questions")
    .in("student_id", uuidList);

  if (sessionErr || !sessions || sessions.length === 0) return assignments;

  const dbUpdates = [];

  for (const item of assignments) {
    if (item.status === "Completed") continue; // Keep manual teacher override

    const targetUuid = studentUuidMap.get(String(item.studentId));
    if (!targetUuid) continue;

    const titleKey = normalizeActivityTitle(item.activityTitle);
    const matchedSessions = sessions.filter(
      (s) =>
        String(s.student_id) === targetUuid &&
        normalizeActivityTitle(s.activity_name) === titleKey
    );

    if (matchedSessions.length > 0) {
      const nextStatus = "Completed";

      if (nextStatus !== item.status) {
        item.status = nextStatus;
        dbUpdates.push(
          supabaseAdmin
            .from("teacher_assignments")
            .update({ status: nextStatus })
            .eq("id", item.id)
        );
      }
    }
  }

  if (dbUpdates.length > 0) {
    await Promise.all(dbUpdates);
  }

  return assignments;
}

// Read-only assigned activities for the logged-in student (must stay before teacher/admin guard)
router.get("/my-assignments", requireAuth, requireRole("student"), async (req, res) => {
  try {
    if (!isSupabaseConfigured) {
      return res.json({ assignments: [] });
    }

    const keys = new Set([String(req.user.id)]);
    if (req.user.studentCode) keys.add(String(req.user.studentCode));

    const { data: byId } = await supabaseAdmin
      .from("students")
      .select("id, student_code")
      .eq("id", req.user.id)
      .maybeSingle();

    if (byId?.id) keys.add(String(byId.id));
    if (byId?.student_code) keys.add(String(byId.student_code));

    const { data, error } = await supabaseAdmin
      .from("teacher_assignments")
      .select("*")
      .in("student_id", [...keys])
      .order("created_at", { ascending: false });

    if (error) throw error;

    const mapped = (data || []).map(mapAssignment);
    await syncAssignmentsWithModule4(mapped);

    res.json({ assignments: mapped });
  } catch (err) {
    console.error("[Get My Assignments Error]", err);
    res.status(500).json({ error: err.message || "Failed to load assigned activities." });
  }
});

// Protect all Module 5 Teacher Dashboard routes with Module 1 RBAC
router.use(requireAuth, requireRole("teacher", "admin"));

// Demo fallback arrays (used only if Supabase is not configured)
const demoAssignments = [
  {
    id: "ASN-101",
    studentId: "STU-001",
    studentName: "Amina",
    activityTitle: "Match the Colors",
    category: "Cognitive",
    dueDate: "2027-01-05",
    status: "In Progress",
    assignedBy: "Cikgu Nurul",
    createdAt: "2026-12-28T08:00:00Z",
  },
  {
    id: "ASN-102",
    studentId: "STU-002",
    studentName: "Daniel",
    activityTitle: "Count 1 to 10",
    category: "Numeracy",
    dueDate: "2027-01-06",
    status: "Completed",
    assignedBy: "Cikgu Nurul",
    createdAt: "2026-12-27T09:30:00Z",
  },
];

const demoReports = [
  {
    id: "RPT-201",
    studentId: "STU-001",
    studentName: "Amina",
    periodType: "Monthly",
    periodLabel: "December 2026",
    startDate: "",
    endDate: "",
    completionRate: 75,
    averageScore: 82,
    strengths: "Good visual matching speed and focus.",
    recommendations: "Continue audio-guided numeracy practice.",
    generatedBy: "Cikgu Nurul",
    generatedDate: "2026-12-30",
    updatedAt: null,
  },
];

// GET /api/teacher/overview
router.get("/overview", async (req, res) => {
  try {
    let assignments = demoAssignments;
    let reports = demoReports;

    if (isSupabaseConfigured) {
      const [aRes, rRes] = await Promise.all([
        supabaseAdmin
          .from("teacher_assignments")
          .select("*")
          .order("created_at", { ascending: false }),
        supabaseAdmin
          .from("teacher_reports")
          .select("*")
          .order("generated_date", { ascending: false }),
      ]);

      if (aRes.error) throw aRes.error;
      if (rRes.error) throw rRes.error;

      assignments = (aRes.data || []).map(mapAssignment);
      reports = (rRes.data || []).map(mapReport);
    }

    const totalAssignments = assignments.length;
    const completedAssignments = assignments.filter(
      (a) => a.status === "Completed"
    ).length;
    const completionRate =
      totalAssignments > 0
        ? Math.round((completedAssignments / totalAssignments) * 100)
        : 0;

    res.json({
      mode: isSupabaseConfigured ? "supabase" : "demo",
      summary: {
        totalAssignments,
        completedAssignments,
        pendingAssignments: totalAssignments - completedAssignments,
        completionRate,
        totalReports: reports.length,
      },
      assignments,
      reports,
    });
  } catch (err) {
    console.error("[Teacher Overview Error]", err);
    res.status(500).json({ error: err.message || "Failed to load overview." });
  }
});

// GET /api/teacher/assignments
router.get("/assignments", async (req, res) => {
  try {
    const { studentId } = req.query;

    if (!isSupabaseConfigured) {
      const list = studentId
        ? demoAssignments.filter((a) => a.studentId === studentId)
        : demoAssignments;
      return res.json({ assignments: list });
    }

    let query = supabaseAdmin
      .from("teacher_assignments")
      .select("*")
      .order("created_at", { ascending: false });

    if (studentId) {
      query = query.eq("student_id", studentId);
    }

    const { data, error } = await query;
    if (error) throw error;

    const mapped = (data || []).map(mapAssignment);
    await syncAssignmentsWithModule4(mapped);

    res.json({ assignments: mapped });
  } catch (err) {
    console.error("[Get Assignments Error]", err);
    res.status(500).json({ error: err.message || "Failed to load assignments." });
  }
});

// POST /api/teacher/assignments
router.post("/assignments", async (req, res) => {
  try {
    const { studentId, studentName, activityTitle, category, dueDate, assignedBy } =
      req.body || {};

    if (!studentId || !activityTitle || !category) {
      return res.status(400).json({
        error: "studentId, activityTitle, and category are required.",
      });
    }

    if (!isSupabaseConfigured) {
      const newAssignment = {
        id: `ASN-${Date.now().toString().slice(-4)}`,
        studentId,
        studentName: studentName || studentId,
        activityTitle: String(activityTitle).trim(),
        category,
        dueDate: dueDate || "",
        status: "Assigned",
        assignedBy: assignedBy || "Teacher",
        createdAt: new Date().toISOString(),
      };
      demoAssignments.unshift(newAssignment);
      return res.status(201).json({ assignment: newAssignment });
    }

    const { data, error } = await supabaseAdmin
      .from("teacher_assignments")
      .insert({
        student_id: studentId,
        student_name: studentName || studentId,
        activity_title: String(activityTitle).trim(),
        category,
        due_date: dueDate || null,
        status: "Assigned",
        assigned_by: assignedBy || "Teacher",
      })
      .select("*")
      .single();

    if (error) throw error;

    res.status(201).json({ assignment: mapAssignment(data) });
  } catch (err) {
    console.error("[Create Assignment Error]", err);
    res.status(500).json({ error: err.message || "Failed to assign activity." });
  }
});

// PATCH /api/teacher/assignments/:id
router.patch("/assignments/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    const allowed = ["Assigned", "In Progress", "Completed"];

    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid assignment status." });
    }

    if (!isSupabaseConfigured) {
      const item = demoAssignments.find((a) => a.id === id);
      if (!item) return res.status(404).json({ error: "Assignment not found." });
      item.status = status;
      return res.json({ assignment: item });
    }

    const { data, error } = await supabaseAdmin
      .from("teacher_assignments")
      .update({ status })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Assignment not found." });

    res.json({ assignment: mapAssignment(data) });
  } catch (err) {
    console.error("[Update Assignment Error]", err);
    res.status(500).json({ error: err.message || "Failed to update assignment." });
  }
});

// DELETE /api/teacher/assignments/:id
router.delete("/assignments/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isSupabaseConfigured) {
      const idx = demoAssignments.findIndex((a) => a.id === id);
      if (idx === -1) return res.status(404).json({ error: "Assignment not found." });
      demoAssignments.splice(idx, 1);
      return res.json({ deleted: true });
    }

    const { error } = await supabaseAdmin
      .from("teacher_assignments")
      .delete()
      .eq("id", id);

    if (error) throw error;

    res.json({ deleted: true });
  } catch (err) {
    console.error("[Delete Assignment Error]", err);
    res.status(500).json({ error: err.message || "Failed to delete assignment." });
  }
});

// GET /api/teacher/reports
router.get("/reports", async (req, res) => {
  try {
    const { studentId } = req.query;

    if (!isSupabaseConfigured) {
      const list = studentId
        ? demoReports.filter((r) => r.studentId === studentId)
        : demoReports;
      return res.json({ reports: list });
    }

    let query = supabaseAdmin
      .from("teacher_reports")
      .select("*")
      .order("generated_date", { ascending: false });

    if (studentId) {
      query = query.eq("student_id", studentId);
    }

    const { data, error } = await query;
    if (error) throw error;

    res.json({ reports: (data || []).map(mapReport) });
  } catch (err) {
    console.error("[Get Reports Error]", err);
    res.status(500).json({ error: err.message || "Failed to load reports." });
  }
});

// POST /api/teacher/reports
router.post("/reports", async (req, res) => {
  try {
    const {
      studentId,
      studentName,
      periodType,
      periodLabel,
      startDate,
      endDate,
      completionRate,
      averageScore,
      strengths,
      recommendations,
      generatedBy,
    } = req.body || {};

    if (!studentId) {
      return res.status(400).json({ error: "studentId is required." });
    }

    const today = new Date().toISOString().slice(0, 10);

    if (!isSupabaseConfigured) {
      const newReport = {
        id: `RPT-${Date.now().toString().slice(-4)}`,
        studentId,
        studentName: studentName || studentId,
        periodType: periodType || "Monthly",
        periodLabel: periodLabel || "Current Term",
        startDate: startDate || "",
        endDate: endDate || "",
        completionRate: Number(completionRate) || 0,
        averageScore: Number(averageScore) || 0,
        strengths: strengths || "",
        recommendations: recommendations || "",
        generatedBy: generatedBy || "Teacher",
        generatedDate: today,
        updatedAt: null,
      };
      demoReports.unshift(newReport);
      return res.status(201).json({ report: newReport });
    }

    const { data, error } = await supabaseAdmin
      .from("teacher_reports")
      .insert({
        student_id: studentId,
        student_name: studentName || studentId,
        period_type: periodType || "Monthly",
        period_label: periodLabel || "Current Term",
        start_date: startDate || null,
        end_date: endDate || null,
        completion_rate: Number(completionRate) || 0,
        average_score: Number(averageScore) || 0,
        strengths: strengths || "",
        recommendations: recommendations || "",
        generated_by: generatedBy || "Teacher",
        generated_date: today,
      })
      .select("*")
      .single();

    if (error) throw error;

    res.status(201).json({ report: mapReport(data) });
  } catch (err) {
    console.error("[Create Report Error]", err);
    res.status(500).json({ error: err.message || "Failed to generate report." });
  }
});

// PATCH /api/teacher/reports/:id
router.patch("/reports/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { periodType, periodLabel, startDate, endDate, strengths, recommendations } =
      req.body || {};

    if (!isSupabaseConfigured) {
      const report = demoReports.find((r) => r.id === id);
      if (!report) return res.status(404).json({ error: "Report not found." });
      if (periodType !== undefined) report.periodType = String(periodType).trim();
      if (periodLabel !== undefined) report.periodLabel = String(periodLabel).trim();
      if (startDate !== undefined) report.startDate = String(startDate).trim();
      if (endDate !== undefined) report.endDate = String(endDate).trim();
      if (strengths !== undefined) report.strengths = String(strengths).trim();
      if (recommendations !== undefined) {
        report.recommendations = String(recommendations).trim();
      }
      report.updatedAt = new Date().toISOString();
      return res.json({ report });
    }

    const updates = { updated_at: new Date().toISOString() };
    if (periodType !== undefined) updates.period_type = String(periodType).trim();
    if (periodLabel !== undefined) updates.period_label = String(periodLabel).trim();
    if (startDate !== undefined) updates.start_date = startDate ? String(startDate).trim() : null;
    if (endDate !== undefined) updates.end_date = endDate ? String(endDate).trim() : null;
    if (strengths !== undefined) updates.strengths = String(strengths).trim();
    if (recommendations !== undefined) {
      updates.recommendations = String(recommendations).trim();
    }

    const { data, error } = await supabaseAdmin
      .from("teacher_reports")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Report not found." });

    res.json({ report: mapReport(data) });
  } catch (err) {
    console.error("[Update Report Error]", err);
    res.status(500).json({ error: err.message || "Failed to update report." });
  }
});

// DELETE /api/teacher/reports/:id
router.delete("/reports/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isSupabaseConfigured) {
      const idx = demoReports.findIndex((r) => r.id === id);
      if (idx === -1) return res.status(404).json({ error: "Report not found." });
      demoReports.splice(idx, 1);
      return res.json({ deleted: true });
    }

    const { error } = await supabaseAdmin
      .from("teacher_reports")
      .delete()
      .eq("id", id);

    if (error) throw error;

    res.json({ deleted: true });
  } catch (err) {
    console.error("[Delete Report Error]", err);
    res.status(500).json({ error: err.message || "Failed to delete report." });
  }
});

module.exports = router;