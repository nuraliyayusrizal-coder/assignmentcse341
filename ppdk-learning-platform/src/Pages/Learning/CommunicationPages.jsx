
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./CommunicationPages.css";
import { completeActivityReward } from "../../services/rewardService";

// START - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)
import { useAuth } from "../../context/AuthContext";
import { playActivityAudio } from "../../utils/activityAudio";
import RewardCelebration from "../../components/rewards/RewardCelebration";
// END - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)

import communicationIcon from "../../assets/cate4.png";
import whatToSayIcon from "../../assets/_com1.png";
import feelingsIcon from "../../assets/_com2.png";
import instructionsIcon from "../../assets/_com3.png";

function CommunicationPages() {

  // START - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const { accessibilitySettings } = useAuth();
  const audioEnabled = accessibilitySettings.audioCues;
  // END - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const navigate = useNavigate();

  const activities = [
    {
      title: "What Should I Say?",
      description: "Let's learn the right words!",
      image: whatToSayIcon,
      questions: [
        {
          question: "When you meet your teacher, what should you say?",
          visual: "👩‍🏫",
          options: ["Goodbye", "Hello", "Sorry"],
          answer: "Hello",
        },
        {
          question: "When someone gives you a gift, what should you say?",
          visual: "🎁",
          options: ["Thank you", "No", "Stop"],
          answer: "Thank you",
        },
        {
          question: "When you need help, what should you say?",
          visual: "🙋",
          options: ["Goodbye", "Help me, please", "Go away"],
          answer: "Help me, please",
        },
      ],
    },
    {
      title: "How Do You Feel?",
      description: "Let's learn about feelings!",
      image: feelingsIcon,
      questions: [
        {
          question: "You receive your favourite toy. How do you feel?",
          visual: "🧸",
          options: ["Happy", "Sad", "Angry"],
          answer: "Happy",
        },
        {
          question: "You lose your favourite pencil. How do you feel?",
          visual: "✏️",
          options: ["Happy", "Sad", "Excited"],
          answer: "Sad",
        },
        {
          question: "Your friend takes your toy without asking. How do you feel?",
          visual: "🧩",
          options: ["Happy", "Angry", "Sleepy"],
          answer: "Angry",
        },
      ],
    },
    {
      title: "Follow the Instructions",
      description: "Let's follow simple instructions!",
      image: instructionsIcon,
      questions: [
        {
          question: "What should you do?",
          visual: "👏",
          instruction: "Clap your hands",
          options: ["Clap your hands", "Touch your head", "Wave your hand"],
          answer: "Clap your hands",
        },
        {
          question: "What should you do?",
          visual: "🙆",
          instruction: "Touch your head",
          options: ["Jump", "Touch your head", "Clap your hands"],
          answer: "Touch your head",
        },
        {
          question: "What should you do?",
          visual: "👋",
          instruction: "Wave your hand",
          options: ["Sit down", "Touch your head", "Wave your hand"],
          answer: "Wave your hand",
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

  const currentQuestion = selectedActivity?.questions[questionIndex];
  const submitReward = async () => {
    try {
      const result = await completeActivityReward({
        completionId: completionIdRef.current,
        activityName: `Communication - ${selectedActivity.title}`,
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
    <div className="communication-page">
      <header className="communication-header">
        <h2>PPDK Learning World</h2>
        <span>Communication</span>
      </header>

      <button
        className="communication-back"
        onClick={() => navigate("/dashboard")}
      >
        ← Back to Dashboard
      </button>

      {!selectedActivity ? (
        <>
          <section className="communication-welcome">
            <img src={communicationIcon} alt="Communication" />
            <div>
              <h1>Let's Learn to Communicate!</h1>
            </div>
          </section>

          <section className="communication-activities">
            <h2>Choose Your Activity</h2>

            <div className="communication-grid">
              {activities.map((activity) => (
                <button
                  className="communication-card"
                  key={activity.title}
                  onClick={() => startActivity(activity)}
                >
                  <img
                    src={activity.image}
                    alt={activity.title}
                    className="communication-card-image"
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
        <section className="communication-game">
          <div className="communication-result">
            <div className="communication-result-icon">🏆</div>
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

            <button
              className="communication-secondary"
              onClick={backToActivities}
            >
              Choose Another Activity
            </button>
          </div>
        </section>
      ) : (
        <section className="communication-game">
          <h2>{selectedActivity.title}</h2>

          <p className="communication-progress">
            Question {questionIndex + 1} of 3
          </p>

          <div className="communication-question-card">
            <div className="communication-visual">
              {currentQuestion.visual}
            </div>

            {currentQuestion.instruction && (
              <h3>{currentQuestion.instruction}</h3>
            )}

            <h2>{currentQuestion.question}</h2>

            <button
              className="communication-audio-button"
              onClick={speakQuestion}
            >
              🔊 Listen to Question
            </button>

            <div className="communication-options">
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
              <p className={feedback.startsWith("Correct") ? "correct" : "wrong"}>
                {feedback}
              </p>
            )}

            {feedback && !feedback.startsWith("Correct") && (
              <p>Correct answer: {currentQuestion.answer}</p>
            )}

            {!feedback ? (
              <button
                className="communication-action"
                onClick={checkAnswer}
                disabled={!selectedAnswer}
              >
                Check Answer
              </button>
            ) : (
              <button
                className="communication-action"
                onClick={nextQuestion}
              >
                {questionIndex === 2 ? "See My Score" : "Next Question"}
              </button>
            )}
          </div>

          <p className="communication-score">⭐ Score: {score}</p>

          <button
            className="communication-secondary"
            onClick={backToActivities}
          >
            Back to Activities
          </button>
        </section>
      )}
    </div>
  );
}

export default CommunicationPages;

