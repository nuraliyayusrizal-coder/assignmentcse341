// AuthController (mirrors Assignment 1 Development View: Backend/AuthController)

const { isSupabaseConfigured, supabaseAuth, supabaseAdmin } = require("../config/supabase");
const { readDb, writeDb, sanitizeStaff, sanitizeStudent } = require("../data/demoDb");
const { signSessionToken, verifySecret } = require("../utils/security");
const { logAuthEvent } = require("../utils/loginLogger");

const MAX_PIN_ATTEMPTS = 3;
const LOCKOUT_SECONDS = 30;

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
        const statusCode = data?.locked ? 429 : 401;
        let studentName = null;
        try {
          const { data: stuRow } = await supabaseAdmin
            .from("students")
            .select("name")
            .eq("id", studentId)
            .single();
          studentName = stuRow?.name || null;
        } catch {
          // ignore lookup failure for log enrichment
        }
        await logAuthEvent({
          userId: studentId,
          userName: studentName,
          role: "student",
          eventType: data?.locked ? "PIN_LOCKED" : "LOGIN_FAILED",
          details: data?.error || "Wrong PIN attempt",
        });
        return res.status(statusCode).json({
          error: data?.error || "Wrong PIN. Please try again.",
          locked: Boolean(data?.locked),
          retryAfterSeconds: data?.retryAfterSeconds || 0,
          lockedUntil: data?.lockedUntil || null,
          attemptsLeft: typeof data?.attemptsLeft === "number" ? data.attemptsLeft : null,
        });
      }

      await logAuthEvent({
        userId: data.user.id,
        userName: data.user.name,
        role: "student",
        eventType: "LOGIN_SUCCESS",
        details: "Student logged in with avatar & PIN",
      });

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
    const targetIdx = db.students.findIndex((s) => s.id === studentId && s.isActive !== false);
    if (targetIdx === -1) {
      return res.status(404).json({ error: "Student account not found." });
    }
    const target = db.students[targetIdx];

    const nowMs = Date.now();
    const lockedUntilMs = target.pinLockedUntil ? new Date(target.pinLockedUntil).getTime() : 0;
    if (lockedUntilMs > nowMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000));
      await logAuthEvent({
        userId: target.id,
        userName: target.name,
        role: "student",
        eventType: "PIN_LOCKED",
        details: `Login blocked during cooldown (${retryAfterSeconds}s left)`,
      });
      return res.status(429).json({
        error: `Too many wrong tries. Please wait ${retryAfterSeconds} seconds.`,
        locked: true,
        retryAfterSeconds,
        lockedUntil: target.pinLockedUntil,
        attemptsLeft: 0,
      });
    }

    if (!verifySecret(String(pin), target.pinHash)) {
      const nextAttempts = (target.failedPinAttempts || 0) + 1;
      if (nextAttempts >= MAX_PIN_ATTEMPTS) {
        const lockedUntil = new Date(nowMs + LOCKOUT_SECONDS * 1000).toISOString();
        db.students[targetIdx].failedPinAttempts = 0;
        db.students[targetIdx].pinLockedUntil = lockedUntil;
        writeDb(db);
        await logAuthEvent({
          userId: target.id,
          userName: target.name,
          role: "student",
          eventType: "PIN_LOCKED",
          details: `Locked for ${LOCKOUT_SECONDS}s after ${MAX_PIN_ATTEMPTS} wrong PIN tries`,
        });
        return res.status(429).json({
          error: `Too many wrong tries! Let's take a ${LOCKOUT_SECONDS}-second break.`,
          locked: true,
          retryAfterSeconds: LOCKOUT_SECONDS,
          lockedUntil,
          attemptsLeft: 0,
        });
      }

      const attemptsLeft = MAX_PIN_ATTEMPTS - nextAttempts;
      db.students[targetIdx].failedPinAttempts = nextAttempts;
      db.students[targetIdx].pinLockedUntil = null;
      writeDb(db);
      await logAuthEvent({
        userId: target.id,
        userName: target.name,
        role: "student",
        eventType: "LOGIN_FAILED",
        details: `Wrong PIN (${attemptsLeft} ${attemptsLeft === 1 ? "try" : "tries"} left)`,
      });
      return res.status(401).json({
        error: `Wrong PIN. ${attemptsLeft} ${attemptsLeft === 1 ? "try" : "tries"} left.`,
        locked: false,
        retryAfterSeconds: 0,
        attemptsLeft,
      });
    }

    if (target.failedPinAttempts || target.pinLockedUntil) {
      db.students[targetIdx].failedPinAttempts = 0;
      db.students[targetIdx].pinLockedUntil = null;
      writeDb(db);
    }

    await logAuthEvent({
      userId: target.id,
      userName: target.name,
      role: "student",
      eventType: "LOGIN_SUCCESS",
      details: "Student logged in with avatar & PIN",
    });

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
        await logAuthEvent({
          userEmail: email,
          role: "unknown",
          eventType: "LOGIN_FAILED",
          details: "Invalid staff email or password",
        });
        return res.status(401).json({ error: authError?.message || "Invalid email or password." });
      }

      const { data: profile, error: profileError } = await supabaseAdmin
        .from("user_profiles")
        .select("id, staff_code, name, display_name, email, role, phone, unit, bio, is_active, created_at")
        .eq("id", authData.user.id)
        .single();

      if (profileError || !profile) {
        await logAuthEvent({
          userId: authData.user.id,
          userEmail: email,
          role: "unknown",
          eventType: "LOGIN_FAILED",
          details: "No role profile found in user_profiles",
        });
        return res.status(403).json({
          error: "Account authenticated, but no PPDK role profile was found in user_profiles.",
        });
      }
      if (!profile.is_active) {
        await logAuthEvent({
          userId: profile.id,
          userName: profile.name,
          userEmail: profile.email,
          role: profile.role,
          eventType: "LOGIN_FAILED",
          details: "Attempted login on deactivated account",
        });
        return res.status(403).json({
          error: "This account has been deactivated by an administrator.",
        });
      }

      await logAuthEvent({
        userId: profile.id,
        userName: profile.name,
        userEmail: profile.email,
        role: profile.role,
        eventType: "LOGIN_SUCCESS",
        details: "Staff logged in with email & password",
      });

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
          displayName: profile.display_name || null,
          email: profile.email,
          role: profile.role,
          phone: profile.phone || null,
          unit: profile.unit || null,
          bio: profile.bio || null,
          isActive: profile.is_active !== false,
          createdAt: profile.created_at,
          lastLoginAt: new Date().toISOString(),
          accessibilitySettings: { ...DEFAULT_ACCESSIBILITY },
        },
      });
    }

    const db = readDb();
    const staff = db.staff.find(
      (s) => s.email.toLowerCase() === email && s.isActive !== false
    );
    if (!staff || !verifySecret(password, staff.passwordHash)) {
      await logAuthEvent({
        userId: staff?.id || null,
        userName: staff?.name || null,
        userEmail: email,
        role: staff?.role || "unknown",
        eventType: "LOGIN_FAILED",
        details: "Invalid staff email or password",
      });
      return res.status(401).json({ error: "Invalid email or password." });
    }

    await logAuthEvent({
      userId: staff.id,
      userName: staff.name,
      userEmail: staff.email,
      role: staff.role,
      eventType: "LOGIN_SUCCESS",
      details: "Staff logged in with email & password",
    });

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
async function getCurrentUser(req, res) {
  let lastLoginAt = null;
  if (req.user?.id && req.user.role !== "student") {
    if (isSupabaseConfigured) {
      try {
        const { data } = await supabaseAdmin
          .from("login_logs")
          .select("created_at")
          .eq("user_id", req.user.id)
          .eq("event_type", "LOGIN_SUCCESS")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        lastLoginAt = data?.created_at || null;
      } catch {
        lastLoginAt = null;
      }
    } else {
      const db = readDb();
      const hit = (db.loginLogs || []).find(
        (l) => l.userId === req.user.id && l.eventType === "LOGIN_SUCCESS"
      );
      lastLoginAt = hit?.createdAt || null;
    }
  }

  res.json({
    mode: isSupabaseConfigured ? "supabase" : "demo",
    role: req.user.role,
    user: {
      ...req.user,
      lastLoginAt,
      accessibilitySettings: {
        ...DEFAULT_ACCESSIBILITY,
        ...(req.user.accessibilitySettings || {}),
      },
    },
  });
}

// POST /api/auth/logout
async function logout(req, res) {
  const isIdle = req.body?.reason === "idle";
  try {
    if (isSupabaseConfigured && req.user?.role === "student" && req.user?.supabaseSessionToken) {
      await supabaseAuth.rpc("revoke_student_session", {
        p_session_token: req.user.supabaseSessionToken,
      });
    }
  } catch {
    // Always succeed logout cleanly
  }
  await logAuthEvent({
    userId: req.user?.id || null,
    userName: req.user?.name || null,
    userEmail: req.user?.email || null,
    role: req.user?.role || "unknown",
    eventType: isIdle ? "IDLE_LOGOUT" : "LOGOUT",
    details: isIdle
      ? "Auto-logged out after inactivity timeout"
      : "User logged out manually",
  });
  res.json({ ok: true });
}

module.exports = {
  listStudentAvatars,
  studentLogin,
  staffLogin,
  getCurrentUser,
  logout,
};
