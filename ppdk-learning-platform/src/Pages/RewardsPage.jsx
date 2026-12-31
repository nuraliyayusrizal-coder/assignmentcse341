
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getRewardHistory } from "../services/rewardService";
import { useAuth } from "../context/AuthContext";
import { playTapSound } from "../utils/feedbackAudio";
import "./RewardsPage.css";

function RewardsPage() {
    const navigate = useNavigate();
    const { accessibilitySettings } = useAuth();

    // START - PART ZULAIKHA (MODULE 3: REWARD PAGE)
    const [rewardData, setRewardData] = useState({
        totalStars: 0,
        totalRewards: 0,
        rewards: [],
    });

    const [rewardError, setRewardError] = useState("");
    const [selectedLevel, setSelectedLevel] = useState(null);

    useEffect(() => {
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
    }, []);
    // END - PART ZULAIKHA (MODULE 3: REWARD PAGE)


    // START - PART ZULAIKHA (MODULE 3: STAR LEVEL PROGRESSION)
    const totalStars = Number(rewardData.totalStars) || 0;

    const levelRanges = {
        1: { min: 0, max: 149, target: 150 },
        2: { min: 150, max: 450, target: 500 },
        3: { min: 451, max: 700, target: 700 },
        4: { min: 701, max: 999, target: 1000 },
        5: { min: 1000, max: Infinity, target: null },
    };

    const currentLevel =
        totalStars < 150 ? 1 :
            totalStars <= 450 ? 2 :
                totalStars <= 700 ? 3 :
                    totalStars <= 999 ? 4 : 5;

    const isMaxLevel = currentLevel === 5;

    const levelNames = {
        1: "Beginner",
        2: "Explorer",
        3: "Achiever",
        4: "Champion",
        5: "Master",
    };

    const levelIcons = {
        1: "⭐",
        2: "💎",
        3: "🏆",
        4: "👑",
        5: "🎁",
    };

    const displayedLevel = selectedLevel ?? currentLevel;
    const selectedRange = levelRanges[displayedLevel];

    const displayedLevelTarget =
        displayedLevel === 5 ? 1000 : selectedRange.target;

    const displayedLevelStatus =
        displayedLevel < currentLevel
            ? "Unlocked"
            : displayedLevel === currentLevel
                ? "Current Level"
                : "Locked";

    const displayedLevelProgress =
        displayedLevel > currentLevel
            ? 0
            : displayedLevel === 5
                ? 100
                : displayedLevel < currentLevel
                    ? 100
                    : (Math.min(totalStars, displayedLevelTarget) /
                        displayedLevelTarget) * 100;

    const displayedLevelStars =
        displayedLevel > currentLevel
            ? 0
            : displayedLevel === 5
                ? totalStars
                : displayedLevel < currentLevel
                    ? displayedLevelTarget
                    : Math.min(totalStars, displayedLevelTarget);

    const nextLevelThreshold = {
        1: 150,
        2: 451,
        3: 701,
        4: 1000,
    };

    const starsToNextLevel = isMaxLevel
        ? 0
        : nextLevelThreshold[currentLevel] - totalStars;

    // END - PART ZULAIKHA (MODULE 3: STAR LEVEL PROGRESSION)

    // START - PART ZULAIKHA (MODULE 3: PAGE NAVIGATION)
    const handleBack = () => {
        playTapSound(accessibilitySettings.audioCues);
        navigate("/dashboard");
    };
    // END - PART ZULAIKHA (MODULE 3: PAGE NAVIGATION)

    return (
        <main className="rewards-page">
            {/* START - PART ZULAIKHA (MODULE 3: REWARD PAGE HEADER) */}
            <header className="rewards-page-header">
                <button type="button" onClick={handleBack}>
                    ← Back to Dashboard
                </button>
                <h1>🏆 My Rewards</h1>
                <p>Your learning journey, one star at a time!</p>
            </header>
            {/* END - PART ZULAIKHA (MODULE 3: REWARD PAGE HEADER) */}

            {/* START - PART ZULAIKHA (MODULE 3: REWARD SUMMARY) */}
            <section className="rewards-summary">
                <div className="rewards-total-stars">
                    <span>⭐</span>
                    <strong>{totalStars}</strong>
                    <p>Total Stars Earned</p>
                </div>

                <div className="rewards-summary-stat">
                    <strong>{rewardData.totalRewards}</strong>
                    <p>Completed Activities</p>
                </div>
            </section>
            {/* END - PART ZULAIKHA (MODULE 3: REWARD SUMMARY) */}

            {/* START - PART ZULAIKHA (MODULE 3: INTERACTIVE STAR JOURNEY) */}
            <section className="star-journey">
                <h2>⭐ Star Journey</h2>

                <div className="level-selector">
                    <button
                        type="button"
                        className="level-arrow"
                        disabled={displayedLevel === 1}
                        onClick={() => setSelectedLevel(displayedLevel - 1)}
                        aria-label="Previous level"
                    >
                        ❮
                    </button>

                    <div className={`level-display level-display-${displayedLevel}`}>
                        <span className={`level-status ${displayedLevelStatus.toLowerCase().replace(" ", "-")}`}>
                            {displayedLevelStatus}
                        </span>

                        <div className="level-large-icon">
                            {levelIcons[displayedLevel]}
                        </div>

                        <h3>Level {displayedLevel}</h3>
                        <h4>{levelNames[displayedLevel]}</h4>

                        <p className="level-star-range">
                            {selectedRange.max === Infinity
                                ? "1,000+ Stars"
                                : `${selectedRange.min.toLocaleString()} - ${selectedRange.max.toLocaleString()} Stars`}
                        </p>

                        <div className="selected-level-progress">
                            <div className="selected-level-progress-track">
                                <div
                                    className="selected-level-progress-fill"
                                    style={{ width: `${displayedLevelProgress}%` }}
                                />
                            </div>

                            <p>
                                {displayedLevel === 5
                                    ? displayedLevel <= currentLevel
                                        ? `${totalStars.toLocaleString()} ⭐`
                                        : "1,000+ ⭐"
                                    : `${displayedLevelStars.toLocaleString()} / ${displayedLevelTarget.toLocaleString()} ⭐`}
                            </p>
                        </div>

                        <p className="level-extra-info">
                            {displayedLevel === currentLevel
                                ? isMaxLevel
                                    ? "Congratulations! You reached the highest level!"
                                    : `${starsToNextLevel} more stars to reach Level ${currentLevel + 1}`
                                : displayedLevel < currentLevel
                                    ? "You have already unlocked this level!"
                                    : "Earn more stars to unlock this level!"}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="level-arrow"
                        disabled={displayedLevel === 5}
                        onClick={() => setSelectedLevel(displayedLevel + 1)}
                        aria-label="Next level"
                    >
                        ❯
                    </button>
                </div>

                <div className="level-navigation-dots">
                    {[1, 2, 3, 4, 5].map((level) => (
                        <button
                            key={level}
                            type="button"
                            className={displayedLevel === level ? "active" : ""}
                            onClick={() => setSelectedLevel(level)}
                            aria-label={`View level ${level}`}
                        />
                    ))}
                </div>
            </section>
            {/* END - PART ZULAIKHA (MODULE 3: INTERACTIVE STAR JOURNEY) */}


            {/* START - PART ZULAIKHA (MODULE 3: REWARD HISTORY) */}
            <section className="reward-history-section">
                <div className="reward-history-heading">
                    <div>
                        <h2>📜 Reward History</h2>
                        <p>{rewardData.totalRewards} activities completed</p>
                    </div>
                </div>

                {rewardError && <p className="reward-error">{rewardError}</p>}

                {rewardData.rewards.length === 0 ? (
                    <p className="empty-rewards">
                        No rewards earned yet. Complete an activity to earn stars!
                    </p>
                ) : (
                    <div className="reward-history-scroll">
                        {rewardData.rewards.map((reward) => (
                            <div className="reward-history-item" key={reward.id}>

                                <div>
                                    <strong>{reward.activityName}</strong>

                                    <p className="reward-date">
                                        {new Date(reward.createdAt).toLocaleString("en-MY", {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                            hour12: true,
                                        })}
                                    </p>

                                    <p>
                                        Score: {reward.score}/{reward.totalQuestions}
                                    </p>
                                </div>


                                <strong className="reward-stars">
                                    +{reward.stars} ⭐
                                </strong>
                            </div>
                        ))}
                    </div>
                )}
            </section>
            {/* END - PART ZULAIKHA (MODULE 3: REWARD HISTORY) */}
        </main>
    );
}

export default RewardsPage;
