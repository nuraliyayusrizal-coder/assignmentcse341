// UserManagement Controller (mirrors Assignment 1 Development View: Backend/UserManagement)
// Shared by Module 1 (Admin CRUD & Student Preferences) AND Module 5 (Teacher Student Roster).

const {
  isSupabaseConfigured,
  hasServiceRole,
  supabaseAuth,
  supabaseAdmin,
  createUserSupabaseClient,
} = require("../config/supabase");
const {
  DEFAULT_ACCESSIBILITY,
  newId,
  readDb,
  sanitizeStaff,
  sanitizeStudent,
  writeDb,
} = require("../data/demoDb");
const { hashSecret, verifySecret } = require("../utils/security");

function mapSupabaseStudent(row) {
  return {
    id: row.id,
    studentCode: row.student_code,
    name: row.name,
    role: "student",
    avatarKey: row.avatar_key,
    specialNeedType: row.special_need_type,
    learningPreference: row.learning_preference,
    accessibilitySettings: {
      ...DEFAULT_ACCESSIBILITY,
      ...(row.accessibility_settings || {}),
    },
    isActive: row.is_active !== false,
    createdAt: row.created_at,
  };
}

function mapSupabaseStaff(row) {
  return {
    id: row.id,
    staffCode: row.staff_code,
    name: row.name,
    displayName: row.display_name || null,
    email: row.email,
    role: row.role,
    phone: row.phone || null,
    unit: row.unit || null,
    bio: row.bio || null,
    accessibilitySettings: { ...DEFAULT_ACCESSIBILITY },
    isActive: row.is_active !== false,
    createdAt: row.created_at,
  };
}

// -----------------------------------------------------------------------------
// Students (GET open to Teacher & Admin so Module 5 can reuse the roster!)
// -----------------------------------------------------------------------------

async function listStudents(req, res, next) {
  try {
    if (isSupabaseConfigured) {
      // Explicit column list: NEVER returns pin_hash
      const { data, error } = await supabaseAdmin
        .from("students")
        .select(
          "id, student_code, name, avatar_key, special_need_type, learning_preference, accessibility_settings, is_active, created_at"
        )
        .order("name", { ascending: true });
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ students: (data || []).map(mapSupabaseStudent) });
    }

    const db = readDb();
    const students = db.students
      .map(sanitizeStudent)
      .sort((a, b) => a.name.localeCompare(b.name));
    res.json({ students });
  } catch (err) {
    next(err);
  }
}

async function createStudent(req, res, next) {
  try {
    const {
      studentCode,
      name,
      avatarKey = "cat",
      pin,
      specialNeedType = "General Learning Support",
      learningPreference = "Visual & Audio",
      accessibilitySettings,
    } = req.body || {};

    const cleanName = String(name || "").trim();
    const cleanCode = String(studentCode || "").trim().toUpperCase();
    const cleanPin = String(pin || "").trim();

    if (!cleanName) return res.status(400).json({ error: "Student name is required." });
    if (!cleanCode) return res.status(400).json({ error: "Student ID code is required." });
    if (!/^\d{4}$/.test(cleanPin)) {
      return res.status(400).json({ error: "Student PIN must be exactly 4 digits." });
    }

    if (isSupabaseConfigured) {
      const userDb = createUserSupabaseClient(req.token);
      const { data, error } = await userDb.rpc("admin_create_student", {
        p_student_code: cleanCode,
        p_name: cleanName,
        p_avatar_key: avatarKey,
        p_pin: cleanPin,
        p_special_need_type: specialNeedType,
        p_learning_preference: learningPreference,
        p_accessibility_settings: accessibilitySettings || DEFAULT_ACCESSIBILITY,
      });
      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ student: data });
    }

    const db = readDb();
    if (db.students.some((s) => s.studentCode.toUpperCase() === cleanCode)) {
      return res.status(409).json({ error: `Student ID ${cleanCode} already exists.` });
    }
    if (db.students.some((s) => verifySecret(cleanPin, s.pinHash))) {
      return res.status(409).json({
        error: "This PIN is already used by another student. Please choose a different 4-digit PIN.",
      });
    }

    const row = {
      id: newId("stu"),
      studentCode: cleanCode,
      name: cleanName,
      avatarKey,
      pinHash: hashSecret(cleanPin),
      specialNeedType,
      learningPreference,
      accessibilitySettings: {
        ...DEFAULT_ACCESSIBILITY,
        ...(accessibilitySettings || {}),
      },
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    db.students.push(row);
    writeDb(db);
    res.status(201).json({ student: sanitizeStudent(row) });
  } catch (err) {
    next(err);
  }
}

