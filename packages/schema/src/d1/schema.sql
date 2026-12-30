-- にじナ！（nijina.link）Cloudflare D1 Schema
-- メンバーシップ限定・FC限定コンテンツは保持しない

CREATE TABLE IF NOT EXISTS livers (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_ja TEXT NOT NULL,
  name_en TEXT NOT NULL,
  aliases_json TEXT NOT NULL DEFAULT '[]',
  branch TEXT NOT NULL CHECK (branch IN ('JP', 'EN', 'ex-ID', 'ex-KR')),
  status TEXT NOT NULL CHECK (status IN ('active', 'graduated')),
  debut_date TEXT NOT NULL,
  graduated_date TEXT,
  birthday TEXT NOT NULL,
  color_hex TEXT NOT NULL,
  oshi_mark TEXT NOT NULL,
  youtube_channel_id TEXT NOT NULL UNIQUE,
  x_handle TEXT,
  wave_id TEXT,
  unit_ids_json TEXT NOT NULL DEFAULT '[]',
  summary_ja TEXT NOT NULL DEFAULT '',
  summary_en TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_ja TEXT NOT NULL,
  name_en TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('wave', 'official_unit', 'unofficial_combo')),
  branch TEXT NOT NULL,
  member_ids_json TEXT NOT NULL,
  formed_date TEXT,
  color_hex TEXT NOT NULL DEFAULT '#38BDF8',
  description_ja TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS streams (
  id TEXT PRIMARY KEY,
  youtube_video_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  host_liver_id TEXT NOT NULL REFERENCES livers(id),
  participant_ids_json TEXT NOT NULL,
  published_at TEXT NOT NULL,
  scheduled_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('live', 'upcoming', 'archive', 'unavailable')),
  stream_type TEXT NOT NULL CHECK (stream_type IN ('live', 'collab', 'music', 'event', 'anniversary')),
  media_format TEXT NOT NULL DEFAULT 'stream' CHECK (media_format IN ('video', 'short', 'stream')),
  game_tag TEXT,
  event_id TEXT,
  is_members_only INTEGER NOT NULL DEFAULT 0 CHECK (is_members_only = 0),
  added_via TEXT NOT NULL DEFAULT 'auto_sync',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_streams_status ON streams(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_streams_host ON streams(host_liver_id, published_at);
CREATE INDEX IF NOT EXISTS idx_streams_host_format ON streams(host_liver_id, media_format, published_at DESC);

CREATE TABLE IF NOT EXISTS graph_edges (
  id TEXT PRIMARY KEY,
  source_liver_id TEXT NOT NULL REFERENCES livers(id),
  target_liver_id TEXT NOT NULL REFERENCES livers(id),
  kinds_json TEXT NOT NULL,
  weight REAL NOT NULL,
  collab_count INTEGER NOT NULL DEFAULT 0,
  music_count INTEGER NOT NULL DEFAULT 0,
  first_collab_at TEXT,
  last_collab_at TEXT,
  is_cross_branch INTEGER NOT NULL DEFAULT 0,
  stream_ids_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

-- Loop C: ユーザー情報提供キュー（NG判定時は原文を保存せず破棄）
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  text_content TEXT,
  source_url TEXT,
  target_liver_ids_json TEXT NOT NULL DEFAULT '[]',
  decision TEXT NOT NULL CHECK (decision IN ('approve_for_research', 'hold', 'reject')),
  category TEXT NOT NULL,
  actionability_score REAL NOT NULL,
  violation_prob REAL NOT NULL,
  spam_prob REAL NOT NULL,
  related_prob REAL NOT NULL,
  triage_model TEXT NOT NULL,
  triage_mode TEXT NOT NULL,
  research_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (research_status IN ('pending', 'verified_tier1', 'pr_created_tier2', 'discarded')),
  pr_url TEXT,
  client_id_hash TEXT,
  content_hash TEXT,
  url_hash TEXT,
  reason_ja TEXT,
  research_summary TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_submissions_decision ON submissions(decision, research_status, created_at);
CREATE INDEX IF NOT EXISTS idx_submissions_client ON submissions(client_id_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_content_hash ON submissions(content_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_url_hash ON submissions(url_hash, decision, research_status);

CREATE TABLE IF NOT EXISTS triage_logs (
  id TEXT PRIMARY KEY,
  submission_id TEXT,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Unofficial Clips & Official Channels (kept separate from streams)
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

-- Public Archive Metrics (Super Chat, Membership Gifts, Views, Likes, Chat Replay)
CREATE TABLE IF NOT EXISTS stream_metrics (
  youtube_video_id TEXT PRIMARY KEY,
  stream_id TEXT NOT NULL,
  host_liver_id TEXT NOT NULL,
  title TEXT NOT NULL,
  published_at TEXT NOT NULL,
  media_format TEXT NOT NULL CHECK (media_format IN ('video', 'short', 'stream')),
  view_count INTEGER NOT NULL DEFAULT 0,
  like_count INTEGER,
  duration_seconds INTEGER,
  chat_replay_status TEXT NOT NULL DEFAULT 'not_scanned'
    CHECK (chat_replay_status IN ('complete', 'partial', 'unavailable', 'not_scanned')),
  chat_message_count INTEGER NOT NULL DEFAULT 0,
  super_chat_count INTEGER NOT NULL DEFAULT 0,
  super_sticker_count INTEGER NOT NULL DEFAULT 0,
  super_chat_amount_jpy INTEGER NOT NULL DEFAULT 0,
  currency_breakdown_json TEXT NOT NULL DEFAULT '{}',
  membership_gift_count INTEGER NOT NULL DEFAULT 0,
  membership_gift_events INTEGER NOT NULL DEFAULT 0,
  membership_join_count INTEGER NOT NULL DEFAULT 0,
  replay_pages_scanned INTEGER NOT NULL DEFAULT 0,
  collected_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stream_metrics_views ON stream_metrics(view_count DESC);
CREATE INDEX IF NOT EXISTS idx_stream_metrics_sc ON stream_metrics(super_chat_amount_jpy DESC);
CREATE INDEX IF NOT EXISTS idx_stream_metrics_gifts ON stream_metrics(membership_gift_count DESC);
CREATE INDEX IF NOT EXISTS idx_stream_metrics_host_pub ON stream_metrics(host_liver_id, published_at DESC);
