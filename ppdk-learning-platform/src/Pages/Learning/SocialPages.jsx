
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./SocialPages.css";
import { completeActivityReward } from "../../services/rewardService";
// START - PART AMNY (MODULE 4: PROGRESS IMPORT)
import { recordProgress } from "../../services/progressService";
// END - PART AMNY (MODULE 4: PROGRESS IMPORT)
import { getLearningQuestions } from "../../services/learningActivityService";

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

  const activityDefinitions = [
    {
      activityName: "Understanding Emotions",
      title: "Understanding Emotions",
      description: "Learn to recognise different feelings and emotions!",
      image: emotionsImage,
    },
    {
      activityName: "Making Friends",
      title: "Making Friends",
      description: "Learn how to make friends and play together!",
      image: friendsImage,
    },
    {
      activityName: "Social Situations",
      title: "Social Situations",
      description: "Choose the right action in everyday situations!",
      image: situationsImage,
    },
  ];

  const [activities, setActivities] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionError, setQuestionError] = useState("");

  const [selectedActivity, setSelectedActivity] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const completionIdRef = useRef(crypto.randomUUID());
  // START - PART AMNY (MODULE 4: PROGRESS TRACKING REFS)
  const startTimeRef = useRef(null);
  const wrongAnswersRef = useRef([]);
  // END - PART AMNY (MODULE 4: PROGRESS TRACKING REFS)
  const [rewardResult, setRewardResult] = useState(null);
  const [rewardError, setRewardError] = useState("");

  // Fetch questions from Supabase
  useEffect(() => {
    let isMounted = true;

    const fetchQuestions = async () => {
      try {
        setLoadingQuestions(true);
        setQuestionError("");

        const allQuestions = await getLearningQuestions();

        const socialQuestions = allQuestions.filter(
          (question) => question.category === "Social Skills"
        );

        const updatedActivities = activityDefinitions.map((activity) => ({
          ...activity,
          questions: socialQuestions
            .filter(
              (question) =>
                question.activity_name === activity.activityName
            )
            .map((question) => ({
              id: question.id,
              question: question.question,
              options: [
                question.option_a,
                question.option_b,
                question.option_c,
              ].filter(Boolean),
              answer: question.correct_answer,
            })),
        }));

        if (isMounted) {
          setActivities(updatedActivities);
        }
      } catch (error) {
        console.error("Failed to fetch Social Skills questions:", error);

        if (isMounted) {
          setQuestionError(
            "Unable to load questions. Please try again later."
          );
        }
      } finally {
        if (isMounted) {
          setLoadingQuestions(false);
        }
      }
    };

    fetchQuestions();

    return () => {
      isMounted = false;
    };
  }, []);

  const startActivity = (activity) => {
    setSelectedActivity(activity);
    completionIdRef.current = crypto.randomUUID();
    // START - PART AMNY (MODULE 4: START TIME)
    startTimeRef.current = new Date().toISOString();
    wrongAnswersRef.current = [];
    // END - PART AMNY (MODULE 4: START TIME)
    setQuestionIndex(0);
    setSelectedAnswer("");
    setFeedback("");
    setScore(0);
    setFinished(false);
    setRewardResult(null);
    setRewardError("");
  };

  const currentQuestion =
    selectedActivity?.questions?.[questionIndex] || null;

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
    if (!selectedAnswer || feedback || !currentQuestion) return;

    if (selectedAnswer === currentQuestion.answer) {
      setFeedback("Correct! Great job! 🎉");
      // START - PART ZULAIKHA (MODULE 3: CORRECT ANSWER AUDIO)
      playActivityAudio("correct.wav", audioEnabled);
      // END - PART ZULAIKHA (MODULE 3: CORRECT ANSWER AUDIO)
      setScore((previous) => previous + 1);
    } else {
      setFeedback("Not quite! Try the next one! 💪");
      // START - PART AMNY (MODULE 4: WRONG ANSWER LOG)
      wrongAnswersRef.current.push(currentQuestion.id);
      // END - PART AMNY (MODULE 4: WRONG ANSWER LOG)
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
      // START - PART AMNY (MODULE 4: RECORD PROGRESS)
      recordProgress({
        completionId: completionIdRef.current,
        activityName: `Social Skills - ${selectedActivity.title}`,
        score,
        totalQuestions: selectedActivity.questions.length,
        wrongQuestionIds: wrongAnswersRef.current,
        startTime: startTimeRef.current,
      });
      // END - PART AMNY (MODULE 4: RECORD PROGRESS)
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

            {loadingQuestions ? (
              <p>Loading activities...</p>
            ) : questionError ? (
              <p>{questionError}</p>
            ) : activities.every(
                (activity) => activity.questions.length === 0
              ) ? (
              <p>No Social Skills questions available yet.</p>
            ) : (
              <div className="social-grid">
                {activities.map((activity) => (
                  <button
                    className="social-card"
                    key={activity.title}
                    onClick={() => startActivity(activity)}
                    disabled={activity.questions.length === 0}
                  >
                    <img
                      src={activity.image}
                      alt={activity.title}
                      className="social-card-image"
                    />

                    <h3>{activity.title}</h3>

                    <p>{activity.description}</p>

                    <span>
                      {activity.questions.length > 0
                        ? "Start Activity →"
                        : "No questions available"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      ) : finished ? (
        <section className="social-game">
          <div className="social-result">
            <div className="social-result-icon">🏆</div>

            <h1>Activity Completed!</h1>

            <p>Well done! You have finished this activity.</p>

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
      ) : currentQuestion ? (
        <section className="social-game">
          <h2>{selectedActivity.title}</h2>

          <p className="social-progress">
            Question {questionIndex + 1} of{" "}
            {selectedActivity.questions.length}
          </p>

          <div className="social-question-card">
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
                {questionIndex ===
                selectedActivity.questions.length - 1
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
      ) : (
        <section className="social-game">
          <p>No questions available for this activity.</p>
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

