
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./BasicLiving.css";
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

  // Store activities retrieved from Supabase
  const [activities, setActivities] = useState([]);

  // Track loading status and fetching errors
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionError, setQuestionError] = useState("");

  // Define Basic Living activities and their display information
  const activityDefinitions = [
    {
      activityName: "Personal Hygiene",
      title: "Personal Hygiene",
      description: "Learn how to keep your body clean and healthy!",
      image: personalHygieneImage,
    },
    {
      activityName: "Daily Routine",
      title: "Daily Routine",
      description: "Learn about the activities we do every day!",
      image: dailyRoutineImage,
    },
    {
      activityName: "Household Chores",
      title: "Household Chores",
      description: "Discover how to help keep our house clean!",
      image: householdChoresImage,
    },
  ];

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

  // Fetch Basic Living questions from Supabase
  useEffect(() => {
    let isMounted = true;

    const fetchBasicLivingQuestions = async () => {
      try {
        setLoadingQuestions(true);
        setQuestionError("");

        // Get all questions from the backend API
        const allQuestions = await getLearningQuestions();

        // Filter questions for Basic Living category only
        const basicLivingQuestions = allQuestions.filter(
          (question) => question.category === "Basic Living"
        );

        // Organise questions according to each activity
        const loadedActivities = activityDefinitions
          .map((activity) => {
            const activityQuestions = basicLivingQuestions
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
              }));

            return {
              ...activity,
              questions: activityQuestions,
            };
          })
          .filter((activity) => activity.questions.length > 0);

        console.log(
          "Loaded Basic Living activities:",
          loadedActivities
        );

        if (isMounted) {
          setActivities(loadedActivities);
        }
      } catch (error) {
        console.error(
          "Failed to fetch Basic Living questions:",
          error
        );

        if (isMounted) {
          setQuestionError(
            error.message || "Failed to load Basic Living questions."
          );
        }
      } finally {
        if (isMounted) {
          setLoadingQuestions(false);
        }
      }
    };

    fetchBasicLivingQuestions();

    return () => {
      isMounted = false;
    };
  }, []);

  // Get the current question from the selected activity
  const currentQuestion =
    selectedActivity?.questions?.[questionIndex] || null;

  // Start selected activity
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

  // Submit activity reward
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

  // Check selected answer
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

  // Move to next question
  const nextQuestion = () => {
    const totalQuestions = selectedActivity.questions.length;

    if (questionIndex < totalQuestions - 1) {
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
        activityName: `Basic Living - ${selectedActivity.title}`,
        score,
        totalQuestions: selectedActivity.questions.length,
        wrongQuestionIds: wrongAnswersRef.current,
        startTime: startTimeRef.current,
      });
      // END - PART AMNY (MODULE 4: RECORD PROGRESS)
    }
  };

  // Return to activity selection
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

            {loadingQuestions ? (
              <p>Loading Basic Living activities...</p>
            ) : questionError ? (
              <p>{questionError}</p>
            ) : activities.length === 0 ? (
              <p>No Basic Living activities available at the moment.</p>
            ) : (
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
            )}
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
              Your Score: {score} /{" "}
              {selectedActivity.questions.length}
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
      ) : currentQuestion ? (
        <section className="basicliving-game">
          <h2>{selectedActivity.title}</h2>

          <p className="basicliving-progress">
            Question {questionIndex + 1} of{" "}
            {selectedActivity.questions.length}
          </p>

          <div className="basicliving-question-card">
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
                {questionIndex ===
                selectedActivity.questions.length - 1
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
      ) : null}
    </div>
  );
}

export default BasicLiving;

