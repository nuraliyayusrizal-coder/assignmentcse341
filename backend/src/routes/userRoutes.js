const express = require("express");
const userController = require("../controllers/userController");
const { requireAuth, requireRole } = require("../middleware/accessControl");

const router = express.Router();

// Any logged-in user can save their own accessibility preferences
router.patch("/me/accessibility", requireAuth, userController.updateMyAccessibility);

// Logged-in Teacher & Admin self-service profile & password
router.patch("/me/profile", requireAuth, requireRole("teacher", "admin"), userController.updateMyProfile);
router.patch("/me/password", requireAuth, requireRole("teacher", "admin"), userController.changeMyPassword);

// Student roster: readable by Teacher & Admin (reusable by Module 5: Teacher Dashboard & Reporting)
router.get("/students", requireAuth, requireRole("teacher", "admin"), userController.listStudents);

// Student account management: Admin ONLY
router.post("/students", requireAuth, requireRole("admin"), userController.createStudent);
router.put("/students/:id", requireAuth, requireRole("admin"), userController.updateStudent);
router.patch("/students/:id/pin", requireAuth, requireRole("admin"), userController.resetStudentPin);
router.delete("/students/:id", requireAuth, requireRole("admin"), userController.deleteStudent);

// Staff account management: Admin ONLY
router.get("/staff", requireAuth, requireRole("admin"), userController.listStaff);
router.post("/staff", requireAuth, requireRole("admin"), userController.createStaff);
router.put("/staff/:id", requireAuth, requireRole("admin"), userController.updateStaff);
router.patch("/staff/:id/password", requireAuth, requireRole("admin"), userController.resetStaffPassword);
router.delete("/staff/:id", requireAuth, requireRole("admin"), userController.deleteStaff);

// Login Activity Logs: Admin ONLY
router.get("/login-logs", requireAuth, requireRole("admin"), userController.listLoginLogs);

module.exports = router;
