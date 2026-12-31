
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./NumeracyPages.css";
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
  // Store activities retrieved from Supabase
  const [activities, setActivities] = useState([]);
  // Track the loading status and any fetching errors
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionError, setQuestionError] = useState("");

  const activityDefinitions = [
     {
    activityName: "Count the Objects",
    title: "Count the Objects",
    description: "Count how many objects you can see!",
    image: countImage,
  },
  {
    activityName: "Choose the Number",
    title: "Choose the Number",
    description: "Choose the correct number!",
    image: numberImage,
  },
  {
    activityName: "Simple Addition",
    title: "Simple Addition",
    description: "Let's learn how to add numbers!",
    image: additionImage,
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

  // Fetch Numeracy questions from Supabase through the backend API
useEffect(() => {
  // Prevent state updates after the component is unmounted
  let isMounted = true;

  const fetchNumeracyQuestions = async () => {
    try {
      // Start loading and clear previous errors
      setLoadingQuestions(true);
      setQuestionError("");

      // Retrieve all learning questions from Supabase
      const allQuestions = await getLearningQuestions();

      // Filter questions belonging to the Numeracy category
      const numeracyQuestions = allQuestions.filter(
        (question) => question.category === "Numeracy"
      );

      // Match database questions with their activity information
      const loadedActivities = activityDefinitions
        .map((activity) => {
          const activityQuestions = numeracyQuestions
            .filter(
              (question) =>
                question.activity_name === activity.activityName
            )
            .map((question) => {
         // Separate the question text from its emoji visual
         const match = question.question.match(/^(.*?\?)\s*(.*)$/);

         return {
         id: question.id,
          question: match ? match[1].trim() : question.question,
          visual: match ? match[2].trim() : "",
         options: [
          question.option_a,
        question.option_b,
        question.option_c,
        ].filter(Boolean),
      answer: question.correct_answer,
      };
    });
          return {
            ...activity,
            questions: activityQuestions,
          };
        })
        // Only display activities containing questions
        .filter((activity) => activity.questions.length > 0);

      // Debug: Check the activities prepared for display
      console.log("Loaded Numeracy activities:", loadedActivities);

      // Update the activity list
      if (isMounted) {
        setActivities(loadedActivities);
      }
    } catch (error) {
      // Display errors for debugging
      console.error("Failed to fetch Numeracy questions:", error);

      if (isMounted) {
        setQuestionError(
          error.message || "Failed to load Numeracy questions."
        );
      }
    } finally {
      // Stop loading after the fetching process finishes
      console.log("Numeracy loading finished. Is mounted:", isMounted);

      if (isMounted) {
        setLoadingQuestions(false);
      }
    }
  };

  // Start fetching Numeracy questions
  fetchNumeracyQuestions();

  // Clean up the effect when the component is unmounted
  return () => {
    isMounted = false;
  };
}, []);

  const startActivity = (activity) => {
    window.speechSynthesis?.cancel();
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
      // START - PART AMNY (MODULE 4: WRONG ANSWER LOG)
      wrongAnswersRef.current.push(currentQuestion.id);
      // END - PART AMNY (MODULE 4: WRONG ANSWER LOG)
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
      // START - PART AMNY (MODULE 4: RECORD PROGRESS)
      recordProgress({
        completionId: completionIdRef.current,
        activityName: `Numeracy - ${selectedActivity.title}`,
        score,
        totalQuestions: selectedActivity.questions.length,
        wrongQuestionIds: wrongAnswersRef.current,
        startTime: startTimeRef.current,
      });
      // END - PART AMNY (MODULE 4: RECORD PROGRESS)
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

      {/* Display loading, error or activity cards */}
      {loadingQuestions ? (
        <p>Loading Numeracy activities...</p>
      ) : questionError ? (
        <p>{questionError}</p>
      ) : activities.length === 0 ? (
        <p>No Numeracy activities available at the moment.</p>
      ) : (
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
      )}
    </section>
  </>
) : finished ? (

        //
        <section className="numeracy-game">
          <div className="numeracy-result">
            <div className="numeracy-result-icon">🏆</div>
            <h1>Activity Completed!</h1>
            <p>Well done! You have finished this activity.</p>
            <h2>Your Score: {score} / {selectedActivity.questions.length}</h2>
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
           Question {questionIndex + 1} of {selectedActivity.questions.length}
          </p>

          <div className="numeracy-question-card">
            <h2>{currentQuestion.question}</h2>

            {/* Display the emoji below the question */}
           {currentQuestion.visual && (
           <div className="numeracy-visual">
           {currentQuestion.visual}
           </div>
           )}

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
                {questionIndex === selectedActivity.questions.length - 1 ? "See My Score" : "Next Question"}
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

