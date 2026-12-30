-- Migration 0005: Add stream_metrics for public archive statistics and chat replay tallies
-- Stores views, likes, duration, Super Chat / Super Sticker amounts (reference JPY),
-- membership gift counts, membership joins, and chat message counts.
-- Kept separate from streams so snapshot.json stays under Workers asset limits.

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