async function updateStudent(req, res, next) {
  try {
    const { id } = req.params;
    const {
      studentCode,
      name,
      avatarKey,
      specialNeedType,
      learningPreference,
      isActive,
    } = req.body || {};

    const cleanName = String(name || "").trim();
    const cleanCode = String(studentCode || "").trim().toUpperCase();
    if (!cleanName) return res.status(400).json({ error: "Student name is required." });
    if (!cleanCode) return res.status(400).json({ error: "Student ID code is required." });

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from("students")
        .update({
          student_code: cleanCode,
          name: cleanName,
          avatar_key: avatarKey,
          special_need_type: specialNeedType,
          learning_preference: learningPreference,
          is_active: isActive,
        })
        .eq("id", id)
        .select(
          "id, student_code, name, avatar_key, special_need_type, learning_preference, accessibility_settings, is_active, created_at"
        )
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ student: mapSupabaseStudent(data) });
    }

    const db = readDb();
    const idx = db.students.findIndex((s) => s.id === id);
    if (idx === -1) return res.status(404).json({ error: "Student not found." });

    db.students[idx] = {
      ...db.students[idx],
      studentCode: cleanCode,
      name: cleanName,
      avatarKey: avatarKey || db.students[idx].avatarKey,
      specialNeedType: specialNeedType || db.students[idx].specialNeedType,
      learningPreference: learningPreference || db.students[idx].learningPreference,
      isActive: typeof isActive === "boolean" ? isActive : db.students[idx].isActive,
    };
    writeDb(db);
    res.json({ student: sanitizeStudent(db.students[idx]) });
  } catch (err) {
    next(err);
  }
}

async function resetStudentPin(req, res, next) {
  try {
    const { id } = req.params;
    const newPin = String(req.body?.pin || "").trim();
    if (!/^\d{4}$/.test(newPin)) {
      return res.status(400).json({ error: "New PIN must be exactly 4 digits." });
    }

    if (isSupabaseConfigured) {
      const userDb = createUserSupabaseClient(req.token);
      const { error } = await userDb.rpc("admin_reset_student_pin", {
        p_student_id: id,
        p_new_pin: newPin,
      });
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ ok: true });
    }

    const db = readDb();
    const idx = db.students.findIndex((s) => s.id === id);
    if (idx === -1) return res.status(404).json({ error: "Student not found." });
    if (db.students.some((s) => s.id !== id && verifySecret(newPin, s.pinHash))) {
      return res.status(409).json({
        error: "This PIN is already used by another student. Please choose a different 4-digit PIN.",
      });
    }
    db.students[idx].pinHash = hashSecret(newPin);
    db.students[idx].failedPinAttempts = 0;
    db.students[idx].pinLockedUntil = null;
    writeDb(db);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

