// =============================================================================
// Module 4: Progress Tracker & Analytics
//   ProgressService - stores activity sessions, analytics, milestones, reports
//   SyncService     - stores batches of sessions buffered while offline
// =============================================================================

const { isSupabaseConfigured, supabaseAdmin } = require("../config/supabase");
const { readDb, writeDb, newId } = require("../data/demoDb");

// Activity titles exactly as the six learning pages (Module 2) show them.
const ACTIVITY_CATALOGUE = {
  Literacy: ["Match the Letters", "Complete the Word", "Arrange the Letters"],
  Numeracy: ["Count the Objects", "Choose the Number", "Simple Addition"],
  Cognitive: ["Match the Colour!", "What Is It Used For?", "Guess the Shape!"],
  Communication: ["What Should I Say?", "How Do You Feel?", "Follow the Instructions"],
  "Basic Living": ["Personal Hygiene", "Daily Routine", "Household Chores"],
  "Social Skills": ["Understanding Emotions", "Making Friends", "Social Situations"],
};
const CATEGORIES = Object.keys(ACTIVITY_CATALOGUE);

const MAX_QUESTIONS = 200;
const MAX_SYNC_BATCH = 50;
const MAX_SESSION_MS = 24 * 60 * 60 * 1000;
const MAX_CLOCK_SKEW_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 1000;
const UNIQUE_VIOLATION = "23505";
const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// -----------------------------------------------------------------------------
// Validation
// -----------------------------------------------------------------------------

function parseTime(value) {
  if (typeof value !== "string" || value.length > 40) return NaN;
  return new Date(value).getTime();
}

// Returns a clean session, or null when any detail is invalid.
function parseSession(body) {
  if (!body || typeof body !== "object") return null;

  const {
    completionId,
    activityName,
    score,
    totalQuestions,
    wrongQuestionIds,
    startTime,
    endTime,
  } = body;

  if (
    typeof completionId !== "string" ||
    !completionId.trim() ||
    completionId.length > 100 ||
    typeof activityName !== "string" ||
    activityName.length > 100 ||
    !Number.isInteger(score) ||
    !Number.isInteger(totalQuestions) ||
    totalQuestions <= 0 ||
    totalQuestions > MAX_QUESTIONS ||
    score < 0 ||
    score > totalQuestions ||
    !Array.isArray(wrongQuestionIds) ||
    !wrongQuestionIds.every(
      (id) =>
        Number.isInteger(id) ||
        (typeof id === "string" && id.trim() && id.length <= 100)
    )
  ) {
    return null;
  }

  // Activity names look like "Numeracy - Simple Addition", as in Module 3.
  const name = activityName.trim();
  const category = CATEGORIES.find(
    (item) => name.startsWith(`${item} - `) && name.length > item.length + 3
  );
  if (!category) return null;

  const wrongIds = [...new Set(wrongQuestionIds.map((id) => String(id).trim()))];
  if (wrongIds.length > totalQuestions) return null;

  const start = parseTime(startTime);
  const end = parseTime(endTime);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start ||
    end - start > MAX_SESSION_MS ||
    end > Date.now() + MAX_CLOCK_SKEW_MS
  ) {
    return null;
  }

  return {
    completionId: completionId.trim(),
    activityName: name,
    category,
    score,
    totalQuestions,
    wrongQuestionIds: wrongIds,
    startTime: new Date(start).toISOString(),
    endTime: new Date(end).toISOString(),
  };
}

// -----------------------------------------------------------------------------
// Data access (Supabase, or the local demo database)
// -----------------------------------------------------------------------------

function mapSession(row) {
  return {
    sessionID: row.session_id,
    completionId: row.completion_id,
    studentId: row.student_id,
    activityName: row.activity_name,
    category: row.category,
    startTime: row.start_time,
    endTime: row.end_time,
    attemptCount: row.attempt_count,
    score: row.score,
    totalQuestions: row.total_questions,
    wrongQuestionIds: row.wrong_question_ids || [],
    isSynced: row.is_synced,
  };
}

function mapReport(row) {
  return {
    reportID: row.report_id,
    studentId: row.student_id,
    generatedDate: row.generated_date,
    completionRate: Number(row.completion_rate),
    averageScore: Number(row.average_score),
    totalSessions: row.total_sessions,
  };
}

