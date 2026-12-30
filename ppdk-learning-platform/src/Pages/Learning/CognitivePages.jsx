
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./CognitivePages.css";
import { completeActivityReward } from "../../services/rewardService";

// START - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)
import { useAuth } from "../../context/AuthContext";
import { playActivityAudio } from "../../utils/activityAudio";
import RewardCelebration from "../../components/rewards/RewardCelebration";
// END - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)

import cognitiveIcon from "../../assets/cate3.png";
import matchColourImage from "../../assets/C1.png";
import usedForImage from "../../assets/C2.png";
import guessShapeImage from "../../assets/C3.png";

function CognitivePages() {

  // START - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const { accessibilitySettings } = useAuth();
  const audioEnabled = accessibilitySettings.audioCues;
  // END - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const navigate = useNavigate();

  const activities = [
    {
      title: "Match the Colour!",
      description: "Choose the correct colour.",
      image: matchColourImage,
      questions: [
        {
          question: "What colour is the apple?",
          visual: "🍎",
          options: ["Red", "Blue", "Yellow"],
          answer: "Red",
        },
        {
          question: "What colour is the banana?",
          visual: "🍌",
          options: ["Green", "Yellow", "Pink"],
          answer: "Yellow",
        },
        {
          question: "What colour is the leaf?",
          visual: "🍃",
          options: ["Purple", "Green", "Orange"],
          answer: "Green",
        },
      ],
    },
    {
      title: "What Is It Used For?",
      description: "Choose the correct use of an object.",
      image: usedForImage,
      questions: [
        {
          question: "What do we use a toothbrush for?",
          visual: "🪥",
          options: ["Brush teeth", "Eat food", "Draw pictures"],
          answer: "Brush teeth",
        },
        {
          question: "What do we use an umbrella for?",
          visual: "☂️",
          options: ["Cut paper", "Stay dry", "Comb hair"],
          answer: "Stay dry",
        },
        {
          question: "What do we use a spoon for?",
          visual: "🥄",
          options: ["Eat food", "Write a letter", "Wash clothes"],
          answer: "Eat food",
        },
      ],
    },
    {
      title: "Guess the Shape!",
      description: "Look at the shape and choose its name.",
      image: guessShapeImage,
      questions: [
        {
          question: "What shape is this?",
          visual: "●",
          options: ["Square", "Circle", "Triangle"],
          answer: "Circle",
        },
        {
          question: "What shape is this?",
          visual: "■",
          options: ["Rectangle", "Star", "Square"],
          answer: "Square",
        },
        {
          question: "What shape is this?",
          visual: "▲",
          options: ["Triangle", "Circle", "Heart"],
          answer: "Triangle",
        },
      ],
    },
  ];

  const [selectedActivity, setSelectedActivity] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const completionIdRef = useRef(crypto.randomUUID());
  const [rewardResult, setRewardResult] = useState(null);
  const [rewardError, setRewardError] = useState("");

  const currentQuestion =
    selectedActivity !== null
      ? activities[selectedActivity].questions[questionIndex]
      : null;

  const submitReward = async () => {
    try {
      const result = await completeActivityReward({
        completionId: completionIdRef.current,
        activityName: `Cognitive - ${activities[selectedActivity].title}`,
        score,
        totalQuestions: activities[selectedActivity].questions.length,
      });

      setRewardResult(result);
      setRewardError("");
    } catch (error) {
      console.error("Failed to submit reward:", error);
      setRewardError("Unable to save your stars. Please try again later.");
    }
  };

  // Audio Guidance
  const speakQuestion = () => {
    if (!currentQuestion?.question) return;

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();

      const speech = new SpeechSynthesisUtterance(
        currentQuestion.question
      );

      speech.lang = "en-US";
      speech.rate = 0.85;
      speech.pitch = 1;

      window.speechSynthesis.speak(speech);
    }
  };

  const startActivity = (index) => {
    setSelectedActivity(index);
    completionIdRef.current = crypto.randomUUID();
    setQuestionIndex(0);
    setSelectedAnswer("");
    setFeedback("");
    setScore(0);
    setFinished(false);
    setRewardResult(null);
    setRewardError("");
  };

  const checkAnswer = () => {
    if (!selectedAnswer || feedback) return;

    if (selectedAnswer === currentQuestion.answer) {
      setFeedback("Correct! Great job! 🎉");
      // START - PART ZULAIKHA (MODULE 3: CORRECT ANSWER AUDIO)
      playActivityAudio("correct.wav", audioEnabled);
      // END - PART ZULAIKHA (MODULE 3: CORRECT ANSWER AUDIO)
      setScore((previousScore) => previousScore + 1);
    } else {
      setFeedback("Not quite! Try the next one! 💪");
      // START - PART ZULAIKHA (MODULE 3: WRONG ANSWER AUDIO)
      playActivityAudio("wrong.wav", audioEnabled);
      // END - PART ZULAIKHA (MODULE 3: WRONG ANSWER AUDIO)
    }
  };

  const nextQuestion = () => {
    const totalQuestions = activities[selectedActivity].questions.length;

    if (questionIndex < totalQuestions - 1) {
      setQuestionIndex((previousIndex) => previousIndex + 1);
      setSelectedAnswer("");
      setFeedback("");
    } else {
      setFinished(true);
      // START - PART ZULAIKHA (MODULE 3: COMPLETION CELEBRATION AUDIO)
      playActivityAudio("cheering.mp3", audioEnabled);
      // END - PART ZULAIKHA (MODULE 3: COMPLETION CELEBRATION AUDIO)
      submitReward();
    }
  };

  const backToActivities = () => {
    setSelectedActivity(null);
    setQuestionIndex(0);
    setSelectedAnswer("");
    setFeedback("");
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="cognitive-page">
      <header className="cognitive-header">
        <h2>PPDK Learning World</h2>
        <span>Cognitive</span>
      </header>

      <button
        className="cognitive-back"
        onClick={() => navigate("/dashboard")}
      >
        ← Back to Dashboard
      </button>

      {selectedActivity === null ? (
        <>
          <section className="cognitive-welcome">
            <img src={cognitiveIcon} alt="Cognitive" />
            <div>
              <h1>Let's Think and Explore!</h1>
            </div>
          </section>

          <section className="cognitive-activities">
            <h2>Choose Your Activity</h2>

            <div className="cognitive-grid">
              {activities.map((activity, index) => (
                <button
                  className="cognitive-card"
                  key={activity.title}
                  onClick={() => startActivity(index)}
                >
                  <img
                    src={activity.image}
                    alt={activity.title}
                    className="cognitive-card-image"
                  />
                  <h3>{activity.title}</h3>
                  <p>{activity.description}</p>
                  <span>Start Activity →</span>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : finished ? (
        <section className="cognitive-game">
          <div className="cognitive-result">
            <div className="cognitive-result-icon">🏆</div>
            <h1>Activity Completed!</h1>
            <p>Well done! You have finished this activity.</p>
            <h2>
              Your Score: {score} /{" "}
              {activities[selectedActivity].questions.length}
            </h2>
            {rewardResult ? (
              /* START - PART ZULAIKHA (MODULE 3: REWARD DISPLAY) */
              <RewardCelebration
                stars={rewardResult.reward.stars}
                totalStars={rewardResult.totalStars}
              />
              /* END - PART ZULAIKHA (MODULE 3: REWARD DISPLAY) */
            ) : rewardError ? (
              <p>{rewardError}</p>
            ) : (
              <p>Saving your rewards...</p>
            )}

            <button onClick={() => startActivity(selectedActivity)}>
              Play Again
            </button>

            <button
              className="cognitive-secondary"
              onClick={backToActivities}
            >
              Choose Another Activity
            </button>
          </div>
        </section>
      ) : (
        <section className="cognitive-game">
          <h2>{activities[selectedActivity].title}</h2>

          <p className="cognitive-progress">
            Question {questionIndex + 1} of{" "}
            {activities[selectedActivity].questions.length}
          </p>

          <div className="cognitive-question-card">
            <div className="cognitive-visual">
              {currentQuestion.visual}
            </div>

            <h2>{currentQuestion.question}</h2>

            <button
              className="communication-audio-button"
              onClick={speakQuestion}
            >
              🔊 Listen to Question
            </button>

            <div className="cognitive-options">
              {currentQuestion.options.map((option) => (
                <button
                  key={option}
                  className={selectedAnswer === option ? "selected" : ""}
                  onClick={() => {
                    if (!feedback) setSelectedAnswer(option);
                  }}
                  disabled={!!feedback}
                >
                  {option}
                </button>
              ))}
            </div>

            {feedback && (
              <p
                className={
                  feedback.startsWith("Correct") ? "correct" : "wrong"
                }
              >
                {feedback}
              </p>
            )}

            {feedback && (
              <p>
                {feedback.startsWith("Correct")
                  ? ""
                  : `Correct answer: ${currentQuestion.answer}`}
              </p>
            )}

            {!feedback ? (
              <button
                className="cognitive-action"
                onClick={checkAnswer}
                disabled={!selectedAnswer}
              >
                Check Answer
              </button>
            ) : (
              <button
                className="cognitive-action"
                onClick={nextQuestion}
              >
                {questionIndex ===
                  activities[selectedActivity].questions.length - 1
                  ? "See My Score"
                  : "Next Question"}
              </button>
            )}
          </div>

          <p className="cognitive-score">⭐ Score: {score}</p>

          <button
            className="cognitive-secondary"
            onClick={backToActivities}
          >
            Back to Activities
          </button>
        </section>
      )}
    </div>
  );
}

export default CognitivePages;

