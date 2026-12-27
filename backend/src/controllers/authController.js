// AuthController (mirrors Assignment 1 Development View: Backend/AuthController)

const { isSupabaseConfigured, supabaseAuth, supabaseAdmin } = require("../config/supabase");
const { readDb, sanitizeStaff, sanitizeStudent } = require("../data/demoDb");
const { signSessionToken, verifySecret } = require("../utils/security");

const DEFAULT_ACCESSIBILITY = {
  largeText: false,
  highContrast: false,
  audioCues: true,
  reduceMotion: false,
};

// GET /api/auth/students/avatars
// Public picker list for the child-friendly Picture Login screen (no PINs or sensitive data).
async function listStudentAvatars(req, res, next) {
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAuth.rpc("list_student_avatars");
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.json({
        students: (data || []).map((row) => ({
          id: row.id,
          name: row.name,
          avatarKey: row.avatar_key,
        })),
      });
    }

    const db = readDb();
    const students = db.students
      .filter((s) => s.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((s) => ({
        id: s.id,
        name: s.name,
        avatarKey: s.avatarKey,
      }));
    res.json({ students });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/student/login
// Body: { studentId, pin }
async function studentLogin(req, res, next) {
  try {
    const { studentId, pin } = req.body || {};
    if (!studentId || !/^\d{4}$/.test(String(pin || ""))) {
      return res.status(400).json({ error: "Please enter your 4-number PIN." });
    }

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAuth.rpc("verify_student_login", {
        p_student_id: studentId,
        p_pin: String(pin),
      });
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      if (!data?.ok) {
        return res.status(401).json({ error: data?.error || "Wrong PIN. Please try again." });
      }

      const signed = signSessionToken({
        sub: data.user.id,
        role: "student",
        supabaseSessionToken: data.sessionToken,
      });

      return res.json({
        mode: "supabase",
        token: signed.token,
        expiresAt: signed.expiresAt,
        role: "student",
        user: {
          ...data.user,
          accessibilitySettings: {
            ...DEFAULT_ACCESSIBILITY,
            ...(data.user.accessibilitySettings || {}),
          },
        },
      });
    }

    const db = readDb();
    const target = db.students.find((s) => s.id === studentId && s.isActive !== false);
    if (!target) {
      return res.status(404).json({ error: "Student account not found." });
    }
    if (!verifySecret(String(pin), target.pinHash)) {
      return res.status(401).json({ error: "Wrong PIN. Please try again." });
    }

    const signed = signSessionToken({ sub: target.id, role: "student" });
    res.json({
      mode: "demo",
      token: signed.token,
      expiresAt: signed.expiresAt,
      role: "student",
      user: sanitizeStudent(target),
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/staff/login
// Body: { email, password }
async function staffLogin(req, res, next) {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !password) {
      return res.status(400).json({ error: "Please enter both email and password." });
    }

    if (isSupabaseConfigured) {
      const { data: authData, error: authError } =
        await supabaseAuth.auth.signInWithPassword({ email, password });

      if (authError || !authData?.session || !authData?.user) {
        return res.status(401).json({ error: authError?.message || "Invalid email or password." });
      }

      const { data: profile, error: profileError } = await supabaseAdmin
        .from("user_profiles")
        .select("id, staff_code, name, email, role, is_active")
        .eq("id", authData.user.id)
        .single();

      if (profileError || !profile) {
        return res.status(403).json({
          error: "Account authenticated, but no PPDK role profile was found in user_profiles.",
        });
      }
      if (!profile.is_active) {
        return res.status(403).json({
          error: "This account has been deactivated by an administrator.",
        });
      }

      return res.json({
        mode: "supabase",
        token: authData.session.access_token,
        expiresAt: authData.session.expires_at
          ? new Date(authData.session.expires_at * 1000).toISOString()
          : null,
        role: profile.role,
        user: {
          id: profile.id,
          staffCode: profile.staff_code,
          name: profile.name,
          email: profile.email,
          role: profile.role,
          accessibilitySettings: { ...DEFAULT_ACCESSIBILITY },
        },
      });
    }

    const db = readDb();
    const staff = db.staff.find(
      (s) => s.email.toLowerCase() === email && s.isActive !== false
    );
    if (!staff || !verifySecret(password, staff.passwordHash)) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const signed = signSessionToken({ sub: staff.id, role: staff.role });
    res.json({
      mode: "demo",
      token: signed.token,
      expiresAt: signed.expiresAt,
      role: staff.role,
      user: sanitizeStaff(staff),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/me (requires valid Bearer token)
function getCurrentUser(req, res) {
  res.json({
    mode: isSupabaseConfigured ? "supabase" : "demo",
    role: req.user.role,
    user: {
      ...req.user,
      accessibilitySettings: {
        ...DEFAULT_ACCESSIBILITY,
        ...(req.user.accessibilitySettings || {}),
      },
    },
  });
}

// POST /api/auth/logout
async function logout(req, res) {
  try {
    if (isSupabaseConfigured && req.user?.role === "student" && req.user?.supabaseSessionToken) {
      await supabaseAuth.rpc("revoke_student_session", {
        p_session_token: req.user.supabaseSessionToken,
      });
    }
  } catch {
    // Always succeed logout cleanly
  }
  res.json({ ok: true });
}

module.exports = {
  listStudentAvatars,
  studentLogin,
  staffLogin,
  getCurrentUser,
  logout,
};
