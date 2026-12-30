// Login Activity Logger (Module 1: Security & Accountability)
// Records auth events WITHOUT ever storing passwords or PINs.
// Fails safely so a missing log table never blocks users from logging in.

const { isSupabaseConfigured, supabaseAdmin } = require("../config/supabase");
const { newId, readDb, writeDb } = require("../data/demoDb");

const MAX_DEMO_LOGS = 200;

async function logAuthEvent({
  userId = null,
  userName = null,
  userEmail = null,
  role = "unknown",
  eventType,
  details = "",
}) {
  const safeRole = ["student", "teacher", "admin", "unknown"].includes(role)
    ? role
    : "unknown";

  if (isSupabaseConfigured) {
    try {
      const { error } = await supabaseAdmin.from("login_logs").insert({
        user_id: userId,
        user_name: userName,
        user_email: userEmail,
        role: safeRole,
        event_type: eventType,
        details,
      });
      if (error) {
        console.warn("[LoginLogger] Could not write login_logs:", error.message);
      }
    } catch (err) {
      console.warn("[LoginLogger] Unexpected error:", err.message);
    }
    return;
  }

  try {
    const db = readDb();
    if (!Array.isArray(db.loginLogs)) {
      db.loginLogs = [];
    }
    db.loginLogs.unshift({
      id: newId("log"),
      userId,
      userName,
      userEmail,
      role: safeRole,
      eventType,
      details,
      createdAt: new Date().toISOString(),
    });
    if (db.loginLogs.length > MAX_DEMO_LOGS) {
      db.loginLogs = db.loginLogs.slice(0, MAX_DEMO_LOGS);
    }
    writeDb(db);
  } catch (err) {
    console.warn("[LoginLogger] Could not write demo loginLogs:", err.message);
  }
}

module.exports = { logAuthEvent };
