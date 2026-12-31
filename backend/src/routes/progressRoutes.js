// Module 4: Progress Tracker & Analytics

const express = require("express");
const router = express.Router();

const { requireAuth, requireRole } = require("../middleware/accessControl");
const {
  recordProgress,
  syncProgress,
  getMyProgress,
  getStudentProgress,
} = require("../controllers/progressController");

// Record one completed activity.
router.post("/record", requireAuth, requireRole("student"), recordProgress);

// Receive progress that was buffered while the device was offline.
router.post("/sync", requireAuth, requireRole("student"), syncProgress);

// The logged-in student's own progress.
router.get("/me", requireAuth, requireRole("student"), getMyProgress);

// One student's progress, for Module 5's teacher reporting.
router.get(
  "/student/:id",
  requireAuth,
  requireRole("teacher", "admin"),
  getStudentProgress
);

module.exports = router;
