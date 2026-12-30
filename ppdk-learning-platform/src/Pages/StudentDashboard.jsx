
import "./StudentDashboard.css";

import maskot from "../assets/mascot.png";
import literacyIcon from "../assets/cate1.png";
import numeracyIcon from "../assets/cate2.png";
import cognitiveIcon from "../assets/cate3.png";
import communicationIcon from "../assets/cate4.png";
import basicLivingIcon from "../assets/cate5.png";
import socialSkillsIcon from "../assets/cate6.png";

import { useNavigate } from "react-router-dom";
// START - PART ZULAIKHA (MODULE 3: REWARD DASHBOARD IMPORTS)
import { useEffect, useState } from "react";
import { getRewardHistory } from "../services/rewardService";
// END - PART ZULAIKHA (MODULE 3: REWARD DASHBOARD IMPORTS)

import { useAuth } from "../context/AuthContext";
import { getAvatarMeta } from "../constants/avatars";
import { playTapSound } from "../utils/feedbackAudio";

function StudentDashboard() {
  const { user, role, logout, accessibilitySettings } = useAuth();
  const navigate = useNavigate();
  // START - PART ZULAIKHA (MODULE 3: REWARD DASHBOARD STATE)
  const [rewardData, setRewardData] = useState({
    totalStars: 0,
    totalRewards: 0,
    rewards: [],
  });
  const [rewardError, setRewardError] = useState("");
  // END - PART ZULAIKHA (MODULE 3: REWARD DASHBOARD STATE)

  // START - PART ZULAIKHA (MODULE 3: FETCH REWARD HISTORY)
  useEffect(() => {
    if (role !== "student") return;

    const fetchRewards = async () => {
      try {
        const data = await getRewardHistory();
        setRewardData(data);
        setRewardError("");
      } catch (error) {
        setRewardError(error.message || "Unable to load reward history.");
      }
    };

    fetchRewards();
  }, [role]);
  // END - PART ZULAIKHA (MODULE 3: FETCH REWARD HISTORY)

  const studentName = user?.name || "Friend";
  const avatar = role === "student" ? getAvatarMeta(user?.avatarKey) : null;

  const handleLogout = async () => {
    playTapSound(accessibilitySettings.audioCues);
    await logout();
    navigate("/login", { replace: true });
  };

  const categories = [
    {
      name: "Literacy",
      image: literacyIcon,
      color: "pink",
      path: "/literacy",
    },
    {
      name: "Numeracy",
      image: numeracyIcon,
      color: "blue",
      path: "/numeracy",
    },
    {
      name: "Cognitive",
      image: cognitiveIcon,
      color: "purple",
      path: "/cognitive",
    },
    {
      name: "Communication",
      image: communicationIcon,
      color: "green",
      path: "/communication",
    },
    {
      name: "Basic Living",
      image: basicLivingIcon,
      color: "yellow",
      path: "/basic-living",
    },
    {
      name: "Social Skills",
      image: socialSkillsIcon,
      color: "orange",
      path: "/social-skills",
    },
  ];

  return (
    <div className="dashboard">

      <header className="navbar">
        <h2>PPDK Learning World</h2>
        <div className="navbar-actions">
          {role === "admin" && (
            <button
              type="button"
              className="nav-pill-btn"
              onClick={() => navigate("/admin")}
            >
              Admin Panel
            </button>
          )}
          {(role === "teacher" || role === "admin") && (
            <button
              type="button"
              className="nav-pill-btn"
              onClick={() => navigate("/teacher")}
            >
              Teacher View
            </button>
          )}
          <button
            type="button"
            className="profile nav-pill-btn"
            onClick={() => {
              playTapSound(accessibilitySettings.audioCues);
              navigate("/profile");
            }}
          >
            {avatar ? `${avatar.emoji} ` : ""}My Profile
          </button>
          <button
            type="button"
            className="nav-pill-btn logout-pill"
            onClick={handleLogout}
          >
            Log Out
          </button>
        </div>
      </header>

      <section className="welcome">
        <div>
          <h1>Hello, {studentName}!</h1>
          <h2>Let's Learn & Play!</h2>
          <p>Are you ready for adventure?</p>
        </div>

        <div className="mascot-container">
          <img src={maskot} alt="Welcome Buddy" />
        </div>
      </section>

      <section className="learning-section">
        <h2>Choose Your Adventure! 🎨</h2>
        <p>What would you like to learn today?</p>

        <div className="category-grid">
          {categories.map((category) => (
            <button
              key={category.name}
              className={`category-card ${category.color}`}
              onClick={() => navigate(category.path)}
            >
              <img
                src={category.image}
                alt={category.name}
                className="category-image"
              />

              <h3>{category.name}</h3>
              <span>Let's explore! ✨</span>
            </button>
          ))}
        </div>
      </section>

      {/* START - PART ZULAIKHA (MODULE 3: REWARD DASHBOARD DISPLAY) */}
      {role === "student" && (
        <section className="rewards">
          <h2>🏆 My Rewards</h2>
          <h3 className="stars">⭐ {rewardData.totalStars} Stars</h3>
          <p>Completed Activities: {rewardData.totalRewards}</p>

          {rewardError && <p>{rewardError}</p>}

          <h3>Reward History</h3>

          {rewardData.rewards.length === 0 ? (
            <p>No rewards earned yet. Complete an activity to earn stars!</p>
          ) : (
            <div>
              {rewardData.rewards.map((reward) => (
                <p key={reward.id}>
                  {reward.activityName} — {reward.score}/{reward.totalQuestions}
                  {" "}({reward.stars} ⭐)
                </p>
              ))}
            </div>
          )}
        </section>
      )}
      {/* END - PART ZULAIKHA (MODULE 3: REWARD DASHBOARD DISPLAY) */}

    </div>
  );
}

export default StudentDashboard;