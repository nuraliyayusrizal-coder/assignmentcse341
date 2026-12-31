import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  createQuestion,
  deleteQuestion,
  getQuestions,
  updateQuestion,
} from "../../services/questionService";
import ConfirmModal from "../../components/common/ConfirmModal";
import "./ManageQuestions.css";

const CATEGORIES = [
  "Literacy",
  "Numeracy",
  "Cognitive",
  "Communication",
  "Basic Living",
  "Social Skills",
];

const CATEGORY_ACTIVITIES = {
  Literacy: ["Match the Letter", "Complete the Word", "Arrange the Letters"],
  Numeracy: ["Count the Objects", "Choose the Number", "Simple Addition"],
  Cognitive: ["Match the Colour", "What Is It Used For?", "Guess the Shape"],
  Communication: [
    "What Should I Say?",
    "How Do You Feel?",
    "Follow the Instructions",
  ],
  "Basic Living": ["Personal Hygiene", "Daily Routine", "Household Chores"],
  "Social Skills": [
    "Understanding Emotions",
    "Making Friends",
    "Social Situations",
  ],
};

const ACTIVITY_PLACEHOLDERS = {
  // Literacy
  "Match the Letter": {
    question: "e.g. What is the first letter of APPLE?",
    options: ["e.g. A", "e.g. B", "e.g. C"],
  },
  "Complete the Word": {
    question: "e.g. Complete the word: D_G",
    options: ["e.g. O", "e.g. A", "e.g. E"],
  },
  "Arrange the Letters": {
    question: "e.g. Arrange the letters to form the word!",
    options: ["", "", ""],
    targetWord: "e.g. AIRPLANE",
  },
  // Numeracy
  "Count the Objects": {
    question: "e.g. How many apples are there? 🍎🍎🍎",
    options: ["e.g. 2", "e.g. 3", "e.g. 4"],
  },
  "Choose the Number": {
    question: "e.g. Which number comes after 6?",
    options: ["e.g. 5", "e.g. 7", "e.g. 8"],
  },
  "Simple Addition": {
    question: "e.g. What is 3 + 2?",
    options: ["e.g. 4", "e.g. 5", "e.g. 6"],
  },
  // Cognitive
  "Match the Colour": {
    question: "e.g. What colour is a lemon?",
    options: ["e.g. Yellow", "e.g. Blue", "e.g. Red"],
  },
  "What Is It Used For?": {
    question: "e.g. What is a pencil used for?",
    options: ["e.g. Writing", "e.g. Eating", "e.g. Sleeping"],
  },
  "Guess the Shape": {
    question: "e.g. Which shape has four equal sides?",
    options: ["e.g. Circle", "e.g. Square", "e.g. Triangle"],
  },
  // Communication
  "What Should I Say?": {
    question: "e.g. What should you say when someone helps you?",
    options: ["e.g. Thank you", "e.g. Go away", "e.g. Goodbye"],
  },
  "How Do You Feel?": {
    question: "e.g. How do you feel when you win a star?",
    options: ["e.g. Happy", "e.g. Sad", "e.g. Angry"],
  },
  "Follow the Instructions": {
    question: 'e.g. What should you do when someone says "Wave hello"?',
    options: ["e.g. Wave hello", "e.g. Close your eyes", "e.g. Sit down"],
  },
  // Basic Living
  "Personal Hygiene": {
    question: "e.g. What should you use to wash your hands?",
    options: ["e.g. Soap and water", "e.g. Pencil", "e.g. Pillow"],
  },
  "Daily Routine": {
    question: "e.g. What should you do after waking up?",
    options: ["e.g. Brush your teeth", "e.g. Go to sleep", "e.g. Eat dinner"],
  },
  "Household Chores": {
    question: "e.g. Where should you put dirty clothes?",
    options: ["e.g. In the laundry basket", "e.g. On the floor", "e.g. On the table"],
  },
  // Social Skills
  "Understanding Emotions": {
    question: "e.g. How might your friend feel when they share a toy?",
    options: ["e.g. Happy", "e.g. Angry", "e.g. Scared"],
  },
  "Making Friends": {
    question: "e.g. What should you say when you meet a new friend?",
    options: ["e.g. Hello, nice to meet you!", "e.g. Go away", "e.g. Be quiet"],
  },
  "Social Situations": {
    question: "e.g. What should you do when someone is speaking?",
    options: ["e.g. Listen carefully", "e.g. Shout loudly", "e.g. Walk away"],
  },
};

