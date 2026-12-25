import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./CognitivePages.css";

import cognitiveIcon from "../../assets/cate3.png";
import matchColourImage from "../../assets/C1.png";
import usedForImage from "../../assets/C2.png";
import guessShapeImage from "../../assets/C3.png";

function CognitivePages() {
  const navigate = useNavigate();

  const activities = [
    {
      title: "Match the Colour!",
      description: "Choose the correct colour.",
      image: matchColourImage,
      questions: [
        {
          question: "What colour is the apple?",
          visual: "🍎",
          options: ["Red", "Blue", "Yellow"],
          answer: "Red",
        },
        {
          question: "What colour is the banana?",
          visual: "🍌",
          options: ["Green", "Yellow", "Pink"],
          answer: "Yellow",
        },
        {
          question: "What colour is the leaf?",
          visual: "🍃",
          options: ["Purple", "Green", "Orange"],
          answer: "Green",
        },
      ],
    },
    {
      title: "What Is It Used For?",
      description: "Choose the correct use of an object.",
      image: usedForImage,
      questions: [
        {
          question: "What do we use a toothbrush for?",
          visual: "🪥",
          options: ["Brush teeth", "Eat food", "Draw pictures"],
          answer: "Brush teeth",
        },
        {
          question: "What do we use an umbrella for?",
          visual: "☂️",
          options: ["Cut paper", "Stay dry", "Comb hair"],
          answer: "Stay dry",
        },
        {
          question: "What do we use a spoon for?",
          visual: "🥄",
          options: ["Eat food", "Write a letter", "Wash clothes"],
          answer: "Eat food",
        },
      ],
    },
    {
      title: "Guess the Shape!",
      description: "Look at the shape and choose its name.",
      image: guessShapeImage,
      questions: [
        {
          question: "What shape is this?",
          visual: "●",
          shape: "circle",
          options: ["Square", "Circle", "Triangle"],
          answer: "Circle",
        },
        {
          question: "What shape is this?",
          visual: "■",
          shape: "square",
          options: ["Rectangle", "Star", "Square"],
          answer: "Square",
        },
        {
          question: "What shape is this?",
          visual: "▲",
          shape: "triangle",
          options: ["Triangle", "Circle", "Heart"],
          answer: "Triangle",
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

  const currentQuestion =
    selectedActivity !== null
      ? activities[selectedActivity].questions[questionIndex]
      : null;

  const startActivity = (index) => {
    setSelectedActivity(index);
    setQuestionIndex(0);
    setSelectedAnswer("");
    setFeedback("");
    setScore(0);
    setFinished(false);
  };

  const checkAnswer = () => {
    if (!selectedAnswer) return;

    if (selectedAnswer === currentQuestion.answer) {
      setFeedback("correct");
      setScore((previousScore) => previousScore + 1);
    } else {
      setFeedback("wrong");
    }
  };

  const nextQuestion = () => {
    const totalQuestions = activities[selectedActivity].questions.length;

    if (questionIndex < totalQuestions - 1) {
      setQuestionIndex((previousIndex) => previousIndex + 1);
      setSelectedAnswer("");
      setFeedback("");
    } else {
      setFinished(true);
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
    <div className="cognitive-page">
      <header className="cognitive-header">
        <button
          className="cognitive-back"
          onClick={() => navigate("/dashboard")}
        >
          ← Back to Dashboard
        </button>
        <h1>Cognitive Learning</h1>
      </header>

      {!selectedActivity !== false ? null : null}

      {selectedActivity === null ? (
        <>
          <section className="cognitive-welcome">
            <div>
              <h2>Let's Think and Explore!</h2>
              <p>
                Have fun while learning colours, objects and shapes!
              </p>
            </div>
            <img src={cognitiveIcon} alt="Cognitive" />
          </section>

          <section className="cognitive-activities">
            <h2>Choose Your Activity!</h2>
            <p>Which game would you like to play today?</p>

            <div className="cognitive-grid">
              {activities.map((activity, index) => (
                <button
                  className="cognitive-card"
                  key={activity.title}
                  onClick={() => startActivity(index)}
                >
                  <img src={activity.image} alt={activity.title} />
                  <h3>{activity.title}</h3>
                  <p>{activity.description}</p>
                  <span>Let's Play! ✨</span>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : finished ? (
        <section className="cognitive-result">
          <div className="cognitive-result-icon">🏆</div>
          <h2>Great Job!</h2>
          <p>You have completed the activity!</p>
          <h3>
            Your Score: {score} /{" "}
            {activities[selectedActivity].questions.length}
          </h3>

          <button className="cognitive-action" onClick={backToActivities}>
            Choose Another Activity
          </button>
        </section>
      ) : (
        <section className="cognitive-game">
          <div className="cognitive-game-top">
            <button
              className="cognitive-back"
              onClick={backToActivities}
            >
              ← Activities
            </button>
            <span>
              Score: {score}
            </span>
          </div>

          <h2>{activities[selectedActivity].title}</h2>

          <div className="cognitive-progress">
            Question {questionIndex + 1} of{" "}
            {activities[selectedActivity].questions.length}
          </div>

          <div className="cognitive-question-card">
            <h3>{currentQuestion.question}</h3>

            <div
              className={`cognitive-visual ${
                currentQuestion.shape
                  ? `shape-${currentQuestion.shape}`
                  : ""
              }`}
            >
              {currentQuestion.visual}
            </div>

            <div className="cognitive-options">
              {currentQuestion.options.map((option) => (
                <button
                  key={option}
                  className={
                    selectedAnswer === option ? "selected" : ""
                  }
                  onClick={() => {
                    if (!feedback) setSelectedAnswer(option);
                  }}
                  disabled={Boolean(feedback)}
                >
                  {option}
                </button>
              ))}
            </div>

            {feedback === "correct" && (
              <p className="cognitive-feedback correct">
                Wonderful! That's correct! 🎉
              </p>
            )}

            {feedback === "wrong" && (
              <p className="cognitive-feedback wrong">
                Good try! The correct answer is {currentQuestion.answer}.
              </p>
            )}

            {!feedback ? (
              <button
                className="cognitive-action"
                onClick={checkAnswer}
                disabled={!selectedAnswer}
              >
                Check Answer
              </button>
            ) : (
              <button
                className="cognitive-action"
                onClick={nextQuestion}
              >
                {questionIndex ===
                activities[selectedActivity].questions.length - 1
                  ? "See My Result"
                  : "Next Question"}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default CognitivePages;