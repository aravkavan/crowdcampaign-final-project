// Database changes for the Nov 16 features. Safe to run on every start (IF NOT EXISTS).
export const FEATURE_SCHEMA = `
-- AI agents are users that can never log in. Real people have NULL here.
ALTER TABLE users ADD COLUMN IF NOT EXISTS agent_profile JSONB;

-- One campaign = one brand + one moment.
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS brand_card JSONB;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS context JSONB;

-- Up to 3 things this brand cares about most (typed by a person or AI-suggested, editable). The judge scores only these.
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS score_factors JSONB;
ALTER TABLE evaluations ADD COLUMN IF NOT EXISTS factor_scores JSONB;
-- Ideas are now scored only on the brand factors: the old 4 fixed scores are left empty.
ALTER TABLE evaluations ALTER COLUMN creativity DROP NOT NULL;
ALTER TABLE evaluations ALTER COLUMN relevance DROP NOT NULL;
ALTER TABLE evaluations ALTER COLUMN feasibility DROP NOT NULL;
ALTER TABLE evaluations ALTER COLUMN marketing_potential DROP NOT NULL;
-- How many times the judge scored the idea (each time in a new random order), and how far
-- apart those scores were. A small spread = the judge is sure. Used by the trust score.
ALTER TABLE evaluations ADD COLUMN IF NOT EXISTS runs SMALLINT;
ALTER TABLE evaluations ADD COLUMN IF NOT EXISTS spread REAL;

-- Where an idea came from: 'human', or 'agent:<method>' for AI agents.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'human';

-- Result of the safety check for each idea.
CREATE TABLE IF NOT EXISTS safety_checks (
  submission_id UUID PRIMARY KEY REFERENCES submissions(id) ON DELETE CASCADE,
  status        TEXT NOT NULL CHECK (status IN ('pass', 'warn', 'block')),
  reasons       JSONB NOT NULL DEFAULT '[]',
  checked_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Virtual audience: what each AI persona would do with each Top 10 idea.
-- A new audience test replaces the campaign's old reactions.
CREATE TABLE IF NOT EXISTS audience_reactions (
  campaign_id   UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  persona_key   TEXT NOT NULL,
  persona       JSONB NOT NULL,
  reaction      TEXT NOT NULL CHECK (reaction IN ('share', 'click', 'skip')),
  why           TEXT NOT NULL,
  method        TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (submission_id, persona_key)
);
CREATE INDEX IF NOT EXISTS audience_reactions_campaign_idx ON audience_reactions (campaign_id);

-- Trends for the campaign (Join / Flip / Stay away), from the trend finder.
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS trends JSONB;

-- Merged ideas: which ideas they combine (null for every other idea).
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS merged_from JSONB;
-- The winner's AI-improved version (proposed, then accepted or not by a person),
-- and the final check run on the text that pictures are made from.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS improved JSONB;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS final_check JSONB;

-- Each idea's kind (one of 8 fixed themes, see features/themes/themes.js) and who sorted it
-- ('rules', the AI's name, or 'gap-fill' when an AI person was asked to fill that gap).
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS theme TEXT;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS theme_method TEXT;

-- Optional, self-reported, shown only as totals: lets the stats say who gave ideas.
ALTER TABLE users ADD COLUMN IF NOT EXISTS age_group TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS country TEXT;

-- The winner's poster: words, colours, fonts, layout, size and which artwork it uses.
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS poster JSONB;

-- Pictures made for the winning idea. One may be chosen per campaign.
CREATE TABLE IF NOT EXISTS idea_images (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id   UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  round         INTEGER NOT NULL,
  style         TEXT NOT NULL,
  prompt        TEXT NOT NULL,
  mime          TEXT NOT NULL,
  data          BYTEA NOT NULL,
  method        TEXT NOT NULL,
  chosen        BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Pictures the organizer kept: never replaced by "Redo the rest".
ALTER TABLE idea_images ADD COLUMN IF NOT EXISTS kept BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idea_images_campaign_idx ON idea_images (campaign_id, round);
CREATE UNIQUE INDEX IF NOT EXISTS idea_images_one_chosen ON idea_images (campaign_id) WHERE chosen;
`;
