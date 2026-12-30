
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./SocialPages.css";
import { completeActivityReward } from "../../services/rewardService";

// START - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)
import { useAuth } from "../../context/AuthContext";
import { playActivityAudio } from "../../utils/activityAudio";
import RewardCelebration from "../../components/rewards/RewardCelebration";
// END - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)

import emotionsImage from "../../assets/social1.png";
import friendsImage from "../../assets/social2.png";
import situationsImage from "../../assets/social3.png";

function SocialPages() {

  // START - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const { accessibilitySettings } = useAuth();
  const audioEnabled = accessibilitySettings.audioCues;
  // END - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const navigate = useNavigate();

  const activities = [
    {
      title: "Understanding Emotions",
      description: "Learn to recognise different feelings and emotions!",
      image: emotionsImage,
      questions: [
        {
          question: "Which face shows happiness?",
          visual: "😊",
          options: ["Happy", "Sad", "Angry"],
          answer: "Happy",
        },
        {
          question: "How do you feel when you lose your favourite toy?",
          visual: "🧸",
          options: ["Happy", "Sad", "Excited"],
          answer: "Sad",
        },
        {
          question: "Which face shows anger?",
          visual: "😠",
          options: ["Scared", "Happy", "Angry"],
          answer: "Angry",
        },
      ],
    },
    {
      title: "Making Friends",
      description: "Learn how to make friends and play together!",
      image: friendsImage,
      questions: [
        {
          question: "What should you say when meeting a new friend?",
          visual: "👋",
          options: ["Hello!", "Go away!", "Be quiet!"],
          answer: "Hello!",
        },
        {
          question: "Your friend is playing alone. What can you do?",
          visual: "🧒",
          options: [
            "Ignore your friend",
            "Invite your friend to play",
            "Take their toys",
          ],
          answer: "Invite your friend to play",
        },
        {
          question: "What should you do when playing with friends?",
          visual: "🧩",
          options: [
            "Play together",
            "Push your friends",
            "Grab everything",
          ],
          answer: "Play together",
        },
      ],
    },
    {
      title: "Social Situations",
      description: "Choose the right action in everyday situations!",
      image: situationsImage,
      questions: [
        {
          question: "You need help with your homework. What should you do?",
          visual: "📚",
          options: [
            "Ask for help",
            "Throw your book",
            "Shout at everyone",
          ],
          answer: "Ask for help",
        },
        {
          question: "Someone gives you a gift. What should you say?",
          visual: "🎁",
          options: ["Sorry", "Thank you", "Goodbye"],
          answer: "Thank you",
        },
        {
          question: "You accidentally bump into someone. What should you say?",
          visual: "🙋",
          options: ["Sorry", "Go away", "Nothing"],
          answer: "Sorry",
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

  const currentQuestion =
    selectedActivity?.questions[questionIndex];

  const submitReward = async () => {
    try {
      const result = await completeActivityReward({
        completionId: completionIdRef.current,
        activityName: `Social Skills - ${selectedActivity.title}`,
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
    if (
      questionIndex <
      selectedActivity.questions.length - 1
    ) {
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
    setFinished(false);
    setQuestionIndex(0);
    setSelectedAnswer("");
    setFeedback("");
    setScore(0);
  };

  return (
    <div className="social-page">

      <header className="social-header">
        <h2>PPDK Learning World</h2>
        <span>Social Skills</span>
      </header>

      <button
        className="social-back"
        onClick={() => navigate("/dashboard")}
      >
        ← Back to Dashboard
      </button>

      {!selectedActivity ? (
        <>
          <section className="social-welcome">
            <img src={emotionsImage} alt="Social Skills" />
            <div>
              <h1>Let's Learn Social Skills!</h1>
            </div>
          </section>

          <section className="social-activities">
            <h2>Choose Your Activity</h2>

            <div className="social-grid">
              {activities.map((activity) => (
                <button
                  className="social-card"
                  key={activity.title}
                  onClick={() => startActivity(activity)}
                >
                  <img
                    src={activity.image}
                    alt={activity.title}
                    className="social-card-image"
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
        <section className="social-game">
          <div className="social-result">
            <div className="social-result-icon">🏆</div>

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

            <button
              onClick={() => startActivity(selectedActivity)}
            >
              Play Again
            </button>

            <button
              className="social-secondary"
              onClick={backToActivities}
            >
              Choose Another Activity
            </button>
          </div>
        </section>
      ) : (
        <section className="social-game">

          <h2>{selectedActivity.title}</h2>

          <p className="social-progress">
            Question {questionIndex + 1} of 3
          </p>

          <div className="social-question-card">

            <div className="social-visual">
              {currentQuestion.visual}
            </div>

            <h2>{currentQuestion.question}</h2>


            <button
              className="communication-audio-button"
              onClick={speakQuestion}
            >
              🔊 Listen to Question
            </button>

            <div className="social-options">
              {currentQuestion.options.map((option) => (
                <button
                  key={option}
                  className={
                    selectedAnswer === option ? "selected" : ""
                  }
                  onClick={() =>
                    !feedback && setSelectedAnswer(option)
                  }
                  disabled={!!feedback}
                >
                  {option}
                </button>
              ))}
            </div>

            {feedback && (
              <p
                className={
                  feedback.startsWith("Correct")
                    ? "correct"
                    : "wrong"
                }
              >
                {feedback}
              </p>
            )}

            {!feedback ? (
              <button
                className="social-action"
                onClick={checkAnswer}
                disabled={!selectedAnswer}
              >
                Check Answer
              </button>
            ) : (
              <button
                className="social-action"
                onClick={nextQuestion}
              >
                {questionIndex === 2
                  ? "See My Score"
                  : "Next Question"}
              </button>
            )}
          </div>

          <p className="social-score">⭐ Score: {score}</p>

          <button
            className="social-secondary"
            onClick={backToActivities}
          >
            Back to Activities
          </button>
        </section>
      )}
    </div>
  );
}

export default SocialPages;

