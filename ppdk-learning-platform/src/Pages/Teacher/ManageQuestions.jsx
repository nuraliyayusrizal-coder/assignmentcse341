import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  createQuestion,
  deleteQuestion,
  getQuestions,
  updateQuestion,
} from "../../services/questionService";
import "./ManageQuestions.css";

const CATEGORIES = [
  "Literacy",
  "Numeracy",
  "Cognitive",
  "Communication",
  "Basic Living",
  "Social Skills",
];

const EMPTY_FORM = {
  questionType: "mcq", // 'mcq' | 'arrange'
  category: "Literacy",
  activityName: "",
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
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: categoryFilter !== "all" ? categoryFilter : "Literacy",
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
    const isArrange = form.questionType === "arrange";
    const correctAnswer = isArrange
      ? form.targetWord.trim().toUpperCase()
      : form.correctKey === "B"
        ? form.optionB
        : form.correctKey === "C"
          ? form.optionC
          : form.optionA;

    const payload = {
      questionType: form.questionType,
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
      setBanner({
        type: "error",
        text: err.message || "Could not save question.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete question "${item.question}"?`)) return;
    setBanner({ type: "", text: "" });
    try {
      await deleteQuestion(item.id);
      setBanner({ type: "success", text: "Question deleted." });
      await refreshQuestions();
    } catch (err) {
      setBanner({
        type: "error",
        text: err.message || "Could not delete question.",
      });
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
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value }))
                    }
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
                  <input
                    id="q-activity"
                    className="auth-input"
                    placeholder="e.g. Match the Letters"
                    value={form.activityName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, activityName: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              <div>
                <label className="auth-label" htmlFor="q-type">
                  Question Type
                </label>
                <select
                  id="q-type"
                  className="auth-input"
                  value={form.questionType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setForm((p) => ({
                      ...p,
                      questionType: nextType,
                      activityName:
                        nextType === "arrange" && !p.activityName
                          ? "Arrange the Letters"
                          : p.activityName,
                      question:
                        nextType === "arrange" && !p.question
                          ? "Arrange the letters to form the word!"
                          : p.question,
                    }));
                  }}
                >
                  <option value="mcq">Multiple Choice (3 Options: A, B, C)</option>
                  <option value="arrange">Arrange the Letters (Word Tiles)</option>
                </select>
              </div>

              <div>
                <label className="auth-label" htmlFor="q-text">
                  Question
                </label>
                <textarea
                  id="q-text"
                  className="auth-input profile-textarea"
                  rows={2}
                  placeholder="e.g. What is the first letter of APPLE?"
                  value={form.question}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, question: e.target.value }))
                  }
                  required
                />
              </div>

              {form.questionType === "arrange" ? (
                <div className="form-two-col">
                  <div>
                    <label className="auth-label" htmlFor="q-target-word">
                      Target Word
                    </label>
                    <input
                      id="q-target-word"
                      className="auth-input"
                      placeholder="e.g. AIRPLANE"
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
                        placeholder="e.g. A"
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
                        placeholder="e.g. B"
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
                        placeholder="e.g. C"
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

              <div className="modal-actions">
                <button
                  type="button"
                  className="ppdk-secondary-btn"
                  onClick={() => setModalOpen(false)}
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
    </div>
  );
}

export default ManageQuestions;
