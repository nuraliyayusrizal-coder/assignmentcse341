-- Module 3: Gamification & Reward

CREATE TABLE IF NOT EXISTS public.student_rewards (
    student_id UUID PRIMARY KEY REFERENCES public.students(id) ON DELETE CASCADE,
    total_stars INTEGER NOT NULL DEFAULT 0 CHECK (total_stars >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reward_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    completion_id TEXT NOT NULL UNIQUE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    activity_name VARCHAR(100) NOT NULL,
    score INTEGER NOT NULL CHECK (score >= 0),
    total_questions INTEGER NOT NULL CHECK (total_questions > 0),
    stars INTEGER NOT NULL CHECK (stars BETWEEN 0 AND 5),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reward_history_student
ON public.reward_history(student_id, created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.student_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_history ENABLE ROW LEVEL SECURITY;

-- Revoke direct access from client roles.
REVOKE ALL ON public.student_rewards FROM anon, authenticated, public;
REVOKE ALL ON public.reward_history FROM anon, authenticated, public;


-- Secure RPC: Award stars after verifying the student's active session.
CREATE OR REPLACE FUNCTION public.award_student_reward(
    p_session_token TEXT,
    p_completion_id TEXT,
    p_activity_name TEXT,
    p_score INTEGER,
    p_total_questions INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_student_id UUID;
    v_stars INTEGER;
    v_percentage NUMERIC;
    v_reward_id UUID;
    v_existing RECORD;
    v_total_stars INTEGER;
BEGIN
    -- Validate input
    IF p_session_token IS NULL OR p_session_token = ''
       OR p_completion_id IS NULL OR p_completion_id = ''
       OR p_activity_name IS NULL OR LENGTH(TRIM(p_activity_name)) = 0
       OR LENGTH(p_activity_name) > 100
       OR LENGTH(p_completion_id) > 100
       OR p_score IS NULL OR p_total_questions IS NULL
       OR p_total_questions <= 0
       OR p_score < 0 OR p_score > p_total_questions
    THEN
        RAISE EXCEPTION 'Invalid activity completion details.';
    END IF;

    -- Verify the student's active session.
    SELECT student_id
    INTO v_student_id
    FROM public.student_sessions
    WHERE token_hash = encode(extensions.digest(p_session_token, 'sha256'), 'hex')
      AND expires_at > NOW()
    LIMIT 1;

    IF v_student_id IS NULL THEN
        RAISE EXCEPTION 'Invalid or expired student session.';
    END IF;

    -- Calculate stars based on score percentage.
    v_percentage := (p_score::NUMERIC / p_total_questions) * 100;

    v_stars := CASE
        WHEN v_percentage = 100 THEN 5
        WHEN v_percentage >= 80 THEN 4
        WHEN v_percentage >= 60 THEN 3
        WHEN v_percentage >= 40 THEN 2
        WHEN v_percentage > 0 THEN 1
        ELSE 0
    END;

    -- Prevent duplicate completion rewards.
    INSERT INTO public.reward_history (
        completion_id,
        student_id,
        activity_name,
        score,
        total_questions,
        stars
    )
    VALUES (
        p_completion_id,
        v_student_id,
        TRIM(p_activity_name),
        p_score,
        p_total_questions,
        v_stars
    )
    ON CONFLICT (completion_id) DO NOTHING
    RETURNING id INTO v_reward_id;

    IF v_reward_id IS NULL THEN
        SELECT *
        INTO v_existing
        FROM public.reward_history
        WHERE completion_id = p_completion_id;

        IF v_existing.student_id <> v_student_id THEN
            RAISE EXCEPTION 'Completion ID has already been used.';
        END IF;

        SELECT COALESCE(total_stars, 0)
        INTO v_total_stars
        FROM public.student_rewards
        WHERE student_id = v_student_id;

        RETURN jsonb_build_object(
            'message', 'Reward already recorded.',
            'duplicate', TRUE,
            'reward', to_jsonb(v_existing),
            'totalStars', COALESCE(v_total_stars, 0)
        );
    END IF;

    -- Update cumulative stars only for a newly inserted reward.
    INSERT INTO public.student_rewards (student_id, total_stars)
    VALUES (v_student_id, v_stars)
    ON CONFLICT (student_id)
    DO UPDATE SET
        total_stars = public.student_rewards.total_stars + EXCLUDED.total_stars,
        updated_at = NOW()
    RETURNING total_stars INTO v_total_stars;

    RETURN jsonb_build_object(
        'message', 'Reward recorded successfully.',
        'duplicate', FALSE,
        'totalStars', v_total_stars,
        'reward', (
            SELECT to_jsonb(r)
            FROM public.reward_history r
            WHERE r.id = v_reward_id
        )
    );
END;
$$;

-- Only the backend service role may execute this function.
REVOKE ALL ON FUNCTION public.award_student_reward(TEXT, TEXT, TEXT, INTEGER, INTEGER)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.award_student_reward(TEXT, TEXT, TEXT, INTEGER, INTEGER)
TO service_role;
