
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./NumeracyPages.css";
import { completeActivityReward } from "../../services/rewardService";

// START - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)
import { useAuth } from "../../context/AuthContext";
import { playActivityAudio } from "../../utils/activityAudio";
import RewardCelebration from "../../components/rewards/RewardCelebration";
// END - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)

import numeracyIcon from "../../assets/cate2.png";
import countImage from "../../assets/N1.png";
import numberImage from "../../assets/N2.png";
import additionImage from "../../assets/N3.png";

function NumeracyPages() {

  // START - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const { accessibilitySettings } = useAuth();
  const audioEnabled = accessibilitySettings.audioCues;
  // END - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const navigate = useNavigate();

  const activities = [
    {
      title: "Count the Objects",
      description: "Count how many objects you can see!",
      image: countImage,
      questions: [
        { question: "How many apples?", visual: "🍎 🍎 🍎", options: ["2", "3", "4"], answer: "3" },
        { question: "How many stars?", visual: "⭐ ⭐ ⭐ ⭐", options: ["3", "4", "5"], answer: "4" },
        { question: "How many balls?", visual: "⚽ ⚽", options: ["1", "2", "3"], answer: "2" },
      ],
    },
    {
      title: "Choose the Number",
      description: "Choose the correct number!",
      image: numberImage,
      questions: [
        { question: "Which number is FIVE?", visual: "5", options: ["3", "5", "8"], answer: "5" },
        { question: "Which number is TWO?", visual: "2", options: ["1", "2", "4"], answer: "2" },
        { question: "Which number is SEVEN?", visual: "7", options: ["6", "7", "9"], answer: "7" },
      ],
    },
    {
      title: "Simple Addition",
      description: "Let's learn how to add numbers!",
      image: additionImage,
      questions: [
        { question: "What is 1 + 1?", visual: "1 + 1 = ?", options: ["1", "2", "3"], answer: "2" },
        { question: "What is 2 + 1?", visual: "2 + 1 = ?", options: ["2", "3", "4"], answer: "3" },
        { question: "What is 2 + 2?", visual: "2 + 2 = ?", options: ["3", "4", "5"], answer: "4" },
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

  const startActivity = (activity) => {
    window.speechSynthesis?.cancel();
    setSelectedActivity(activity);
    completionIdRef.current = crypto.randomUUID();
    setQuestionIndex(0);
    setSelectedAnswer("");
    setFeedback("");
    setScore(0);
    setFinished(false);
    setRewardResult(null);
    setRewardError("");
  };

  const currentQuestion = selectedActivity?.questions[questionIndex];
  const submitReward = async () => {
    try {
      const result = await completeActivityReward({
        completionId: completionIdRef.current,
        activityName: `Numeracy - ${selectedActivity.title}`,
        score,
        totalQuestions: selectedActivity.questions.length,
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

  const checkAnswer = () => {
    if (!selectedAnswer || feedback) return;

    if (selectedAnswer === currentQuestion.answer) {
      setFeedback("Correct! Great job! 🎉");
      // START - PART ZULAIKHA (MODULE 3: CORRECT ANSWER AUDIO)
      playActivityAudio("correct.wav", audioEnabled);
      // END - PART ZULAIKHA (MODULE 3: CORRECT ANSWER AUDIO)
      setScore((previous) => previous + 1);
    } else {
      setFeedback("Not quite! Try the next one! 💪");
      // START - PART ZULAIKHA (MODULE 3: WRONG ANSWER AUDIO)
      playActivityAudio("wrong.wav", audioEnabled);
      // END - PART ZULAIKHA (MODULE 3: WRONG ANSWER AUDIO)
    }
  };

  const nextQuestion = () => {
    window.speechSynthesis?.cancel();

    if (questionIndex < selectedActivity.questions.length - 1) {
      setQuestionIndex((previous) => previous + 1);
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
    window.speechSynthesis?.cancel();
    setSelectedActivity(null);
    setFinished(false);
  };

  return (
    <div className="numeracy-page">
      <header className="numeracy-header">
        <h2>PPDK Learning World</h2>
        <span>Numeracy</span>
      </header>

      <button className="numeracy-back" onClick={() => navigate("/dashboard")}>
        ← Back to Dashboard
      </button>

      {!selectedActivity ? (
        <>
          <section className="numeracy-welcome">
            <img src={numeracyIcon} alt="Numeracy" />
            <div>
              <h1>Let's Learn Numbers!</h1>
            </div>
          </section>

          <section className="numeracy-activities">
            <h2>Choose Your Activity</h2>

            <div className="numeracy-grid">
              {activities.map((activity) => (
                <button
                  className="numeracy-card"
                  key={activity.title}
                  onClick={() => startActivity(activity)}
                >
                  <img
                    src={activity.image}
                    alt={activity.title}
                    className="numeracy-card-image"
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
        <section className="numeracy-game">
          <div className="numeracy-result">
            <div className="numeracy-result-icon">🏆</div>
            <h1>Activity Completed!</h1>
            <p>Well done! You have finished this activity.</p>
            <h2>Your Score: {score} / 3</h2>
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
            <button className="numeracy-secondary" onClick={backToActivities}>
              Choose Another Activity
            </button>
          </div>
        </section>
      ) : (
        <section className="numeracy-game">
          <h2>{selectedActivity.title}</h2>
          <p className="numeracy-progress">
            Question {questionIndex + 1} of 3
          </p>

          <div className="numeracy-question-card">
            <div className="numeracy-visual">{currentQuestion.visual}</div>
            <h2>{currentQuestion.question}</h2>

            <button
              className="numeracy-audio-button"
              onClick={speakQuestion}
            >
              🔊 Listen to Question
            </button>

            <div className="numeracy-options">
              {currentQuestion.options.map((option) => (
                <button
                  key={option}
                  className={selectedAnswer === option ? "selected" : ""}
                  onClick={() => !feedback && setSelectedAnswer(option)}
                  disabled={!!feedback}
                >
                  {option}
                </button>
              ))}
            </div>

            {feedback && (
              <p className={feedback.startsWith("Correct") ? "correct" : "wrong"}>
                {feedback}
              </p>
            )}

            {!feedback ? (
              <button
                className="numeracy-action"
                onClick={checkAnswer}
                disabled={!selectedAnswer}
              >
                Check Answer
              </button>
            ) : (
              <button className="numeracy-action" onClick={nextQuestion}>
                {questionIndex === 2 ? "See My Score" : "Next Question"}
              </button>
            )}
          </div>

          <p className="numeracy-score">⭐ Score: {score}</p>
          <button className="numeracy-secondary" onClick={backToActivities}>
            Back to Activities
          </button>
        </section>
      )}
    </div>
  );
}

export default NumeracyPages;

