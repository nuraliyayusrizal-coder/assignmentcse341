// =============================================================================
// AccessControl Middleware (mirrors Assignment 1 Development View: Backend/AccessControl)
// Reusable by ALL modules (including Module 5: Teacher Dashboard & Reporting)!
//
// Usage example for Module 5:
//   const { requireAuth, requireRole } = require("../middleware/accessControl");
//   router.get("/progress", requireAuth, requireRole("teacher", "admin"), handler);
// =============================================================================

const { verifySessionToken } = require("../utils/security");
const { isSupabaseConfigured, supabaseAdmin } = require("../config/supabase");
const { readDb, sanitizeStaff, sanitizeStudent } = require("../data/demoDb");

function extractBearerToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  return header.slice(7).trim();
}

async function resolveUserFromToken(token) {
  // 1. Check backend-signed token (used in Demo Mode AND for Student PIN sessions)
  const decoded = verifySessionToken(token);
  if (decoded?.sub && decoded?.role) {
    if (isSupabaseConfigured && decoded.role === "student") {
      const { data, error } = await supabaseAdmin
        .from("students")
        .select(
          "id, student_code, name, avatar_key, special_need_type, learning_preference, accessibility_settings, is_active, created_at"
        )
        .eq("id", decoded.sub)
        .single();
      if (error || !data || !data.is_active) return null;
      return {
        id: data.id,
        studentCode: data.student_code,
        name: data.name,
        role: "student",
        avatarKey: data.avatar_key,
        specialNeedType: data.special_need_type,
        learningPreference: data.learning_preference,
        accessibilitySettings: data.accessibility_settings,
        isActive: data.is_active,
        createdAt: data.created_at,
        supabaseSessionToken: decoded.supabaseSessionToken || null,
      };
    }

    if (!isSupabaseConfigured) {
      const db = readDb();
      if (decoded.role === "student") {
        const student = db.students.find((s) => s.id === decoded.sub && s.isActive !== false);
        return student ? sanitizeStudent(student) : null;
      }
      const staff = db.staff.find((s) => s.id === decoded.sub && s.isActive !== false);
      return staff ? sanitizeStaff(staff) : null;
    }
  }

  // 2. If Supabase is configured, verify Supabase Auth JWT for Teacher/Admin
  if (isSupabaseConfigured) {
    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData?.user) return null;

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("user_profiles")
      .select("id, staff_code, name, display_name, email, role, phone, unit, bio, is_active, created_at")
      .eq("id", authData.user.id)
      .single();

    if (profileError || !profile || !profile.is_active) return null;
    return {
      id: profile.id,
      staffCode: profile.staff_code,
      name: profile.name,
      displayName: profile.display_name || null,
      email: profile.email,
      role: profile.role,
      phone: profile.phone || null,
      unit: profile.unit || null,
      bio: profile.bio || null,
      isActive: profile.is_active,
      createdAt: profile.created_at,
    };
  }

  return null;
}

async function requireAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        error: "Authentication required. Please log in first.",
      });
    }

    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({
        error: "Session is invalid or expired. Please log in again.",
      });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Role '${req.user.role}' cannot access this resource.`,
        requiredRoles: allowedRoles,
      });
    }
    next();
  };
}

module.exports = {
  extractBearerToken,
  requireAuth,
  requireRole,
};
