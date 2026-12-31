require("dotenv").config();

const express = require("express");
const cors = require("cors");

const { isSupabaseConfigured, hasServiceRole } = require("./config/supabase");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const rewardRoutes = require("./routes/rewardRoutes");
const activityRoutes = require("./routes/activityRoutes");
const questionRoutes = require("./routes/questionRoutes");

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin: CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json());

// Simple request logger so teammates can easily spot frontend <-> backend calls
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    console.log(
      `[${new Date().toLocaleTimeString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start}ms)`
    );
  });
  next();
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "ppdk-backend",
    mode: isSupabaseConfigured ? "supabase" : "demo",
    serviceRoleConfigured: hasServiceRole,
    timestamp: new Date().toISOString(),
  });
});

// Module 1 routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/rewards", rewardRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/questions", questionRoutes);

// other module routes
// START - PART AMNY (MODULE 4: PROGRESS ROUTES)
app.use("/api/progress", require("./routes/progressRoutes"));    // Module 4
// END - PART AMNY (MODULE 4: PROGRESS ROUTES)
// app.use("/api/teacher", require("./routes/teacherRoutes"));      // Module 5

// 404 handler for unknown API routes
app.use((req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("[Backend Error]", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal server error",
  });
});

app.listen(PORT, () => {
  console.log("==================================================");
  console.log(`PPDK Backend API running at http://localhost:${PORT}`);
  console.log(`Mode: ${isSupabaseConfigured ? "Supabase Live" : "Local Demo Mode (no backend/.env yet)"}`);
  console.log(`CORS allowed: ${CORS_ORIGIN}`);
  console.log("==================================================");
});