async function findSession(completionId) {
  if (!isSupabaseConfigured) {
    return readDb().progress.find((item) => item.completionId === completionId) || null;
  }

  const { data, error } = await supabaseAdmin
    .from("activity_sessions")
    .select("*")
    .eq("completion_id", completionId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapSession(data) : null;
}

// All of a student's sessions, oldest first.
async function listSessions(studentId) {
  if (!isSupabaseConfigured) {
    return readDb()
      .progress.filter((item) => item.studentId === studentId)
      .sort((a, b) => new Date(a.endTime) - new Date(b.endTime));
  }

  // Supabase returns a limited number of rows per request, so read page by page.
  const sessions = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabaseAdmin
      .from("activity_sessions")
      .select("*")
      .eq("student_id", studentId)
      .order("end_time", { ascending: true })
      .order("session_id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    sessions.push(...data.map(mapSession));
    if (data.length < PAGE_SIZE) return sessions;
  }
}

async function countAttempts(studentId, activityName) {
  if (!isSupabaseConfigured) {
    return readDb().progress.filter(
      (item) => item.studentId === studentId && item.activityName === activityName
    ).length;
  }

  const { count, error } = await supabaseAdmin
    .from("activity_sessions")
    .select("session_id", { count: "exact", head: true })
    .eq("student_id", studentId)
    .eq("activity_name", activityName);
  if (error) throw error;
  return count || 0;
}

// Returns the new session, or null when the completion ID was stored meanwhile.
async function insertSession(studentId, session, attemptCount) {
  if (!isSupabaseConfigured) {
    const db = readDb();
    if (db.progress.some((item) => item.completionId === session.completionId)) {
      return null;
    }
    const row = {
      sessionID: newId("session"),
      studentId,
      ...session,
      attemptCount,
      isSynced: true,
    };
    db.progress.push(row);
    writeDb(db);
    return row;
  }

  const { data, error } = await supabaseAdmin
    .from("activity_sessions")
    .insert({
      completion_id: session.completionId,
      student_id: studentId,
      activity_name: session.activityName,
      category: session.category,
      start_time: session.startTime,
      end_time: session.endTime,
      attempt_count: attemptCount,
      score: session.score,
      total_questions: session.totalQuestions,
      wrong_question_ids: session.wrongQuestionIds,
      is_synced: true,
    })
    .select("*")
    .single();
  if (error?.code === UNIQUE_VIOLATION) return null;
  if (error) throw error;
  return mapSession(data);
}

async function saveReport(studentId, report) {
  if (!isSupabaseConfigured) {
    const db = readDb();
    if (!Array.isArray(db.progressReports)) db.progressReports = [];
    const existing = db.progressReports.find(
      (item) =>
        item.studentId === studentId && item.generatedDate === report.generatedDate
    );
    if (existing) {
      Object.assign(existing, report);
    } else {
      db.progressReports.push({ reportID: newId("report"), studentId, ...report });
    }
    writeDb(db);
    return;
  }

  const { error } = await supabaseAdmin.from("progress_reports").upsert(
    {
      student_id: studentId,
      generated_date: report.generatedDate,
      completion_rate: report.completionRate,
      average_score: report.averageScore,
      total_sessions: report.totalSessions,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id,generated_date" }
  );
  if (error) throw error;
}

// The most recent daily reports, newest first.
async function listReports(studentId) {
  if (!isSupabaseConfigured) {
    return (readDb().progressReports || [])
      .filter((item) => item.studentId === studentId)
      .sort((a, b) => b.generatedDate.localeCompare(a.generatedDate))
      .slice(0, 30);
  }

  const { data, error } = await supabaseAdmin
    .from("progress_reports")
    .select("*")
    .eq("student_id", studentId)
    .order("generated_date", { ascending: false })
    .limit(30);
  if (error) throw error;
  return data.map(mapReport);
}

async function findStudent(id) {
  if (!isSupabaseConfigured) {
    const student = readDb().students.find((item) => item.id === id);
    return student
      ? { id: student.id, name: student.name, studentCode: student.studentCode }
      : null;
  }

  if (!UUID_PATTERN.test(id)) return null;
  const { data, error } = await supabaseAdmin
    .from("students")
    .select("id, name, student_code")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? { id: data.id, name: data.name, studentCode: data.student_code } : null;
}

// -----------------------------------------------------------------------------
// Analytics and milestones (sessions must be ordered oldest first)
// -----------------------------------------------------------------------------

function percentOf(session) {
  return (session.score / session.totalQuestions) * 100;
}

function average(values) {
  if (values.length === 0) return 0;
  const total = values.reduce((sum, value) => sum + value, 0);
  return Math.round((total / values.length) * 100) / 100;
}

function secondsSpent(session) {
  return Math.round((new Date(session.endTime) - new Date(session.startTime)) / 1000);
}

function summariseCategory(category, sessions) {
  const own = sessions.filter((item) => item.category === category);
  const completed = new Set(own.map((item) => item.activityName));
  // Include activities added later that are not in the catalogue yet.
  const available = new Set([
    ...ACTIVITY_CATALOGUE[category].map((title) => `${category} - ${title}`),
    ...completed,
  ]);

  return {
    category,
    sessions: own.length,
    activitiesCompleted: completed.size,
    totalActivities: available.size,
    completionRate: average([(completed.size / available.size) * 100]),
    averageScore: average(own.map(percentOf)),
    timeSpentSeconds: own.reduce((sum, item) => sum + secondsSpent(item), 0),
  };
}

function summarise(sessions, categories) {
  const completed = categories.reduce((sum, item) => sum + item.activitiesCompleted, 0);
  const available = categories.reduce((sum, item) => sum + item.totalActivities, 0);

  return {
    totalSessions: sessions.length,
    activitiesCompleted: completed,
    totalActivities: available,
    completionRate: average([(completed / available) * 100]),
    averageScore: average(sessions.map(percentOf)),
    timeSpentSeconds: sessions.reduce((sum, item) => sum + secondsSpent(item), 0),
  };
}

// Questions the student answers wrongly most often.
function findErrorPatterns(sessions) {
  const patterns = new Map();
  for (const session of sessions) {
    for (const questionId of session.wrongQuestionIds) {
      const key = `${session.activityName}|${questionId}`;
      const pattern = patterns.get(key) || {
        questionId,
        activityName: session.activityName,
        category: session.category,
        timesWrong: 0,
      };
      pattern.timesWrong += 1;
      patterns.set(key, pattern);
    }
  }
  return [...patterns.values()].sort((a, b) => b.timesWrong - a.timesWrong).slice(0, 20);
}

// True once any 3 sessions in a row in one category average 80% or more.
function hasStrongRun(sessions) {
  return CATEGORIES.some((category) => {
    const scores = sessions
      .filter((item) => item.category === category)
      .map(percentOf);
    return scores.some(
      (_, index) => index >= 2 && average(scores.slice(index - 2, index + 1)) >= 80
    );
  });
}

function hasImproved(sessions) {
  const lastScores = new Map();
  for (const session of sessions) {
    const previous = lastScores.get(session.activityName);
    const current = percentOf(session);
    if (previous !== undefined && current > previous) return true;
    lastScores.set(session.activityName, current);
  }
  return false;
}

function assessMilestones(sessions, summary, categories) {
  const categoriesTried = categories.filter((item) => item.sessions > 0).length;
  const milestone = (id, title, description, current, target) => ({
    id,
    title,
    description,
    current: Math.min(current, target),
    target,
    achieved: current >= target,
  });

  return [
    milestone("first-activity", "First Step", "Finish your first activity",
      summary.activitiesCompleted, 1),
    milestone("five-activities", "Busy Learner", "Finish 5 different activities",
      summary.activitiesCompleted, 5),
    milestone("all-categories", "Explorer", "Try all 6 learning areas",
      categoriesTried, CATEGORIES.length),
    milestone("strong-skill", "Skill Star",
      "Score 80% or more across 3 games in a row in one area",
      hasStrongRun(sessions) ? 1 : 0, 1),
    milestone("improved-score", "Getting Better", "Beat your last score in an activity",
      hasImproved(sessions) ? 1 : 0, 1),
  ];
}

function analyse(sessions) {
  const categories = CATEGORIES.map((category) => summariseCategory(category, sessions));
  const summary = summarise(sessions, categories);
  return {
    summary,
    categories,
    milestones: assessMilestones(sessions, summary, categories),
    errorPatterns: findErrorPatterns(sessions),
  };
}

// -----------------------------------------------------------------------------
// ProgressService
// -----------------------------------------------------------------------------

const ProgressService = {
  // Safe to repeat: the same completion ID never creates a second row.
  async record(studentId, session) {
    let existing = await findSession(session.completionId);

    if (!existing) {
      const attemptCount = (await countAttempts(studentId, session.activityName)) + 1;
      const created = await insertSession(studentId, session, attemptCount);
      if (created) return { status: "recorded", session: created };
      existing = await findSession(session.completionId);
    }

    if (existing?.studentId !== studentId) return { status: "conflict" };
    return { status: "duplicate", session: existing };
  },

  // The sessions are already saved, so a report problem must not fail the request.
  async refreshReport(studentId) {
    try {
      const { summary } = analyse(await listSessions(studentId));
      await saveReport(studentId, {
        // YYYY-MM-DD in Malaysian time
        generatedDate: new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kuala_Lumpur",
        }).format(new Date()),
        completionRate: summary.completionRate,
        averageScore: summary.averageScore,
        totalSessions: summary.totalSessions,
      });
    } catch (error) {
      console.error("[Progress Report Error]", error);
    }
  },

  async getProgress(studentId) {
    const [sessions, reports] = await Promise.all([
      listSessions(studentId),
      listReports(studentId),
    ]);
    return {
      ...analyse(sessions),
      recentSessions: sessions
        .slice(-50)
        .reverse()
        .map((item) => ({ ...item, timeSpentSeconds: secondsSpent(item) })),
      reports,
    };
  },
};

