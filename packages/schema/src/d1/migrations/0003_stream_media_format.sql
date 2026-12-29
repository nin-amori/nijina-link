-- Migration 0003: Add media_format ('video' | 'short' | 'stream') to streams
-- Safe default 'stream' preserves all existing rows without data loss.

ALTER TABLE streams ADD COLUMN media_format TEXT NOT NULL DEFAULT 'stream';

CREATE INDEX IF NOT EXISTS idx_streams_host_format ON streams(host_liver_id, media_format, published_at DESC);
