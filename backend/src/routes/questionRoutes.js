const express = require("express");
const questionController = require("../controllers/questionController");
const { requireAuth, requireRole } = require("../middleware/accessControl");

const router = express.Router();

// Readable by all authenticated roles (so learning pages can fetch custom questions too)
router.get("/", requireAuth, questionController.listQuestions);

// Managing questions: Teacher & Admin only
router.post("/", requireAuth, requireRole("teacher", "admin"), questionController.createQuestion);
router.put("/:id", requireAuth, requireRole("teacher", "admin"), questionController.updateQuestion);
router.delete("/:id", requireAuth, requireRole("teacher", "admin"), questionController.deleteQuestion);

module.exports = router;
