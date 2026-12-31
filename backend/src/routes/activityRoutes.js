
const express = require("express");
const router = express.Router();

const {
  requireAuth,
  requireRole,
} = require("../middleware/accessControl");

const {
  isSupabaseConfigured,
  supabaseAdmin,
} = require("../config/supabase");

router.get(
  "/questions",
  requireAuth,
  requireRole("student","teacher","admin"),
  async (req, res) => {
    try {
      if (!isSupabaseConfigured || !supabaseAdmin) {
        return res.status(503).json({
          error: "Learning questions database is not available.",
        });
      }

      const { data, error } = await supabaseAdmin
        .from("learning_questions")
        .select("*")
        .order("id", { ascending: true });

      if (error) {
        console.error("Get learning questions error:", error);

        return res.status(500).json({
          error: "Failed to retrieve learning questions.",
        });
      }

      return res.status(200).json({
        totalQuestions: data.length,
        questions: data,
      });
    } catch (error) {
      console.error("Activity route error:", error);

      return res.status(500).json({
        error: "Something went wrong.",
      });
    }
  }
);

module.exports = router;