async function deleteStudent(req, res, next) {
  try {
    const { id } = req.params;
    if (isSupabaseConfigured) {
      const { error } = await supabaseAdmin.from("students").delete().eq("id", id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ ok: true });
    }

    const db = readDb();
    db.students = db.students.filter((s) => s.id !== id);
    writeDb(db);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/users/me/accessibility (any authenticated user)
async function updateMyAccessibility(req, res, next) {
  try {
    const merged = {
      ...DEFAULT_ACCESSIBILITY,
      ...(req.user.accessibilitySettings || {}),
      ...(req.body || {}),
    };

    if (isSupabaseConfigured) {
      if (req.user.role === "student" && req.user.supabaseSessionToken) {
        const { data, error } = await supabaseAdmin.rpc("update_student_preferences", {
          p_session_token: req.user.supabaseSessionToken,
          p_accessibility_settings: merged,
        });
        if (error || !data?.ok) {
          return res.json({ settings: merged, synced: false });
        }
        return res.json({ settings: data.accessibilitySettings, synced: true });
      }
      return res.json({ settings: merged, synced: true });
    }

    const db = readDb();
    if (req.user.role === "student") {
      const idx = db.students.findIndex((s) => s.id === req.user.id);
      if (idx !== -1) {
        db.students[idx].accessibilitySettings = merged;
        writeDb(db);
      }
    } else {
      const idx = db.staff.findIndex((s) => s.id === req.user.id);
      if (idx !== -1) {
        db.staff[idx].accessibilitySettings = merged;
        writeDb(db);
      }
    }
    res.json({ settings: merged, synced: true });
  } catch (err) {
    next(err);
  }
}

// -----------------------------------------------------------------------------
// Staff (Admin-only)
// -----------------------------------------------------------------------------

async function listStaff(req, res, next) {
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from("user_profiles")
        .select("id, staff_code, name, display_name, email, role, is_active, created_at")
        .order("name", { ascending: true });
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ staff: (data || []).map(mapSupabaseStaff) });
    }

    const db = readDb();
    const staff = db.staff
      .map(sanitizeStaff)
      .sort((a, b) => a.name.localeCompare(b.name));
    res.json({ staff });
  } catch (err) {
    next(err);
  }
}

async function createStaff(req, res, next) {
  try {
    const cleanName = String(req.body?.name || "").trim();
    const cleanDisplayName = String(req.body?.displayName || "").trim() || null;
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    const role = req.body?.role === "admin" ? "admin" : "teacher";
    const staffCode = String(req.body?.staffCode || "").trim().toUpperCase();
    const password = String(req.body?.password || "");

    if (!cleanName || !cleanEmail) {
      return res.status(400).json({ error: "Name and email are required." });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters." });
    }

    if (isSupabaseConfigured) {
      if (!hasServiceRole) {
        return res.status(400).json({
          error:
            "To create staff accounts in Live Supabase mode, set SUPABASE_SERVICE_ROLE_KEY in backend/.env.",
        });
      }

      const { data: created, error: authErr } = await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
      });
      if (authErr || !created?.user) {
        return res.status(400).json({ error: authErr?.message || "Could not create auth user." });
      }

      const { data: profile, error: profErr } = await supabaseAdmin
        .from("user_profiles")
        .insert({
          id: created.user.id,
          staff_code: staffCode || null,
          name: cleanName,
          display_name: cleanDisplayName,
          email: cleanEmail,
          role,
        })
        .select("id, staff_code, name, display_name, email, role, is_active, created_at")
        .single();

      if (profErr) {
        await supabaseAdmin.auth.admin.deleteUser(created.user.id);
        return res.status(400).json({ error: profErr.message });
      }
      return res.status(201).json({ staff: mapSupabaseStaff(profile) });
    }

    const db = readDb();
    if (db.staff.some((s) => s.email.toLowerCase() === cleanEmail)) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const prefix = role === "admin" ? "ADM" : "TCH";
    const maxNum = db.staff.reduce((max, s) => {
      const match = String(s.staffCode || "").toUpperCase().match(new RegExp(`^${prefix}-(\\d+)$`));
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);

    const row = {
      id: newId(role === "admin" ? "adm" : "tch"),
      staffCode: staffCode || `${prefix}-${String(maxNum + 1).padStart(3, "0")}`,
      name: cleanName,
      displayName: cleanDisplayName,
      email: cleanEmail,
      role,
      passwordHash: hashSecret(password),
      accessibilitySettings: { ...DEFAULT_ACCESSIBILITY },
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    db.staff.push(row);
    writeDb(db);
    res.status(201).json({ staff: sanitizeStaff(row) });
  } catch (err) {
    next(err);
  }
}

