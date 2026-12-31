// Local Demo Database (used ONLY when backend/.env has no Supabase credentials).
// Persists to backend/data/demo-db.json (gitignored) so demo changes survive restarts.
// All passwords and 4-digit PINs are hashed with Node.js scrypt + random salt.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { hashSecret } = require("../utils/security");

const DB_FILE = path.join(__dirname, "..", "..", "data", "demo-db.json");

const DEFAULT_ACCESSIBILITY = {
  largeText: false,
  highContrast: false,
  audioCues: true,
  reduceMotion: false,
};

function createSeedData() {
  return {
    students: [
      {
        id: "demo-stu-1",
        studentCode: "STU-001",
        name: "Amina",
        avatarKey: "cat",
        pinHash: hashSecret("1234"),
        specialNeedType: "Mild Intellectual Difficulty",
        learningPreference: "Visual & Audio",
        accessibilitySettings: { ...DEFAULT_ACCESSIBILITY },
        isActive: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: "demo-stu-2",
        studentCode: "STU-002",
        name: "Daniel",
        avatarKey: "dino",
        pinHash: hashSecret("2580"),
        specialNeedType: "Autism Spectrum",
        learningPreference: "Visual & Interactive",
        accessibilitySettings: { ...DEFAULT_ACCESSIBILITY, reduceMotion: true },
        isActive: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: "demo-stu-3",
        studentCode: "STU-003",
        name: "Haziq",
        avatarKey: "bear",
        pinHash: hashSecret("1122"),
        specialNeedType: "Speech & Communication",
        learningPreference: "Audio Guided",
        accessibilitySettings: { ...DEFAULT_ACCESSIBILITY, largeText: true },
        isActive: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: "demo-stu-4",
        studentCode: "STU-004",
        name: "Siti",
        avatarKey: "bunny",
        pinHash: hashSecret("4321"),
        specialNeedType: "Mild Intellectual Difficulty",
        learningPreference: "Repetitive Practice",
        accessibilitySettings: { ...DEFAULT_ACCESSIBILITY },
        isActive: true,
        createdAt: new Date().toISOString(),
      },
    ],
    staff: [
      {
        id: "demo-tch-1",
        staffCode: "TCH-001",
        name: "Cikgu Nurul",
        email: "teacher@ppdk-usm.edu.my",
        role: "teacher",
        passwordHash: hashSecret("Teacher123!"),
        accessibilitySettings: { ...DEFAULT_ACCESSIBILITY },
        isActive: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: "demo-adm-1",
        staffCode: "ADM-001",
        name: "PPDK Admin",
        email: "admin@ppdk-usm.edu.my",
        role: "admin",
        passwordHash: hashSecret("Admin123!"),
        accessibilitySettings: { ...DEFAULT_ACCESSIBILITY },
        isActive: true,
        createdAt: new Date().toISOString(),
      },
    ],
    rewards: [],
    loginLogs: [],
    questions: [],
    // START - PART AMNY (MODULE 4: PROGRESS DEMO DATA)
    progress: [],
    // END - PART AMNY (MODULE 4: PROGRESS DEMO DATA)
  };
}

function readDb() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const seed = createSeedData();
      writeDb(seed);
      return seed;
    }

    const db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));

    let changed = false;
    // Ensure rewards exists for older demo databases
    if (!Array.isArray(db.rewards)) {
      db.rewards = [];
      changed = true;
    }
    // Ensure loginLogs exists for older demo databases
    if (!Array.isArray(db.loginLogs)) {
      db.loginLogs = [];
      changed = true;
    }
    // Ensure questions exists for older demo databases
    if (!Array.isArray(db.questions)) {
      db.questions = [];
      changed = true;
    }
    // START - PART AMNY (MODULE 4: PROGRESS DEMO DATA GUARD)
    // Ensure progress exists for older demo databases
    if (!Array.isArray(db.progress)) {
      db.progress = [];
      changed = true;
    }
    // END - PART AMNY (MODULE 4: PROGRESS DEMO DATA GUARD)
    if (changed) {
      writeDb(db);
    }

    return db;
  } catch {
    const seed = createSeedData();
    writeDb(seed);
    return seed;
  }
}

function writeDb(db) {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

function sanitizeStudent(row) {
  return {
    id: row.id,
    studentCode: row.studentCode,
    name: row.name,
    role: "student",
    avatarKey: row.avatarKey,
    specialNeedType: row.specialNeedType,
    learningPreference: row.learningPreference,
    accessibilitySettings: {
      ...DEFAULT_ACCESSIBILITY,
      ...(row.accessibilitySettings || {}),
    },
    isActive: row.isActive !== false,
    createdAt: row.createdAt,
  };
}

function sanitizeStaff(row) {
  return {
    id: row.id,
    staffCode: row.staffCode,
    name: row.name,
    displayName: row.displayName || null,
    email: row.email,
    role: row.role,
    phone: row.phone || null,
    unit: row.unit || null,
    bio: row.bio || null,
    accessibilitySettings: {
      ...DEFAULT_ACCESSIBILITY,
      ...(row.accessibilitySettings || {}),
    },
    isActive: row.isActive !== false,
    createdAt: row.createdAt,
  };
}

function newId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

module.exports = {
  DEFAULT_ACCESSIBILITY,
  readDb,
  writeDb,
  sanitizeStudent,
  sanitizeStaff,
  newId,
};
