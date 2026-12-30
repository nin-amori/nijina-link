-- Migration 0004: Add official_channels, clip_channels, clips, and source_video_cache
-- Unofficial clips (videos & Shorts) are stored separately from streams so graph metrics stay accurate.
-- Members-only / FC-only content is strictly forbidden (CHECK is_members_only = 0).

CREATE TABLE IF NOT EXISTS official_channels (
  id TEXT PRIMARY KEY,
  name_ja TEXT NOT NULL,
  name_en TEXT NOT NULL,
  branch TEXT NOT NULL CHECK (branch IN ('JP', 'EN', 'ex-ID', 'ex-KR', 'CROSS')),
  kind TEXT NOT NULL CHECK (kind IN ('branch', 'official_unit', 'official_clips')),
  youtube_channel_id TEXT NOT NULL UNIQUE,
  youtube_handle TEXT,
  group_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clip_channels (
  channel_id TEXT PRIMARY KEY,
  channel_name TEXT NOT NULL,
  verified_clip_count INTEGER NOT NULL DEFAULT 0,
  last_verified_at TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clips (
  id TEXT PRIMARY KEY,
  youtube_video_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  media_format TEXT NOT NULL CHECK (media_format IN ('video', 'short')),
  clip_channel_id TEXT NOT NULL,
  clip_channel_name TEXT NOT NULL,
  source_video_id TEXT NOT NULL,
  source_video_url TEXT NOT NULL,
  source_channel_id TEXT NOT NULL,
  source_channel_kind TEXT NOT NULL CHECK (source_channel_kind IN ('liver', 'official_channel')),
  source_liver_id TEXT,
  source_official_channel_id TEXT,
  source_stream_id TEXT,
  participant_ids_json TEXT NOT NULL DEFAULT '[]',
  published_at TEXT NOT NULL,
  game_tag TEXT,
  is_members_only INTEGER NOT NULL DEFAULT 0 CHECK (is_members_only = 0),
  added_via TEXT NOT NULL DEFAULT 'auto_sync',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_clips_published ON clips(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_clips_format_published ON clips(media_format, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_clips_source_liver ON clips(source_liver_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_clips_source_video ON clips(source_video_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_clips_clip_channel ON clips(clip_channel_id, published_at DESC);

CREATE TABLE IF NOT EXISTS source_video_cache (
  video_id TEXT PRIMARY KEY,
  channel_id TEXT,
  resolved_at TEXT NOT NULL
);