async function updateStaff(req, res, next) {
  try {
    const { id } = req.params;
    const cleanName = String(req.body?.name || "").trim();
    const cleanDisplayName =
      req.body?.displayName !== undefined
        ? String(req.body.displayName || "").trim() || null
        : undefined;
    const { staffCode, role, isActive } = req.body || {};
    if (!cleanName) return res.status(400).json({ error: "Staff name is required." });

    if (isSupabaseConfigured) {
      const updatePayload = {
        name: cleanName,
        staff_code: staffCode,
        role: role === "admin" ? "admin" : "teacher",
        is_active: isActive,
      };
      if (cleanDisplayName !== undefined) {
        updatePayload.display_name = cleanDisplayName;
      }
      const { data, error } = await supabaseAdmin
        .from("user_profiles")
        .update(updatePayload)
        .eq("id", id)
        .select("id, staff_code, name, display_name, email, role, is_active, created_at")
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ staff: mapSupabaseStaff(data) });
    }

    const db = readDb();
    const idx = db.staff.findIndex((s) => s.id === id);
    if (idx === -1) return res.status(404).json({ error: "Staff account not found." });

    db.staff[idx] = {
      ...db.staff[idx],
      name: cleanName,
      displayName:
        cleanDisplayName !== undefined ? cleanDisplayName : db.staff[idx].displayName,
      staffCode: staffCode || db.staff[idx].staffCode,
      role: role === "admin" ? "admin" : "teacher",
      isActive: typeof isActive === "boolean" ? isActive : db.staff[idx].isActive,
    };
    writeDb(db);
    res.json({ staff: sanitizeStaff(db.staff[idx]) });
  } catch (err) {
    next(err);
  }
}

async function resetStaffPassword(req, res, next) {
  try {
    const { id } = req.params;
    const newPassword = String(req.body?.password || "");
    if (newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters." });
    }

    if (isSupabaseConfigured) {
      if (!hasServiceRole) {
        return res.status(400).json({
          error: "SUPABASE_SERVICE_ROLE_KEY is required in backend/.env to reset staff passwords.",
        });
      }
      const { data: targetData, error: targetErr } =
        await supabaseAdmin.auth.admin.getUserById(id);
      if (targetErr || !targetData?.user) {
        return res.status(404).json({ error: "Staff account not found." });
      }

      if (targetData.user.email) {
        const { error: sameCheckErr } = await supabaseAuth.auth.signInWithPassword({
          email: targetData.user.email,
          password: newPassword,
        });
        if (!sameCheckErr) {
          return res.status(400).json({
            error: "New password cannot be the same as the current password.",
          });
        }
      }

      const { error } = await supabaseAdmin.auth.admin.updateUserById(id, {
        password: newPassword,
      });
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ ok: true });
    }

    const db = readDb();
    const idx = db.staff.findIndex((s) => s.id === id);
    if (idx === -1) return res.status(404).json({ error: "Staff account not found." });
    if (verifySecret(newPassword, db.staff[idx].passwordHash)) {
      return res.status(400).json({
        error: "New password cannot be the same as the current password.",
      });
    }
    db.staff[idx].passwordHash = hashSecret(newPassword);
    writeDb(db);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

