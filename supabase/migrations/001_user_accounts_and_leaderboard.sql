-- ============================================================================
-- PAWS Arcade 3D — User Accounts, Avatar Frames, Achievements & Global Leaderboard
-- Safe to re-run (idempotent). Run once in Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- 1. User Profiles Table
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE NOT NULL CHECK (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 2 AND 24),
  selected_animal text NOT NULL DEFAULT 'dog',
  equipped_avatar_frame text NULL,
  unlocked_avatar_frames text[] NOT NULL DEFAULT '{}',
  equipped_accessory jsonb NOT NULL DEFAULT '{}'::jsonb,
  unlocked_accessories text[] NOT NULL DEFAULT ARRAY['mu_jersey'],
  cookies integer NOT NULL DEFAULT 100 CHECK (cookies >= 0 AND cookies <= 1000000),
  games_played integer NOT NULL DEFAULT 0 CHECK (games_played >= 0 AND games_played <= 1000000),
  games_won integer NOT NULL DEFAULT 0 CHECK (games_won >= 0 AND games_won <= 1000000),
  block_blast_best_score integer NOT NULL DEFAULT 0 CHECK (block_blast_best_score >= 0 AND block_blast_best_score <= 10000000),
  block_blast_best_stage integer NOT NULL DEFAULT 1 CHECK (block_blast_best_stage >= 1 AND block_blast_best_stage <= 999),
  survival_best_score integer NOT NULL DEFAULT 0 CHECK (survival_best_score >= 0 AND survival_best_score <= 10000000),
  survival_best_time_sec integer NOT NULL DEFAULT 0 CHECK (survival_best_time_sec >= 0 AND survival_best_time_sec <= 86400),
  survival_wins integer NOT NULL DEFAULT 0 CHECK (survival_wins >= 0 AND survival_wins <= 1000000),
  coop_total_stars integer NOT NULL DEFAULT 0 CHECK (coop_total_stars >= 0 AND coop_total_stars <= 500),
  coop_records jsonb NOT NULL DEFAULT '{}'::jsonb,
  coop_level_records jsonb NOT NULL DEFAULT '{}'::jsonb,
  glass_best_stars integer NOT NULL DEFAULT 0 CHECK (glass_best_stars >= 0 AND glass_best_stars <= 3),
  glass_best_time_sec double precision NULL CHECK (glass_best_time_sec IS NULL OR (glass_best_time_sec > 0 AND glass_best_time_sec <= 86400)),
  achievements jsonb NOT NULL DEFAULT '{}'::jsonb,
  achievement_points integer NOT NULL DEFAULT 0 CHECK (achievement_points >= 0 AND achievement_points <= 100000),
  settled_match_ids text[] NOT NULL DEFAULT '{}',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION public.paws_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.paws_touch_updated_at();

-- 3. Leaderboard Indexes (6 Categories)
CREATE INDEX IF NOT EXISTS idx_user_profiles_lb_achievement
  ON public.user_profiles (achievement_points DESC, games_won DESC, updated_at ASC);

CREATE INDEX IF NOT EXISTS idx_user_profiles_lb_cookies
  ON public.user_profiles (cookies DESC, updated_at ASC);

CREATE INDEX IF NOT EXISTS idx_user_profiles_lb_block_blast
  ON public.user_profiles (block_blast_best_score DESC, block_blast_best_stage DESC, updated_at ASC);

CREATE INDEX IF NOT EXISTS idx_user_profiles_lb_survival
  ON public.user_profiles (survival_best_score DESC, survival_wins DESC, updated_at ASC);

CREATE INDEX IF NOT EXISTS idx_user_profiles_lb_coop
  ON public.user_profiles (coop_total_stars DESC, glass_best_time_sec ASC NULLS LAST, updated_at ASC);

CREATE INDEX IF NOT EXISTS idx_user_profiles_lb_wins
  ON public.user_profiles (games_won DESC, games_played DESC, updated_at ASC);

-- 4. Row Level Security (Owner-Only direct table access)
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
CREATE POLICY "Users can view own profile"
  ON public.user_profiles
  FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.user_profiles;
CREATE POLICY "Users can insert own profile"
  ON public.user_profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
CREATE POLICY "Users can update own profile"
  ON public.user_profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 5. Safe Public RPC: Check Username Availability
CREATE OR REPLACE FUNCTION public.is_username_available(p_username text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM public.user_profiles
    WHERE username = lower(trim(p_username))
  );
$$;

