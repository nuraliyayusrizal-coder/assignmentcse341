
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./LiteracyPages.css";
import { completeActivityReward } from "../../services/rewardService";

// START - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)
import { useAuth } from "../../context/AuthContext";
import { playActivityAudio } from "../../utils/activityAudio";
import RewardCelebration from "../../components/rewards/RewardCelebration";
// END - PART ZULAIKHA (MODULE 3: REWARD IMPORTS)

import literacyIcon from "../../assets/cate1.png";
import matchLettersIcon from "../../assets/l4.png";
import completeWordIcon from "../../assets/L5.png";
import arrangeLettersIcon from "../../assets/L6.png";

import airplaneImage from "../../assets/L1.png";
import ballImage from "../../assets/L2.png";
import catImage from "../../assets/L3.png";

function LiteracyPages() {

  // START - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const { accessibilitySettings } = useAuth();
  const audioEnabled = accessibilitySettings.audioCues;
  // END - PART ZULAIKHA (MODULE 3: AUDIO ACCESSIBILITY SETTINGS)
  const navigate = useNavigate();

  const activities = [
    {
      title: "Match the Letters",
      description: "Let's learn the alphabet!",
      image: matchLettersIcon,
      type: "match",
      questions: [
        {
          question: "What is the first letter of AIRPLANE?",
          visualImage: airplaneImage,
          options: ["A", "B", "C"],
          answer: "A",
        },
        {
          question: "What is the first letter of BALL?",
          visualImage: ballImage,
          options: ["A", "B", "C"],
          answer: "B",
        },
        {
          question: "What is the first letter of CAT?",
          visualImage: catImage,
          options: ["A", "B", "C"],
          answer: "C",
        },
      ],
    },
    {
      title: "Complete the Word",
      description: "Let's complete the missing letters!",
      image: completeWordIcon,
      type: "complete",
      questions: [
        {
          question: "Complete the word: C_T",
          visualImage: catImage,
          options: ["A", "O", "U"],
          answer: "A",
        },
        {
          question: "Complete the word: B_LL",
          visualImage: ballImage,
          options: ["A", "E", "I"],
          answer: "A",
        },
        {
          question: "Complete the word: A_RPLANE",
          visualImage: airplaneImage,
          options: ["I", "O", "U"],
          answer: "I",
        },
      ],
    },
    {
      title: "Arrange the Letters",
      description: "Let's build the words!",
      image: arrangeLettersIcon,
      type: "arrange",
      questions: [
        {
          question: "Arrange the letters to form the word!",
          visualImage: catImage,
          answer: "CAT",
          letters: ["T", "A", "C"],
        },
        {
          question: "Arrange the letters to form the word!",
          visualImage: ballImage,
          answer: "BALL",
          letters: ["L", "B", "A", "L"],
        },
        {
          question: "Arrange the letters to form the word!",
          visualImage: airplaneImage,
          answer: "AIRPLANE",
          letters: ["P", "A", "N", "I", "R", "E", "L", "A"],
        },
      ],
    },
  ];

  const [selectedActivity, setSelectedActivity] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const completionIdRef = useRef(crypto.randomUUID());
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [selectedLetters, setSelectedLetters] = useState([]);
  const [feedback, setFeedback] = useState("");
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [rewardResult, setRewardResult] = useState(null);
  const [rewardError, setRewardError] = useState("");

  const currentQuestion = selectedActivity?.questions[questionIndex];

  const arrangedWord = selectedLetters
    .map((index) => currentQuestion?.letters?.[index])
    .join("");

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
    setSelectedLetters([]);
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

  const selectLetter = (index) => {
    if (feedback || selectedLetters.includes(index)) return;

    const newLetters = [...selectedLetters, index];
    setSelectedLetters(newLetters);

    const newWord = newLetters
      .map((letterIndex) => currentQuestion.letters[letterIndex])
      .join("");

    if (newWord.length === currentQuestion.answer.length) {
      if (newWord === currentQuestion.answer) {
        setFeedback("Correct! Great job! 🎉");
        // START - PART ZULAIKHA (MODULE 3: CORRECT ANSWER AUDIO)
        playActivityAudio("correct.wav", audioEnabled);
        // END - PART ZULAIKHA (MODULE 3: CORRECT ANSWER AUDIO)
        setScore((previous) => previous + 1);
      } else {
        setFeedback("Not quite! Try again! 💪");
        // START - PART ZULAIKHA (MODULE 3: WRONG ANSWER AUDIO)
        playActivityAudio("wrong.wav", audioEnabled);
        // END - PART ZULAIKHA (MODULE 3: WRONG ANSWER AUDIO)
      }
    }
  };

  const clearLetters = () => {
    setSelectedLetters([]);
    setFeedback("");
  };

  const submitReward = async () => {
    try {
      const result = await completeActivityReward({
        completionId: completionIdRef.current,
        activityName: `Literacy - ${selectedActivity.title}`,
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

  const nextQuestion = () => {
    window.speechSynthesis?.cancel();

    if (questionIndex < selectedActivity.questions.length - 1) {
      setQuestionIndex((previous) => previous + 1);
      setSelectedAnswer("");
      setSelectedLetters([]);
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
    setQuestionIndex(0);
    setSelectedAnswer("");
    setSelectedLetters([]);
    setFeedback("");
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="literacy-page">
      <header className="literacy-header">
        <h2>PPDK Learning World</h2>
        <span>Literacy</span>
      </header>

      <button
        className="literacy-back"
        onClick={() => navigate("/dashboard")}
      >
        ← Back to Dashboard
      </button>

      {!selectedActivity ? (
        <>
          <section className="literacy-welcome">
            <img src={literacyIcon} alt="Literacy" />
            <div>
              <h1>Let's Learn Letters!</h1>
            </div>
          </section>

          <section className="literacy-activities">
            <h2>Choose Your Activity</h2>

            <div className="literacy-grid">
              {activities.map((activity) => (
                <button
                  className="literacy-card"
                  key={activity.title}
                  onClick={() => startActivity(activity)}
                >
                  <img
                    src={activity.image}
                    alt={activity.title}
                    className="literacy-card-image"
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
        <section className="literacy-game">
          <div className="literacy-result">
            <div className="literacy-result-icon">🏆</div>
            <h1>Activity Completed!</h1>
            <p>Well done! You have finished this activity.</p>
            <h2>Your Score: {score} / 3</h2>
            {/* START - PART ZULAIKHA (MODULE 3: REWARD DISPLAY) */}
            {rewardResult ? (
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
              className="literacy-secondary"
              onClick={backToActivities}
            >
              Choose Another Activity
            </button>
          </div>
        </section>
      ) : (
        <section className="literacy-game">
          <h2>{selectedActivity.title}</h2>

          <p className="literacy-progress">
            Question {questionIndex + 1} of 3
          </p>

          <div className="literacy-question-card">
            <img
              src={currentQuestion.visualImage}
              alt="Question"
              className="literacy-question-image"
            />

            <h2>
              {currentQuestion.question}
            </h2>

            <button
              className="literacy-audio-button"
              onClick={speakQuestion}
            >
              🔊 Listen to Question
            </button>

            {selectedActivity.type === "arrange" ? (
              <>
                <div className="literacy-visual">
                  {arrangedWord || "______"}
                </div>

                <div className="literacy-options">
                  {currentQuestion.letters.map((letter, index) => (
                    <button
                      key={index}
                      onClick={() => selectLetter(index)}
                      disabled={
                        selectedLetters.includes(index) || !!feedback
                      }
                      className={
                        selectedLetters.includes(index) ? "selected" : ""
                      }
                    >
                      {letter}
                    </button>
                  ))}
                </div>

                {selectedLetters.length > 0 && !feedback && (
                  <button
                    className="literacy-secondary"
                    onClick={clearLetters}
                  >
                    Clear Letters
                  </button>
                )}
              </>
            ) : (
              <div className="literacy-options">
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
            )}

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

            {!feedback && selectedActivity.type !== "arrange" ? (
              <button
                className="literacy-action"
                onClick={checkAnswer}
                disabled={!selectedAnswer}
              >
                Check Answer
              </button>
            ) : feedback ? (
              <button
                className="literacy-action"
                onClick={nextQuestion}
              >
                {questionIndex === 2 ? "See My Score" : "Next Question"}
              </button>
            ) : null}
          </div>

          <p className="literacy-score">⭐ Score: {score}</p>

          <button
            className="literacy-secondary"
            onClick={backToActivities}
          >
            Back to Activities
          </button>
        </section>
      )}
    </div>
  );
}

export default LiteracyPages;