async function deleteStaff(req, res, next) {
  try {
    const { id } = req.params;
    if (id === req.user.id) {
      return res.status(400).json({
        error: "You cannot delete your own active administrator account.",
      });
    }

    if (isSupabaseConfigured) {
      const { error } = await supabaseAdmin.from("user_profiles").delete().eq("id", id);
      if (error) return res.status(400).json({ error: error.message });
      if (hasServiceRole) {
        await supabaseAdmin.auth.admin.deleteUser(id);
      }
      return res.json({ ok: true });
    }

    const db = readDb();
    db.staff = db.staff.filter((s) => s.id !== id);
    writeDb(db);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

// -----------------------------------------------------------------------------
// Login Activity Logs (Admin-only)
// -----------------------------------------------------------------------------

async function listLoginLogs(req, res, next) {
  try {
    const rawLimit = Number(req.query?.limit || 100);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.floor(rawLimit), 1), 200)
      : 100;

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from("login_logs")
        .select("id, user_id, user_name, user_email, role, event_type, details, created_at")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      return res.json({
        logs: (data || []).map((row) => ({
          id: row.id,
          userId: row.user_id,
          userName: row.user_name,
          userEmail: row.user_email,
          role: row.role,
          eventType: row.event_type,
          details: row.details || "",
          createdAt: row.created_at,
        })),
      });
    }

    const db = readDb();
    const logs = Array.isArray(db.loginLogs) ? db.loginLogs.slice(0, limit) : [];
    res.json({ logs });
  } catch (err) {
    next(err);
  }
}

// -----------------------------------------------------------------------------
// Self-service Staff Profile & Password (Teacher / Admin)
// -----------------------------------------------------------------------------

async function updateMyProfile(req, res, next) {
  try {
    const cleanText = (value, maxLen) =>
      typeof value === "string" ? value.trim().slice(0, maxLen) || null : null;

    const cleanDisplayName = cleanText(req.body?.displayName, 60);
    const cleanPhone = cleanText(req.body?.phone, 30);
    const cleanUnit = cleanText(req.body?.unit, 80);
    const cleanBio = cleanText(req.body?.bio, 280);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from("user_profiles")
        .update({
          display_name: cleanDisplayName,
          phone: cleanPhone,
          unit: cleanUnit,
          bio: cleanBio,
        })
        .eq("id", req.user.id)
        .select("id, staff_code, name, display_name, email, role, phone, unit, bio, is_active, created_at")
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ user: mapSupabaseStaff(data) });
    }

    const db = readDb();
    const idx = db.staff.findIndex((s) => s.id === req.user.id);
    if (idx === -1) return res.status(404).json({ error: "Staff account not found." });
    db.staff[idx] = {
      ...db.staff[idx],
      displayName: cleanDisplayName,
      phone: cleanPhone,
      unit: cleanUnit,
      bio: cleanBio,
    };
    writeDb(db);
    res.json({ user: sanitizeStaff(db.staff[idx]) });
  } catch (err) {
    next(err);
  }
}

async function changeMyPassword(req, res, next) {
  try {
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    if (!currentPassword) {
      return res.status(400).json({ error: "Please enter your current password." });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters." });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: "New password must be different from your current password." });
    }

    if (isSupabaseConfigured) {
      if (!hasServiceRole) {
        return res.status(400).json({
          error: "SUPABASE_SERVICE_ROLE_KEY is required in backend/.env to change passwords.",
        });
      }
      // Verify current password first before allowing change
      const { error: verifyErr } = await supabaseAuth.auth.signInWithPassword({
        email: req.user.email,
        password: currentPassword,
      });
      if (verifyErr) {
        return res.status(401).json({ error: "Current password is incorrect." });
      }

      const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
        req.user.id,
        { password: newPassword }
      );
      if (updateErr) return res.status(400).json({ error: updateErr.message });
      return res.json({ ok: true });
    }

    const db = readDb();
    const idx = db.staff.findIndex((s) => s.id === req.user.id);
    if (idx === -1) return res.status(404).json({ error: "Staff account not found." });
    if (!verifySecret(currentPassword, db.staff[idx].passwordHash)) {
      return res.status(401).json({ error: "Current password is incorrect." });
    }
    db.staff[idx].passwordHash = hashSecret(newPassword);
    writeDb(db);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listStudents,
  createStudent,
  updateStudent,
  resetStudentPin,
  deleteStudent,
  updateMyAccessibility,
  updateMyProfile,
  changeMyPassword,
  listStaff,
  createStaff,
  updateStaff,
  resetStaffPassword,
  deleteStaff,
  listLoginLogs,
};