-- 6. Safe Public RPC: Global Leaderboard (Omits private settings & settled_match_ids)
CREATE OR REPLACE FUNCTION public.get_global_leaderboard(
  p_category text DEFAULT 'achievements',
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  rank bigint,
  id uuid,
  username text,
  display_name text,
  selected_animal text,
  equipped_avatar_frame text,
  unlocked_avatar_frames text[],
  equipped_accessory jsonb,
  cookies integer,
  games_played integer,
  games_won integer,
  block_blast_best_score integer,
  block_blast_best_stage integer,
  survival_best_score integer,
  survival_best_time_sec integer,
  survival_wins integer,
  coop_total_stars integer,
  glass_best_stars integer,
  glass_best_time_sec double precision,
  achievement_points integer,
  achievements jsonb,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY
          CASE p_category
            WHEN 'cookies' THEN u.cookies::bigint
            WHEN 'blockblast' THEN u.block_blast_best_score::bigint
            WHEN 'survival' THEN u.survival_best_score::bigint
            WHEN 'coop' THEN u.coop_total_stars::bigint
            WHEN 'wins' THEN u.games_won::bigint
            ELSE u.achievement_points::bigint
          END DESC,
          CASE p_category
            WHEN 'blockblast' THEN u.block_blast_best_stage::bigint
            WHEN 'survival' THEN u.survival_wins::bigint
            WHEN 'wins' THEN u.games_played::bigint
            ELSE u.games_won::bigint
          END DESC,
          u.updated_at ASC,
          u.id ASC
      ) AS rank,
      u.id,
      u.username,
      u.display_name,
      u.selected_animal,
      u.equipped_avatar_frame,
      u.unlocked_avatar_frames,
      u.equipped_accessory,
      u.cookies,
      u.games_played,
      u.games_won,
      u.block_blast_best_score,
      u.block_blast_best_stage,
      u.survival_best_score,
      u.survival_best_time_sec,
      u.survival_wins,
      u.coop_total_stars,
      u.glass_best_stars,
      u.glass_best_time_sec,
      u.achievement_points,
      u.achievements,
      u.updated_at
    FROM public.user_profiles u
  )
  SELECT *
  FROM ranked
  ORDER BY rank ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$$;

-- 7. Safe Public RPC: Single User Rank Lookup (for sticky "My Rank" bar)
CREATE OR REPLACE FUNCTION public.get_user_leaderboard_rank(
  p_user_id uuid,
  p_category text DEFAULT 'achievements'
)
RETURNS TABLE (
  rank bigint,
  total_users bigint,
  id uuid,
  username text,
  display_name text,
  selected_animal text,
  equipped_avatar_frame text,
  unlocked_avatar_frames text[],
  equipped_accessory jsonb,
  cookies integer,
  games_played integer,
  games_won integer,
  block_blast_best_score integer,
  block_blast_best_stage integer,
  survival_best_score integer,
  survival_best_time_sec integer,
  survival_wins integer,
  coop_total_stars integer,
  glass_best_stars integer,
  glass_best_time_sec double precision,
  achievement_points integer,
  achievements jsonb,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY
          CASE p_category
            WHEN 'cookies' THEN u.cookies::bigint
            WHEN 'blockblast' THEN u.block_blast_best_score::bigint
            WHEN 'survival' THEN u.survival_best_score::bigint
            WHEN 'coop' THEN u.coop_total_stars::bigint
            WHEN 'wins' THEN u.games_won::bigint
            ELSE u.achievement_points::bigint
          END DESC,
          CASE p_category
            WHEN 'blockblast' THEN u.block_blast_best_stage::bigint
            WHEN 'survival' THEN u.survival_wins::bigint
            WHEN 'wins' THEN u.games_played::bigint
            ELSE u.games_won::bigint
          END DESC,
          u.updated_at ASC,
          u.id ASC
      ) AS rank,
      COUNT(*) OVER () AS total_users,
      u.id,
      u.username,
      u.display_name,
      u.selected_animal,
      u.equipped_avatar_frame,
      u.unlocked_avatar_frames,
      u.equipped_accessory,
      u.cookies,
      u.games_played,
      u.games_won,
      u.block_blast_best_score,
      u.block_blast_best_stage,
      u.survival_best_score,
      u.survival_best_time_sec,
      u.survival_wins,
      u.coop_total_stars,
      u.glass_best_stars,
      u.glass_best_time_sec,
      u.achievement_points,
      u.achievements,
      u.updated_at
    FROM public.user_profiles u
  )
  SELECT *
  FROM ranked
  WHERE ranked.id = p_user_id;
$$;

GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_global_leaderboard(text, integer, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_leaderboard_rank(uuid, text) TO anon, authenticated;
