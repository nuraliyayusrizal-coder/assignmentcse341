
import "./StudentDashboard.css";

import maskot from "../assets/mascot.png";
import literacyIcon from "../assets/cate1.png";
import numeracyIcon from "../assets/cate2.png";
import cognitiveIcon from "../assets/cate3.png";
import communicationIcon from "../assets/cate4.png";
import basicLivingIcon from "../assets/cate5.png";
import socialSkillsIcon from "../assets/cate6.png";

import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getAvatarMeta } from "../constants/avatars";
import { playTapSound } from "../utils/feedbackAudio";

function StudentDashboard() {
  const { user, role, logout, accessibilitySettings } = useAuth();
  const navigate = useNavigate();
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
          {/* START - PART ZULAIKHA (MODULE 3: MY REWARDS NAVIGATION) */}
          {role === "student" && (
            <button
              type="button"
              className="profile nav-pill-btn"
              onClick={() => {
                playTapSound(accessibilitySettings.audioCues);
                navigate("/rewards");
              }}
            >
              🏆 My Rewards
            </button>
          )}
          {/* END - PART ZULAIKHA (MODULE 3: MY REWARDS NAVIGATION) */}

          {/* START - PART AMNY (MODULE 4: MY PROGRESS NAVIGATION) */}
          {role === "student" && (
            <button
              type="button"
              className="profile nav-pill-btn"
              onClick={() => {
                playTapSound(accessibilitySettings.audioCues);
                navigate("/progress");
              }}
            >
              📊 My Progress
            </button>
          )}
          {/* END - PART AMNY (MODULE 4: MY PROGRESS NAVIGATION) */}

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
    </div>
  );
}

export default StudentDashboard;