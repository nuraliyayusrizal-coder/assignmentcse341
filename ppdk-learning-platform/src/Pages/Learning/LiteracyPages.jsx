
import { useState, useRef, useEffect} from "react";
import { useNavigate } from "react-router-dom";
import "./LiteracyPages.css";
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
  const [activities, setActivities] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionError, setQuestionError] = useState("");

  // Store the fetched questions for each activity type
  // The questions and answers are retrieved from the Supabase. 
  const activityDefinitions = [
  {
    activityName: "Match the Letter",
    title: "Match the Letters",
    description: "Let's learn the alphabet!",
    image: matchLettersIcon,
    type: "match",
  },
  {
    activityName: "Complete the Word",
    title: "Complete the Word",
    description: "Let's complete the missing letters!",
    image: completeWordIcon,
    type: "complete",
  },
  {
    activityName: "Arrange the Letters",
    title: "Arrange the Letters",
    description: "Let's build the words!",
    image: arrangeLettersIcon,
    type: "arrange",
  },
]; 

  const [selectedActivity, setSelectedActivity] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const completionIdRef = useRef(crypto.randomUUID());
  // START - PART AMNY (MODULE 4: PROGRESS TRACKING REFS)
  const startTimeRef = useRef(null);
  const wrongAnswersRef = useRef([]);
  // END - PART AMNY (MODULE 4: PROGRESS TRACKING REFS)
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [selectedLetters, setSelectedLetters] = useState([]);
  const [feedback, setFeedback] = useState("");
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [rewardResult, setRewardResult] = useState(null);
  const [rewardError, setRewardError] = useState("");


  // Get the correct local image for each Literacy question
  const getLiteracyImage = (question, answer) => {
  const text = `${question} ${answer}`.toUpperCase();

  if (text.includes("AIRPLANE")) return airplaneImage;
  if (text.includes("BALL")) return ballImage;
  if (text.includes("CAT")) return catImage;

  return literacyIcon;
};


  // Fetch Literacy questions from Supabase through the backend API
useEffect(() => {
  // Create a flag to prevent state updates if the component is unmounted
  let isMounted = true;

  // Retrieve all learning questions from the database
  const fetchLiteracyQuestions = async () => {
    try {
      setLoadingQuestions(true);
      setQuestionError("");

      // Get the questions from the student learning activity service
      const allQuestions = await getLearningQuestions();
      // Debug: Check whether all questions are received
      console.log("All questions received:", allQuestions.length);
      console.log("First question:", allQuestions[0]);

      // Filter questions that belong to the Literacy category
      const literacyQuestions = allQuestions.filter(
        (question) => question.category === "Literacy"
      );

      // Match database questions with their corresponding activity information
      const loadedActivities = activityDefinitions
        .map((activity) => {
          // Get questions for the current activity
          const activityQuestions = literacyQuestions
            .filter(
              (question) =>
                question.activity_name === activity.activityName
            )
            // Convert database fields into the format used by the game
            .map((question) => ({
              id: question.id,
              question: question.question,
              visualImage:
                question.image_url ||
                getLiteracyImage(question.question, question.correct_answer),
              options: [
                question.option_a,
                question.option_b,
                question.option_c,
              ].filter(Boolean),
              answer: question.correct_answer,
              letters: question.letter_tiles || [],
            }));

          // Return activity information together with its database questions
          return {
            ...activity,
            questions: activityQuestions,
          };
        })
        // Only display activities that contain questions
        .filter((activity) => activity.questions.length > 0);

        // Debug: Check the activities prepared for display
    console.log("Loaded Literacy activities:", loadedActivities);

      // Update the activities if the component is still mounted
      if (isMounted) {
        setActivities(loadedActivities);
      }
    } catch (error) {
  // Display the error in the browser console for debugging
  console.error("Failed to fetch Literacy questions:", error);

  if (isMounted) {
  setQuestionError(
    error.message || "Failed to load Literacy questions."
  );
}
}

// Always stop the loading state after fetching questions
finally {
  console.log("Loading finished. Is mounted:", isMounted);

  if (isMounted) {
    setLoadingQuestions(false);
  }
}
};

  // Start retrieving Literacy questions
  fetchLiteracyQuestions();

  // Clean up when the component is unmounted
  return () => {
    isMounted = false;
  };
  },
 []);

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
    // START - PART AMNY (MODULE 4: START TIME)
    startTimeRef.current = new Date().toISOString();
    wrongAnswersRef.current = [];
    // END - PART AMNY (MODULE 4: START TIME)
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
      // START - PART AMNY (MODULE 4: WRONG ANSWER LOG)
      wrongAnswersRef.current.push(currentQuestion.id);
      // END - PART AMNY (MODULE 4: WRONG ANSWER LOG)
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
        // START - PART AMNY (MODULE 4: WRONG ANSWER LOG)
        wrongAnswersRef.current.push(currentQuestion.id);
        // END - PART AMNY (MODULE 4: WRONG ANSWER LOG)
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
      // START - PART AMNY (MODULE 4: RECORD PROGRESS)
      recordProgress({
        completionId: completionIdRef.current,
        activityName: `Literacy - ${selectedActivity.title}`,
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

            {/* Display a loading message while retrieving questions from Supabase */}
            {loadingQuestions ? (
               <p>Loading Literacy activities...</p>
                ) : questionError ? (
              // Display an error message if the questions cannot be loaded
                <p>{questionError}</p>
                ) : activities.length === 0 ? (
              // Display a message when no Literacy activities are available
                <p>No Literacy activities available at the moment.</p>
                ) : (
              // Display all available Literacy activity cards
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
          </div>)}
          </section>
        </>
      ) : finished ? (
        <section className="literacy-game">
          <div className="literacy-result">
            <div className="literacy-result-icon">🏆</div>
            <h1>Activity Completed!</h1>
            <p>Well done! You have finished this activity.</p>

            <h2>Your Score: {score} / {selectedActivity.questions.length}</h2>
            {/* Display reward celebration after saving is complete */}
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
            Question {questionIndex + 1} of {selectedActivity.questions.length}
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
                {/* Show the result button when the last question is reached */}
                {questionIndex === selectedActivity.questions.length - 1  ? "See My Score" : "Next Question"}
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