const DEFAULT_PLACEHOLDERS = {
  question: "Enter your question...",
  options: ["e.g. Option A", "e.g. Option B", "e.g. Option C"],
  targetWord: "e.g. TABLE",
};

const COUNT_OBJECTS = [
  { emoji: "🍎", label: "apples" },
  { emoji: "⭐", label: "stars" },
  { emoji: "⚽", label: "balls" },
  { emoji: "🚗", label: "cars" },
  { emoji: "🍌", label: "bananas" },
  { emoji: "🌸", label: "flowers" },
  { emoji: "🐱", label: "cats" },
  { emoji: "🎈", label: "balloons" },
  { emoji: "🦆", label: "ducks" },
  { emoji: "🦋", label: "butterflies" },
  { emoji: "🍓", label: "strawberries" },
  { emoji: "🐟", label: "fish" },
];

function buildCountQuestionFields(emoji, label, count) {
  const safeCount = Math.min(Math.max(Number(count) || 1, 1), 10);
  const start = safeCount <= 1 ? 1 : safeCount >= 10 ? 8 : safeCount - 1;
  const options = [String(start), String(start + 1), String(start + 2)];
  const correctIdx = options.indexOf(String(safeCount));
  const keys = ["A", "B", "C"];
  return {
    question: `How many ${label} are there? ${emoji.repeat(safeCount)}`,
    optionA: options[0],
    optionB: options[1],
    optionC: options[2],
    correctKey: keys[correctIdx >= 0 ? correctIdx : 1],
  };
}

const EMPTY_FORM = {
  questionType: "mcq", // 'mcq' | 'arrange'
  category: "Literacy",
  activityName: "Match the Letter",
  question: "",
  optionA: "",
  optionB: "",
  optionC: "",
  correctKey: "A", // 'A' | 'B' | 'C'
  targetWord: "",
  imageUrl: "",
};

function isArrangeQuestion(q) {
  return !q.optionA && !q.optionB && !q.optionC;
}