// -----------------------------------------------------------------------------
// SyncService
// -----------------------------------------------------------------------------

const SyncService = {
  // Each session gets its own result, so one bad entry cannot block the others.
  async sync(studentId, items) {
    const results = [];
    const valid = [];

    for (const item of items) {
      const session = parseSession(item);
      if (session) {
        valid.push(session);
      } else {
        const id = item?.completionId;
        results.push({
          completionId: typeof id === "string" ? id : null,
          status: "invalid",
        });
      }
    }

    // Oldest first, so attempt counts follow the order the child played in.
    valid.sort((a, b) => new Date(a.endTime) - new Date(b.endTime));

    for (const session of valid) {
      let status;
      try {
        ({ status } = await ProgressService.record(studentId, session));
      } catch (error) {
        console.error("[Progress Sync Error]", error);
        status = "error";
      }
      results.push({ completionId: session.completionId, status });
    }

    if (results.some((item) => item.status === "recorded")) {
      await ProgressService.refreshReport(studentId);
    }
    return results;
  },
};

// -----------------------------------------------------------------------------
// Request handlers
// -----------------------------------------------------------------------------

async function recordProgress(req, res) {
  try {
    const session = parseSession(req.body);
    if (!session) {
      return res.status(400).json({ error: "Invalid activity progress details." });
    }

    const result = await ProgressService.record(req.user.id, session);
    if (result.status === "conflict") {
      return res.status(409).json({ error: "Completion ID has already been used." });
    }

    const duplicate = result.status === "duplicate";
    if (!duplicate) await ProgressService.refreshReport(req.user.id);

    return res.status(duplicate ? 200 : 201).json({
      message: duplicate
        ? "Progress already recorded."
        : "Progress recorded successfully.",
      session: result.session,
      duplicate,
    });
  } catch (error) {
    console.error("[Progress Error]", error);
    return res.status(500).json({ error: "Unable to record progress." });
  }
}

