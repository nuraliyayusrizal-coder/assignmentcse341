const express = require("express");
const authController = require("../controllers/authController");
const { requireAuth } = require("../middleware/accessControl");

const router = express.Router();

// Public authentication endpoints
router.get("/students/avatars", authController.listStudentAvatars);
router.post("/student/login", authController.studentLogin);
router.post("/staff/login", authController.staffLogin);

// Authenticated session endpoints
router.get("/me", requireAuth, authController.getCurrentUser);
router.post("/logout", requireAuth, authController.logout);

module.exports = router;
