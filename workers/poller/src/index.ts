import { isMembersOnlyText } from "@nijina/graph-engine";

export interface PollerEnv {
  DB?: D1Database;
  RSS_BASE_URL?: string;
}

export interface ParsedRssEntry {
  videoId: string;
  title: string;
  publishedAt: string;
  excluded: boolean;
}

export function parseYouTubeRssXml(xml: string): ParsedRssEntry[] {
  const entries: ParsedRssEntry[] = [];
  const entryMatches = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g);
  for (const match of entryMatches) {
    const block = match[1];
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const title = block.match(/<title>([^<]+)<\/title>/)?.[1]?.trim() ?? "";
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() ?? "";
    if (!videoId || !title) continue;
    entries.push({
      videoId,
      title,
      publishedAt,
      excluded: isMembersOnlyText(title),
    });
  }
  return entries;
}

export default {
  async scheduled(controller: ScheduledController, env: PollerEnv, _ctx: ExecutionContext) {
    const startedAt = new Date().toISOString();
    console.log(
      JSON.stringify({
        event: "poller_cron_started",
        cron: controller.cron,
        scheduledTime: controller.scheduledTime,
        startedAt,
        hasDbBinding: Boolean(env.DB),
      })
    );

    if (!env.DB) {
      console.log(
        JSON.stringify({
          event: "poller_cron_noop_no_db",
          message: "Bind D1 as DB to enable live YouTube RSS delta ingestion.",
        })
      );
      return;
    }

    const { results } = await env.DB.prepare(
      "SELECT id, youtube_channel_id FROM livers WHERE status = 'active' ORDER BY id ASC"
    ).all<{ id: string; youtube_channel_id: string }>();

    const batchSize = 35;
    const numBatches = Math.max(1, Math.ceil(results.length / batchSize));
    const slot = Math.floor((controller.scheduledTime || Date.now()) / (15 * 60 * 1000)) % numBatches;
    const batch = results.slice(slot * batchSize, (slot + 1) * batchSize);

    const rssBase = env.RSS_BASE_URL ?? "https://www.youtube.com/feeds/videos.xml?channel_id=";
    let acceptedCount = 0;
    let excludedMembersCount = 0;

    for (const liver of batch) {
      try {
        const res = await fetch(`${rssBase}${encodeURIComponent(liver.youtube_channel_id)}`);
        if (!res.ok) continue;
        const xml = await res.text();
        const entries = parseYouTubeRssXml(xml);
        for (const entry of entries) {
          if (entry.excluded) {
            excludedMembersCount += 1;
            continue;
          }
          acceptedCount += 1;
          await env.DB.prepare(
            `INSERT INTO streams (
              id, youtube_video_id, title, description, host_liver_id,
              participant_ids_json, published_at, status, stream_type,
              is_members_only, added_via, updated_at
            ) VALUES (?, ?, ?, '', ?, ?, ?, 'archive', 'live', 0, 'auto_sync', ?)
            ON CONFLICT(youtube_video_id) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at`
          )
            .bind(
              `yt-${entry.videoId}`,
              entry.videoId,
              entry.title,
              liver.id,
              JSON.stringify([liver.id]),
              entry.publishedAt || startedAt,
              startedAt
            )
            .run();
        }
      } catch (err) {
        console.warn(
          JSON.stringify({
            event: "poller_channel_error",
            liverId: liver.id,
            error: String(err),
          })
        );
      }
    }

    console.log(
      JSON.stringify({
        event: "poller_cron_completed",
        totalActiveLivers: results.length,
        batchSlot: slot,
        numBatches,
        checkedChannels: batch.length,
        acceptedCount,
        excludedMembersCount,
      })
    );
  },

  async fetch() {
    return new Response(JSON.stringify({ status: "ok", service: "nijina-link-poller" }), {
      headers: { "content-type": "application/json" },
    });
  },
};