function ManageQuestions() {
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [activityFilter, setActivityFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [countObject, setCountObject] = useState(COUNT_OBJECTS[0]);
  const [countValue, setCountValue] = useState(3);

  const refreshQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getQuestions();
      setQuestions(list);
    } catch (err) {
      setBanner({
        type: "error",
        text: err.message || "Could not load questions.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getQuestions()
      .then((list) => {
        if (active) setQuestions(list);
      })
      .catch((err) => {
        if (active) {
          setBanner({
            type: "error",
            text: err.message || "Could not load questions.",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreate = () => {
    const defaultCategory = categoryFilter !== "all" ? categoryFilter : "Literacy";
    const defaultActivity = (CATEGORY_ACTIVITIES[defaultCategory] || [])[0] || "";
    const isCount =
      defaultCategory === "Numeracy" && defaultActivity === "Count the Objects";
    setEditingId(null);
    setModalError("");
    setCountObject(COUNT_OBJECTS[0]);
    setCountValue(3);
    setForm({
      ...EMPTY_FORM,
      category: defaultCategory,
      activityName: defaultActivity,
      questionType: "mcq",
      ...(isCount
        ? buildCountQuestionFields(COUNT_OBJECTS[0].emoji, COUNT_OBJECTS[0].label, 3)
        : {}),
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    const arrange = isArrangeQuestion(item);
    let correctKey = "A";
    if (!arrange) {
      if (item.correctAnswer === item.optionB) correctKey = "B";
      else if (item.correctAnswer === item.optionC) correctKey = "C";
    }

    setEditingId(item.id);
    setModalError("");
    setForm({
      questionType: arrange ? "arrange" : "mcq",
      category: item.category,
      activityName: item.activityName,
      question: item.question,
      optionA: item.optionA || "",
      optionB: item.optionB || "",
      optionC: item.optionC || "",
      correctKey,
      targetWord: arrange ? item.correctAnswer || "" : "",
      imageUrl: item.imageUrl || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const isArrange =
      form.category === "Literacy" && form.questionType === "arrange";
    const correctAnswer = isArrange
      ? form.targetWord.trim().toUpperCase()
      : form.correctKey === "B"
        ? form.optionB
        : form.correctKey === "C"
          ? form.optionC
          : form.optionA;

    const payload = {
      questionType: isArrange ? "arrange" : "mcq",
      category: form.category,
      activityName: form.activityName,
      question: form.question,
      optionA: isArrange ? "" : form.optionA,
      optionB: isArrange ? "" : form.optionB,
      optionC: isArrange ? "" : form.optionC,
      correctAnswer,
      imageUrl: form.imageUrl,
    };

    setSaving(true);
    setModalError("");
    setBanner({ type: "", text: "" });
    try {
      if (editingId) {
        await updateQuestion(editingId, payload);
        setBanner({ type: "success", text: "Question updated!" });
      } else {
        await createQuestion(payload);
        setBanner({ type: "success", text: "New question added!" });
      }
      setModalOpen(false);
      await refreshQuestions();
    } catch (err) {
      setModalError(err.message || "Could not save question.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    setModalError("");
    setDeleteTarget(item);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setModalError("");
    setBanner({ type: "", text: "" });
    try {
      await deleteQuestion(deleteTarget.id);
      setDeleteTarget(null);
      setBanner({ type: "success", text: "Question deleted." });
      await refreshQuestions();
    } catch (err) {
      setModalError(err.message || "Could not delete question.");
    } finally {
      setSaving(false);
    }
  };

  const categoryCounts = questions.reduce((acc, q) => {
    acc[q.category] = (acc[q.category] || 0) + 1;
    return acc;
  }, {});

  const availableActivities = Array.from(
    new Set(
      questions
        .filter((q) => categoryFilter === "all" || q.category === categoryFilter)
        .map((q) => q.activityName)
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  const query = search.trim().toLowerCase();
  const filtered = questions.filter((q) => {
    const matchesCat =
      categoryFilter === "all" || q.category === categoryFilter;
    const matchesAct =
      activityFilter === "all" || q.activityName === activityFilter;
    const matchesSearch =
      !query ||
      q.question.toLowerCase().includes(query) ||
      q.activityName.toLowerCase().includes(query) ||
      q.category.toLowerCase().includes(query);
    return matchesCat && matchesAct && matchesSearch;
  });
  const hasFilters =
    Boolean(query) || categoryFilter !== "all" || activityFilter !== "all";
  const activePlaceholders =
    ACTIVITY_PLACEHOLDERS[form.activityName] || DEFAULT_PLACEHOLDERS;

  return (
    <div className="staff-page">
      <header className="staff-topbar">
        <div>
          <button
            type="button"
            className="auth-back-link q-back-link"
            onClick={() => navigate("/teacher")}
          >
            ← Back to Teacher Dashboard
          </button>
          <h1>Learning Questions</h1>
          <p>Create, edit, and organize quiz questions for students.</p>
        </div>
        <div className="staff-topbar-actions">
          <button type="button" className="ppdk-primary-btn" onClick={openCreate}>
            + Add Question
          </button>
        </div>
      </header>

      {banner.text && (
        <div
          className={`admin-banner ${banner.type}`}
          role={banner.type === "error" ? "alert" : "status"}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => setBanner({ type: "", text: "" })}
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      <section className="staff-panel q-controls-panel">
        <div className="q-category-pills" role="tablist" aria-label="Filter by category">
          <button
            type="button"
            className={`q-pill ${categoryFilter === "all" ? "active" : ""}`}
            onClick={() => {
              setCategoryFilter("all");
              setActivityFilter("all");
            }}
          >
            All <span>{questions.length}</span>
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`q-pill ${categoryFilter === cat ? "active" : ""}`}
              onClick={() => {
                setCategoryFilter(cat);
                setActivityFilter("all");
              }}
            >
              {cat} <span>{categoryCounts[cat] || 0}</span>
            </button>
          ))}
        </div>

        <div className="q-search-row">
          <input
            type="search"
            className="auth-input q-search-input"
            placeholder="Search questions or activities..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="auth-input q-activity-select"
            aria-label="Filter by activity"
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value)}
          >
            <option value="all">All Activities</option>
            {availableActivities.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              className="row-btn"
              onClick={() => {
                setCategoryFilter("all");
                setActivityFilter("all");
                setSearch("");
              }}
            >
              Clear
            </button>
          )}
        </div>
      </section>

      {loading ? (
        <section className="staff-panel">
          <p className="staff-empty">Loading questions...</p>
        </section>
      ) : filtered.length === 0 ? (
        <section className="staff-panel">
          <div className="q-empty-box">
            <p>
              {questions.length === 0
                ? 'No questions added yet. Click "+ Add Question" to create your first question!'
                : "No questions match your current filter."}
            </p>
          </div>
        </section>
      ) : (
        <div className="q-cards-grid">
          {filtered.map((q) => {
            const arrange = isArrangeQuestion(q);
            const options = [q.optionA, q.optionB, q.optionC];
            const letters = arrange ? String(q.correctAnswer || "").split("") : [];
            return (
              <article key={q.id} className="q-card">
                <div className="q-card-top">
                  <div className="q-card-meta">
                    <span className="q-cat-badge">{q.category}</span>
                    <span className="q-act-name">{q.activityName}</span>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="row-btn"
                      onClick={() => openEdit(q)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="row-btn danger"
                      onClick={() => handleDelete(q)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <h3 className="q-card-title">{q.question}</h3>

                {arrange ? (
                  <div className="q-card-options">
                    {letters.map((ch, idx) => (
                      <span
                        key={`${q.id}-ltr-${idx}`}
                        className="q-letter-tile"
                      >
                        {ch}
                      </span>
                    ))}
                    <span className="q-opt-chip correct">
                      ✓ {q.correctAnswer}
                    </span>
                  </div>
                ) : (
                  <div className="q-card-options">
                    {options.map((opt, idx) => {
                      const isCorrect = opt === q.correctAnswer;
                      return (
                        <span
                          key={`${q.id}-opt-${idx}`}
                          className={`q-opt-chip ${isCorrect ? "correct" : ""}`}
                        >
                          {isCorrect && <span aria-hidden="true">✓ </span>}
                          {opt}
                        </span>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>{editingId ? "Edit Question" : "Add New Question"}</h2>
            <form className="auth-form" onSubmit={handleSave}>
              <div className="form-two-col">
                <div>
                  <label className="auth-label" htmlFor="q-category">
                    Category
                  </label>
                  <select
                    id="q-category"
                    className="auth-input"
                    value={form.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      const nextActivities = CATEGORY_ACTIVITIES[nextCat] || [];
                      const firstAct = nextActivities[0] || "";
                      const isCount =
                        nextCat === "Numeracy" && firstAct === "Count the Objects";
                      setForm((p) => ({
                        ...p,
                        category: nextCat,
                        activityName: firstAct,
                        questionType: "mcq",
                        targetWord: "",
                        ...(!editingId
                          ? isCount
                            ? buildCountQuestionFields(
                                countObject.emoji,
                                countObject.label,
                                countValue
                              )
                            : {
                                question: "",
                                optionA: "",
                                optionB: "",
                                optionC: "",
                                correctKey: "A",
                              }
                          : {}),
                      }));
                    }}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="auth-label" htmlFor="q-activity">
                    Activity Name
                  </label>
                  <select
                    id="q-activity"
                    className="auth-input"
                    value={form.activityName}
                    onChange={(e) => {
                      const nextAct = e.target.value;
                      const nextIsArrange =
                        form.category === "Literacy" &&
                        nextAct === "Arrange the Letters";
                      const isCount =
                        form.category === "Numeracy" &&
                        nextAct === "Count the Objects";
                      const wasCount =
                        form.category === "Numeracy" &&
                        form.activityName === "Count the Objects";
                      const wasArrange =
                        form.category === "Literacy" &&
                        form.activityName === "Arrange the Letters";
                      setForm((p) => ({
                        ...p,
                        activityName: nextAct,
                        questionType: nextIsArrange ? "arrange" : "mcq",
                        ...(!editingId && isCount
                          ? buildCountQuestionFields(
                              countObject.emoji,
                              countObject.label,
                              countValue
                            )
                          : !editingId && nextIsArrange
                            ? {
                                question: "Arrange the letters to form the word!",
                                optionA: "",
                                optionB: "",
                                optionC: "",
                                targetWord: "",
                              }
                            : !editingId && (wasCount || wasArrange)
                              ? {
                                  question: "",
                                  optionA: "",
                                  optionB: "",
                                  optionC: "",
                                  correctKey: "A",
                                  targetWord: "",
                                }
                              : {}),
                      }));
                    }}
                    required
                  >
                    {(() => {
                      const presets = CATEGORY_ACTIVITIES[form.category] || [];
                      const options =
                        form.activityName && !presets.includes(form.activityName)
                          ? [form.activityName, ...presets]
                          : presets;
                      return options.map((act) => (
                        <option key={act} value={act}>
                          {act}
                        </option>
                      ));
                    })()}
                  </select>
                </div>
              </div>

              {form.category === "Numeracy" &&
                form.activityName === "Count the Objects" && (
                  <div className="count-helper-box">
                    <div className="count-helper-head">
                      <strong>Quick Picture Counter</strong>
                      <span>Auto-fills question &amp; answer to match!</span>
                    </div>
                    <div className="count-emoji-row">
                      {COUNT_OBJECTS.map((obj) => (
                        <button
                          key={obj.label}
                          type="button"
                          title={obj.label}
                          className={`count-emoji-btn ${countObject.label === obj.label ? "selected" : ""}`}
                          onClick={() => {
                            setCountObject(obj);
                            setForm((p) => ({
                              ...p,
                              ...buildCountQuestionFields(
                                obj.emoji,
                                obj.label,
                                countValue
                              ),
                            }));
                          }}
                        >
                          {obj.emoji}
                        </button>
                      ))}
                    </div>
                    <div className="count-stepper-row">
                      <span className="auth-label" style={{ margin: 0 }}>
                        How many {countObject.label}?
                      </span>
                      <div className="count-stepper">
                        <button
                          type="button"
                          className="row-btn"
                          onClick={() => {
                            const next = Math.max(1, countValue - 1);
                            setCountValue(next);
                            setForm((p) => ({
                              ...p,
                              ...buildCountQuestionFields(
                                countObject.emoji,
                                countObject.label,
                                next
                              ),
                            }));
                          }}
                        >
                          −
                        </button>
                        <strong>{countValue}</strong>
                        <button
                          type="button"
                          className="row-btn"
                          onClick={() => {
                            const next = Math.min(10, countValue + 1);
                            setCountValue(next);
                            setForm((p) => ({
                              ...p,
                              ...buildCountQuestionFields(
                                countObject.emoji,
                                countObject.label,
                                next
                              ),
                            }));
                          }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}

              <div>
                <label className="auth-label" htmlFor="q-text">
                  Question
                </label>
                <textarea
                  id="q-text"
                  className="auth-input profile-textarea"
                  rows={2}
                  placeholder={activePlaceholders.question}
                  value={form.question}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, question: e.target.value }))
                  }
                  required
                />
              </div>

              {form.category === "Literacy" && form.questionType === "arrange" ? (
                <div className="form-two-col">
                  <div>
                    <label className="auth-label" htmlFor="q-target-word">
                      Target Word
                    </label>
                    <input
                      id="q-target-word"
                      className="auth-input"
                      placeholder={activePlaceholders.targetWord || "e.g. AIRPLANE"}
                      value={form.targetWord}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          targetWord: e.target.value.toUpperCase(),
                        }))
                      }
                      required
                    />
                  </div>
                  <div>
                    <label className="auth-label" htmlFor="q-image">
                      Image URL (optional)
                    </label>
                    <input
                      id="q-image"
                      type="url"
                      className="auth-input"
                      placeholder="https://..."
                      value={form.imageUrl}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, imageUrl: e.target.value }))
                      }
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="q-options-grid">
                    <div>
                      <label className="auth-label" htmlFor="q-opt-a">
                        Option A
                      </label>
                      <input
                        id="q-opt-a"
                        className="auth-input"
                        placeholder={activePlaceholders.options[0]}
                        value={form.optionA}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, optionA: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className="auth-label" htmlFor="q-opt-b">
                        Option B
                      </label>
                      <input
                        id="q-opt-b"
                        className="auth-input"
                        placeholder={activePlaceholders.options[1]}
                        value={form.optionB}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, optionB: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className="auth-label" htmlFor="q-opt-c">
                        Option C
                      </label>
                      <input
                        id="q-opt-c"
                        className="auth-input"
                        placeholder={activePlaceholders.options[2]}
                        value={form.optionC}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, optionC: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="form-two-col">
                    <div>
                      <label className="auth-label" htmlFor="q-correct">
                        Correct Answer
                      </label>
                      <select
                        id="q-correct"
                        className="auth-input"
                        value={form.correctKey}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, correctKey: e.target.value }))
                        }
                      >
                        <option value="A">
                          Option A{form.optionA ? ` (${form.optionA})` : ""}
                        </option>
                        <option value="B">
                          Option B{form.optionB ? ` (${form.optionB})` : ""}
                        </option>
                        <option value="C">
                          Option C{form.optionC ? ` (${form.optionC})` : ""}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="auth-label" htmlFor="q-image">
                        Image URL (optional)
                      </label>
                      <input
                        id="q-image"
                        type="url"
                        className="auth-input"
                        placeholder="https://..."
                        value={form.imageUrl}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, imageUrl: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                </>
              )}

              {modalError && (
                <div className="auth-error-box" role="alert">
                  {modalError}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => {
                    setModalError("");
                    setModalOpen(false);
                  }}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="ppdk-primary-btn" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Add Question"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Question?"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.question}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        loading={saving}
        error={modalError}
        onCancel={() => {
          setModalError("");
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default ManageQuestions;
