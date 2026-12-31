// Learning Questions Controller (connects directly to Module 2's public.learning_questions table)

const { isSupabaseConfigured, supabaseAdmin } = require("../config/supabase");
const { readDb, writeDb } = require("../data/demoDb");

const ALLOWED_CATEGORIES = [
  "Literacy",
  "Numeracy",
  "Cognitive",
  "Communication",
  "Basic Living",
  "Social Skills",
];

function scrambleWordLetters(word) {
  const letters = String(word || "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .split("");
  if (letters.length <= 1) return letters;

  const original = letters.join("");
  const arr = [...letters];
  // Shuffle up to 8 times so tiles don't accidentally match the answer order
  for (let attempt = 0; attempt < 8; attempt += 1) {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.join("") !== original) return arr;
  }
  return arr;
}

function mapQuestion(row) {
  return {
    id: row.id,
    category: row.category,
    activityName: row.activity_name,
    question: row.question,
    optionA: row.option_a || "",
    optionB: row.option_b || "",
    optionC: row.option_c || "",
    correctAnswer: row.correct_answer,
    letterTiles: Array.isArray(row.letter_tiles) ? row.letter_tiles : [],
    imageUrl: row.image_url || "",
    createdAt: row.created_at,
  };
}

function parseQuestionBody(body = {}) {
  const category = String(body.category || "").trim();
  const activityName = String(body.activityName || "").trim();
  const question = String(body.question || "").trim();
  const questionType =
    body.questionType === "arrange" ||
    activityName.toLowerCase() === "arrange the letters"
      ? "arrange"
      : "mcq";
  const optionA = String(body.optionA || "").trim();
  const optionB = String(body.optionB || "").trim();
  const optionC = String(body.optionC || "").trim();
  const correctAnswer = String(body.correctAnswer || "").trim();
  const imageUrl = String(body.imageUrl || "").trim() || null;

  if (!ALLOWED_CATEGORIES.includes(category)) {
    return { error: "Please choose a valid learning category." };
  }
  if (!activityName) {
    return { error: "Activity name is required." };
  }
  if (!question) {
    return { error: "Question text is required." };
  }

  if (questionType === "arrange") {
    const word = correctAnswer.toUpperCase();
    if (!word) {
      return { error: "Target word is required for Arrange the Letters." };
    }
    return {
      data: {
        category,
        activity_name: activityName,
        question,
        option_a: null,
        option_b: null,
        option_c: null,
        correct_answer: word,
        letter_tiles: scrambleWordLetters(word),
        image_url: imageUrl,
      },
    };
  }

  if (!optionA || !optionB || !optionC) {
    return { error: "All 3 answer options (A, B, and C) are required." };
  }
  if (![optionA, optionB, optionC].includes(correctAnswer)) {
    return { error: "Correct answer must match Option A, B, or C." };
  }

  return {
    data: {
      category,
      activity_name: activityName,
      question,
      option_a: optionA,
      option_b: optionB,
      option_c: optionC,
      correct_answer: correctAnswer,
      image_url: imageUrl,
    },
  };
}

// GET /api/questions (optional ?category=Literacy)
async function listQuestions(req, res, next) {
  try {
    const category = String(req.query?.category || "").trim();

    if (isSupabaseConfigured) {
      let query = supabaseAdmin
        .from("learning_questions")
        .select(
          "id, category, activity_name, question, option_a, option_b, option_c, correct_answer, letter_tiles, image_url, created_at"
        )
        .order("created_at", { ascending: false });

      if (category && category !== "all") {
        query = query.eq("category", category);
      }

      const { data, error } = await query;
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ questions: (data || []).map(mapQuestion) });
    }

    const db = readDb();
    let rows = Array.isArray(db.questions) ? db.questions : [];
    if (category && category !== "all") {
      rows = rows.filter((q) => q.category === category);
    }
    res.json({ questions: rows });
  } catch (err) {
    next(err);
  }
}

// POST /api/questions (Teacher & Admin only)
async function createQuestion(req, res, next) {
  try {
    const parsed = parseQuestionBody(req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from("learning_questions")
        .insert(parsed.data)
        .select(
          "id, category, activity_name, question, option_a, option_b, option_c, correct_answer, letter_tiles, image_url, created_at"
        )
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ question: mapQuestion(data) });
    }

    const db = readDb();
    if (!Array.isArray(db.questions)) db.questions = [];
    const nextId = db.questions.reduce((m, q) => Math.max(m, Number(q.id) || 0), 0) + 1;
    const row = {
      id: nextId,
      category: parsed.data.category,
      activityName: parsed.data.activity_name,
      question: parsed.data.question,
      optionA: parsed.data.option_a,
      optionB: parsed.data.option_b,
      optionC: parsed.data.option_c,
      correctAnswer: parsed.data.correct_answer,
      imageUrl: parsed.data.image_url || "",
      createdAt: new Date().toISOString(),
    };
    db.questions.unshift(row);
    writeDb(db);
    res.status(201).json({ question: row });
  } catch (err) {
    next(err);
  }
}

// PUT /api/questions/:id (Teacher & Admin only)
async function updateQuestion(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid question ID." });
    }

    const parsed = parseQuestionBody(req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseAdmin
        .from("learning_questions")
        .update(parsed.data)
        .eq("id", id)
        .select(
          "id, category, activity_name, question, option_a, option_b, option_c, correct_answer, letter_tiles, image_url, created_at"
        )
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ question: mapQuestion(data) });
    }

    const db = readDb();
    if (!Array.isArray(db.questions)) db.questions = [];
    const idx = db.questions.findIndex((q) => Number(q.id) === id);
    if (idx === -1) return res.status(404).json({ error: "Question not found." });

    db.questions[idx] = {
      ...db.questions[idx],
      category: parsed.data.category,
      activityName: parsed.data.activity_name,
      question: parsed.data.question,
      optionA: parsed.data.option_a,
      optionB: parsed.data.option_b,
      optionC: parsed.data.option_c,
      correctAnswer: parsed.data.correct_answer,
      imageUrl: parsed.data.image_url || "",
    };
    writeDb(db);
    res.json({ question: db.questions[idx] });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/questions/:id (Teacher & Admin only)
async function deleteQuestion(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid question ID." });
    }

    if (isSupabaseConfigured) {
      const { error } = await supabaseAdmin
        .from("learning_questions")
        .delete()
        .eq("id", id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ ok: true });
    }

    const db = readDb();
    db.questions = (db.questions || []).filter((q) => Number(q.id) !== id);
    writeDb(db);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  ALLOWED_CATEGORIES,
  listQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
};