async function syncProgress(req, res) {
  try {
    const sessions = req.body?.sessions;
    if (
      !Array.isArray(sessions) ||
      sessions.length === 0 ||
      sessions.length > MAX_SYNC_BATCH
    ) {
      return res.status(400).json({
        error: `Please send between 1 and ${MAX_SYNC_BATCH} sessions.`,
      });
    }

    const results = await SyncService.sync(req.user.id, sessions);
    return res.json({ results });
  } catch (error) {
    console.error("[Progress Sync Error]", error);
    return res.status(500).json({ error: "Unable to sync progress." });
  }
}

async function getMyProgress(req, res) {
  try {
    return res.json(await ProgressService.getProgress(req.user.id));
  } catch (error) {
    console.error("[Progress Error]", error);
    return res.status(500).json({ error: "Unable to retrieve progress." });
  }
}

async function getStudentProgress(req, res) {
  try {
    const student = await findStudent(req.params.id);
    if (!student) {
      return res.status(404).json({ error: "Student not found." });
    }
    return res.json({ student, ...(await ProgressService.getProgress(student.id)) });
  } catch (error) {
    console.error("[Progress Error]", error);
    return res.status(500).json({ error: "Unable to retrieve student progress." });
  }
}

module.exports = {
  ProgressService,
  SyncService,
  recordProgress,
  syncProgress,
  getMyProgress,
  getStudentProgress,
};
