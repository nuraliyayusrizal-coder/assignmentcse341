-- Module 4: Progress Tracker & Analytics
--
-- Run this once in the Supabase SQL Editor, after schema.sql.
-- Column names follow the snake_case style of the other tables. They map to the
-- Assignment 1 class diagram (Figure 1) like this:
--
--   ActivitySession: session_id = sessionID,  start_time = startTime,
--                    end_time = endTime,      attempt_count = attemptCount,
--                    score = score,           is_synced = isSynced
--   ProgressReport:  report_id = reportID,    generated_date = generatedDate,
--                    completion_rate = completionRate

CREATE TABLE IF NOT EXISTS public.activity_sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Same value as Module 3's reward completion ID, so the two records can be matched.
    completion_id TEXT NOT NULL UNIQUE CHECK (LENGTH(completion_id) BETWEEN 1 AND 100),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    activity_name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count > 0),
    score INTEGER NOT NULL CHECK (score >= 0),
    total_questions INTEGER NOT NULL CHECK (total_questions > 0),
    -- Error pattern: IDs of the questions answered wrongly.
    wrong_question_ids TEXT[] NOT NULL DEFAULT '{}',
    -- FALSE only while a session is buffered on the device; rows stored here are synced.
    is_synced BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (score <= total_questions),
    CHECK (end_time >= start_time)
);

CREATE INDEX IF NOT EXISTS idx_activity_sessions_student
ON public.activity_sessions(student_id, end_time DESC);

-- One summary per student per day, refreshed whenever progress is recorded.
CREATE TABLE IF NOT EXISTS public.progress_reports (
    report_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    generated_date DATE NOT NULL,
    completion_rate NUMERIC(5, 2) NOT NULL CHECK (completion_rate BETWEEN 0 AND 100),
    average_score NUMERIC(5, 2) NOT NULL CHECK (average_score BETWEEN 0 AND 100),
    total_sessions INTEGER NOT NULL CHECK (total_sessions >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_id, generated_date)
);

-- Enable Row Level Security
ALTER TABLE public.activity_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_reports ENABLE ROW LEVEL SECURITY;

-- Revoke direct access from client roles.
REVOKE ALL ON public.activity_sessions FROM anon, authenticated, public;
REVOKE ALL ON public.progress_reports FROM anon, authenticated, public;

-- Only the backend service role may use these tables.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.activity_sessions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.progress_reports TO service_role;
