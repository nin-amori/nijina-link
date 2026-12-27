-- Migration 0002: Submission deduplication hashes & client history tracking
-- Adds nullable columns and lookup indexes to `submissions` without breaking existing rows.

ALTER TABLE submissions ADD COLUMN client_id_hash TEXT;
ALTER TABLE submissions ADD COLUMN content_hash TEXT;
ALTER TABLE submissions ADD COLUMN url_hash TEXT;
ALTER TABLE submissions ADD COLUMN reason_ja TEXT;
ALTER TABLE submissions ADD COLUMN research_summary TEXT;

CREATE INDEX IF NOT EXISTS idx_submissions_client ON submissions(client_id_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_content_hash ON submissions(content_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_url_hash ON submissions(url_hash, decision, research_status);
