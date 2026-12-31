
const express = require("express");
const router = express.Router();

const { requireAuth, requireRole } = require("../middleware/accessControl");
const {
  isSupabaseConfigured,
  hasServiceRole,
  supabaseAdmin,
} = require("../config/supabase");

// START - PART ZULAIKHA (MODULE 3: SUPABASE REWARD)

function mapReward(row) {
  return {
    id: row.id,
    completionId: row.completion_id,
    studentId: row.student_id,
    activityName: row.activity_name,
    score: row.score,
    totalQuestions: row.total_questions,
    stars: row.stars,
    createdAt: row.created_at,
  };
}

function checkRewardDatabase(res) {
  if (!isSupabaseConfigured || !hasServiceRole) {
    res.status(503).json({
      error: "Reward database is not available.",
    });
    return false;
  }

  return true;
}

// Record a completed activity and award stars.
router.post(
  "/complete",
  requireAuth,
  requireRole("student"),
  async (req, res) => {
    try {
      const { activityName, score, totalQuestions, completionId } = req.body;

      if (
        typeof activityName !== "string" ||
        !activityName.trim() ||
        activityName.length > 100 ||
        !Number.isInteger(score) ||
        !Number.isInteger(totalQuestions) ||
        totalQuestions <= 0 ||
        score < 0 ||
        score > totalQuestions ||
        typeof completionId !== "string" ||
        !completionId.trim() ||
        completionId.length > 100
      ) {
        return res.status(400).json({
          error: "Invalid activity completion details.",
        });
      }

      if (!checkRewardDatabase(res)) return;

      if (!req.user.supabaseSessionToken) {
        return res.status(401).json({
          error: "Invalid or expired student session.",
        });
      }

      const { data, error } = await supabaseAdmin.rpc(
        "award_student_reward",
        {
          p_session_token: req.user.supabaseSessionToken,
          p_completion_id: completionId.trim(),
          p_activity_name: activityName.trim(),
          p_score: score,
          p_total_questions: totalQuestions,
        }
      );

      if (error) {
        console.error("[Reward RPC Error]", error);

        const message = error.message || "";

        if (message.includes("Invalid activity completion details")) {
          return res.status(400).json({
            error: "Invalid activity completion details.",
          });
        }

        if (message.includes("Invalid or expired student session")) {
          return res.status(401).json({
            error: "Invalid or expired student session.",
          });
        }

        if (message.includes("Completion ID has already been used")) {
          return res.status(409).json({
            error: "Completion ID has already been used.",
          });
        }

        return res.status(500).json({
          error: "Unable to record reward.",
        });
      }

      const reward = mapReward(data.reward);

      return res.status(data.duplicate ? 200 : 201).json({
        message: data.message,
        reward,
        totalStars: data.totalStars,
        duplicate: data.duplicate,
      });
    } catch (error) {
      console.error("[Reward Error]", error);

      return res.status(500).json({
        error: "Unable to record reward.",
      });
    }
  }
);

// Get the logged-in student's reward history and total stars.
router.get(
  "/history",
  requireAuth,
  requireRole("student"),
  async (req, res) => {
    try {
      if (!checkRewardDatabase(res)) return;

      const [historyResult, summaryResult] = await Promise.all([
        supabaseAdmin
          .from("reward_history")
          .select("*")
          .eq("student_id", req.user.id)
          .order("created_at", { ascending: false }),

        supabaseAdmin
          .from("student_rewards")
          .select("total_stars")
          .eq("student_id", req.user.id)
          .maybeSingle(),
      ]);

      if (historyResult.error || summaryResult.error) {
        console.error(
          "[Reward History Error]",
          historyResult.error || summaryResult.error
        );

        return res.status(500).json({
          error: "Unable to retrieve reward history.",
        });
      }

      const rewards = (historyResult.data || []).map(mapReward);
      const totalStars = summaryResult.data?.total_stars || 0;

      return res.json({
        totalStars,
        totalRewards: rewards.length,
        rewards,
      });
    } catch (error) {
      console.error("[Reward History Error]", error);

      return res.status(500).json({
        error: "Unable to retrieve reward history.",
      });
    }
  }
);

// END - PART ZULAIKHA (MODULE 3: SUPABASE REWARD)

module.exports = router;
