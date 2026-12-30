
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./BasicLiving.css";
import { completeActivityReward } from "../../services/rewardService";

// START - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)
import { useAuth } from "../../context/AuthContext";
import { playActivityAudio } from "../../utils/activityAudio";
import RewardCelebration from "../../components/rewards/RewardCelebration";
// END - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)

import basicLivingIcon from "../../assets/cate5.png";
import personalHygieneImage from "../../assets/Basic1.png";
import dailyRoutineImage from "../../assets/Basic2.png";
import householdChoresImage from "../../assets/Basic3.png";

function BasicLiving() {
  // START - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const { accessibilitySettings } = useAuth();
  const audioEnabled = accessibilitySettings.audioCues;
  // END - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const navigate = useNavigate();

  const activities = [
    {
      title: "Personal Hygiene",
      description: "Learn how to keep your body clean and healthy!",
      image: personalHygieneImage,
      questions: [
        {
          question: "What do we use to brush our teeth?",
          visual: "🪥",
          options: ["Soap", "Toothbrush", "Towel"],
          answer: "Toothbrush",
        },
        {
          question: "What do we use to wash our hands?",
          visual: "🧼",
          options: ["Soap", "Pencil", "Spoon"],
          answer: "Soap",
        },
        {
          question: "What do we use to dry our body?",
          visual: "🛁",
          options: ["Book", "Plate", "Towel"],
          answer: "Towel",
        },
      ],
    },
    {
      title: "Daily Routine",
      description: "Learn about the activities we do every day!",
      image: dailyRoutineImage,
      questions: [
        {
          question: "What should we do after waking up?",
          visual: "🌞",
          options: ["Brush our teeth", "Go to sleep", "Play games"],
          answer: "Brush our teeth",
        },
        {
          question: "What do we eat in the morning?",
          visual: "🍞",
          options: ["Dinner", "Breakfast", "Supper"],
          answer: "Breakfast",
        },
        {
          question: "What should we do at night?",
          visual: "🌙",
          options: ["Go to school", "Eat breakfast", "Go to sleep"],
          answer: "Go to sleep",
        },
      ],
    },
    {
      title: "Household Chores",
      description: "Discover how to help keep our house clean!",
      image: householdChoresImage,
      questions: [
        {
          question: "What do we use to sweep the floor?",
          visual: "🧹",
          options: ["Broom", "Pillow", "Cup"],
          answer: "Broom",
        },
        {
          question: "Where should we put dirty clothes?",
          visual: "🧺",
          options: ["Fridge", "Laundry basket", "Table"],
          answer: "Laundry basket",
        },
        {
          question: "What should we do after playing with toys?",
          visual: "🧸",
          options: [
            "Leave them outside",
            "Throw them away",
            "Put them away",
          ],
          answer: "Put them away",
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

  const startActivity = (activity) => {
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
        activityName: `Basic Living - ${selectedActivity.title}`,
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
    setSelectedActivity(null);
    setQuestionIndex(0);
    setSelectedAnswer("");
    setFeedback("");
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="basicliving-page">

      <header className="basicliving-header">
        <h2>PPDK Learning World</h2>
        <span>Basic Living Skills</span>
      </header>

      <button
        className="basicliving-back"
        onClick={() => navigate("/dashboard")}
      >
        ← Back to Dashboard
      </button>

      {!selectedActivity ? (
        <>
          <section className="basicliving-welcome">
            <img src={basicLivingIcon} alt="Basic Living" />
            <div>
              <h1>Let's Learn Basic Living Skills!</h1>
            </div>
          </section>

          <section className="basicliving-activities">
            <h2>Choose Your Activity</h2>

            <div className="basicliving-grid">
              {activities.map((activity) => (
                <button
                  className="basicliving-card"
                  key={activity.title}
                  onClick={() => startActivity(activity)}
                >
                  <img
                    src={activity.image}
                    alt={activity.title}
                    className="basicliving-card-image"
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
        <section className="basicliving-game">
          <div className="basicliving-result">
            <div className="basicliving-result-icon">🏆</div>

            <h1>Activity Completed!</h1>

            <p>
              Well done! You have finished this activity.
            </p>

            <h2>
              Your Score: {score} / {selectedActivity.questions.length}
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
              className="basicliving-secondary"
              onClick={backToActivities}
            >
              Choose Another Activity
            </button>
          </div>
        </section>
      ) : (
        <section className="basicliving-game">

          <h2>{selectedActivity.title}</h2>

          <p className="basicliving-progress">
            Question {questionIndex + 1} of{" "}
            {selectedActivity.questions.length}
          </p>

          <div className="basicliving-question-card">

            <div className="basicliving-visual">
              {currentQuestion.visual}
            </div>


            <h2>{currentQuestion.question}</h2>

            <button
              className="communication-audio-button"
              onClick={speakQuestion}
            >
              🔊 Listen to Question
            </button>

            <div className="basicliving-options">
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
              <p
                className={
                  feedback.startsWith("Correct") ? "correct" : "wrong"
                }
              >
                {feedback}
              </p>
            )}

            {!feedback ? (
              <button
                className="basicliving-action"
                onClick={checkAnswer}
                disabled={!selectedAnswer}
              >
                Check Answer
              </button>
            ) : (
              <button
                className="basicliving-action"
                onClick={nextQuestion}
              >
                {questionIndex === selectedActivity.questions.length - 1
                  ? "See My Score"
                  : "Next Question"}
              </button>
            )}
          </div>

          <p className="basicliving-score">
            ⭐ Score: {score}
          </p>

          <button
            className="basicliving-secondary"
            onClick={backToActivities}
          >
            Back to Activities
          </button>

        </section>
      )}
    </div>
  );
}

export default BasicLiving;

