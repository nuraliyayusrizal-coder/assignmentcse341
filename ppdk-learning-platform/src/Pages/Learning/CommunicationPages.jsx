
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./CommunicationPages.css";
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

  // Store activities retrieved from Supabase
  const [activities, setActivities] = useState([]);

  // Track loading status and fetching errors
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionError, setQuestionError] = useState("");

  // Define Communication activities and their display information
  const activityDefinitions = [
    {
      activityName: "What Should I Say?",
      title: "What Should I Say?",
      description: "Let's learn the right words!",
      image: whatToSayIcon,
    },
    {
      activityName: "How Do You Feel?",
      title: "How Do You Feel?",
      description: "Let's learn about feelings!",
      image: feelingsIcon,
    },
    {
      activityName: "Follow the Instructions",
      title: "Follow the Instructions",
      description: "Let's follow simple instructions!",
      image: instructionsIcon,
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

  // Fetch Communication questions from Supabase
  useEffect(() => {
    let isMounted = true;

    const fetchCommunicationQuestions = async () => {
      try {
        setLoadingQuestions(true);
        setQuestionError("");

        // Get all questions from the backend API
        const allQuestions = await getLearningQuestions();

        // Filter questions for Communication category only
        const communicationQuestions = allQuestions.filter(
          (question) => question.category === "Communication"
        );

        // Organise questions according to each activity
        const loadedActivities = activityDefinitions
          .map((activity) => {
            const activityQuestions = communicationQuestions
              .filter(
                (question) =>
                  question.activity_name === activity.activityName
              )
              .map((question) => ({
                id: question.id,
                question: question.question,

                // Communication visuals are not stored in the current table
                visual: "",

                
                instruction:"",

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
          "Loaded Communication activities:",
          loadedActivities
        );

        if (isMounted) {
          setActivities(loadedActivities);
        }
      } catch (error) {
        console.error(
          "Failed to fetch Communication questions:",
          error
        );

        if (isMounted) {
          setQuestionError(
            error.message || "Failed to load Communication questions."
          );
        }
      } finally {
        if (isMounted) {
          setLoadingQuestions(false);
        }
      }
    };

    fetchCommunicationQuestions();

    return () => {
      isMounted = false;
    };
  }, []);

  // Get the current question from the selected activity
  const currentQuestion =
    selectedActivity?.questions?.[questionIndex] || null;

  // Submit activity reward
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
        activityName: `Communication - ${selectedActivity.title}`,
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

            {loadingQuestions ? (
              <p>Loading Communication activities...</p>
            ) : questionError ? (
              <p>{questionError}</p>
            ) : activities.length === 0 ? (
              <p>No Communication activities available at the moment.</p>
            ) : (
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
            )}
          </section>
        </>
      ) : finished ? (
        <section className="communication-game">
          <div className="communication-result">
            <div className="communication-result-icon">🏆</div>
            <h1>Activity Completed!</h1>
            <p>Well done! You have finished this activity.</p>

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
              className="communication-secondary"
              onClick={backToActivities}
            >
              Choose Another Activity
            </button>
          </div>
        </section>
      ) : currentQuestion ? (
        <section className="communication-game">
          <h2>{selectedActivity.title}</h2>

          <p className="communication-progress">
            Question {questionIndex + 1} of{" "}
            {selectedActivity.questions.length}
          </p>

          <div className="communication-question-card">
            {currentQuestion.visual && (
              <div className="communication-visual">
                {currentQuestion.visual}
              </div>
            )}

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
              <p
                className={
                  feedback.startsWith("Correct") ? "correct" : "wrong"
                }
              >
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
                {questionIndex ===
                selectedActivity.questions.length - 1
                  ? "See My Score"
                  : "Next Question"}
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
      ) : null}
    </div>
  );
}

export default CommunicationPages;

