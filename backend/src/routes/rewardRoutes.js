
const express = require("express");
const router = express.Router();

const { requireAuth, requireRole } = require("../middleware/accessControl");
const { readDb, writeDb, newId } = require("../data/demoDb");

function calculateStars(score, totalQuestions) {
  if (score === 0 || totalQuestions <= 0) return 0;

  const percentage = (score / totalQuestions) * 100;

  if (percentage === 100) return 5;
  if (percentage >= 80) return 4;
  if (percentage >= 60) return 3;
  if (percentage >= 40) return 2;
  return 1;
}

function getStudentRewards(studentId) {
  const db = readDb();

  const rewards = db.rewards
    .filter((item) => item.studentId === studentId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const totalStars = rewards.reduce(
    (total, item) => total + item.stars,
    0
  );

  return { rewards, totalStars };
}

// Record a completed activity and award stars.
router.post(
  "/complete",
  requireAuth,
  requireRole("student"),
  (req, res) => {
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

      const db = readDb();

      // Prevent duplicate rewards for the same completion.
      const existingReward = db.rewards.find(
        (reward) => reward.completionId === completionId.trim()
      );

      if (existingReward) {
        if (existingReward.studentId !== req.user.id) {
          return res.status(409).json({
            error: "Completion ID has already been used.",
          });
        }

        const { totalStars } = getStudentRewards(req.user.id);

        return res.json({
          message: "Reward already recorded.",
          reward: existingReward,
          totalStars,
          duplicate: true,
        });
      }

      const stars = calculateStars(score, totalQuestions);

      const reward = {
        id: newId("reward"),
        completionId: completionId.trim(),
        studentId: req.user.id,
        activityName: activityName.trim(),
        score,
        totalQuestions,
        stars,
        createdAt: new Date().toISOString(),
      };

      db.rewards.push(reward);
      writeDb(db);

      const { totalStars } = getStudentRewards(req.user.id);

      return res.status(201).json({
        message: "Reward recorded successfully.",
        reward,
        totalStars,
        duplicate: false,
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
  (req, res) => {
    try {
      const { rewards, totalStars } = getStudentRewards(req.user.id);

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

module.exports = router;
