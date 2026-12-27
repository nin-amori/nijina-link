import {
  computeDiffEntries,
  decodeXmlEntities,
  parseYouTubeRssXml,
  selectBatchSlot,
  type ParsedRssEntry,
  type PollerCandidateStream,
  type PollerDiffResult,
} from "./rss";

export {
  computeDiffEntries,
  decodeXmlEntities,
  parseYouTubeRssXml,
  selectBatchSlot,
  type ParsedRssEntry,
  type PollerCandidateStream,
  type PollerDiffResult,
};

export interface PollerEnv {
  DB?: D1Database;
  RSS_BASE_URL?: string;
}

const BATCH_SIZE = 40;
const CONCURRENCY = 5;
const CHANNEL_TIMEOUT_MS = 6000;
const SELECT_CHUNK_SIZE = 80;
const BATCH_WRITE_CHUNK_SIZE = 50;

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

    const { slot, numBatches, batch } = selectBatchSlot(
      results,
      BATCH_SIZE,
      controller.scheduledTime || Date.now()
    );

    const rssBase = env.RSS_BASE_URL ?? "https://www.youtube.com/feeds/videos.xml?channel_id=";
    const candidates: PollerCandidateStream[] = [];
    let fetchedEntries = 0;
    let excludedMembersCount = 0;
    let failedChannels = 0;
    let timedOutChannels = 0;

    let nextIndex = 0;
    const workerCount = Math.min(CONCURRENCY, batch.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (nextIndex < batch.length) {
        const index = nextIndex;
        nextIndex += 1;
        const liver = batch[index];
        const abortController = new AbortController();
        const timeoutId = setTimeout(() => abortController.abort(), CHANNEL_TIMEOUT_MS);
        try {
          const res = await fetch(`${rssBase}${encodeURIComponent(liver.youtube_channel_id)}`, {
            signal: abortController.signal,
          });
          if (!res.ok) {
            failedChannels += 1;
            continue;
          }
          const xml = await res.text();
          const entries = parseYouTubeRssXml(xml);
          fetchedEntries += entries.length;
          for (const entry of entries) {
            if (entry.excluded) {
              excludedMembersCount += 1;
              continue;
            }
            candidates.push({
              videoId: entry.videoId,
              title: entry.title,
              liverId: liver.id,
              publishedAt: entry.publishedAt || startedAt,
            });
          }
        } catch (err) {
          failedChannels += 1;
          const isTimeout =
            abortController.signal.aborted ||
            (err instanceof Error && err.name === "AbortError");
          if (isTimeout) {
            timedOutChannels += 1;
          }
          console.warn(
            JSON.stringify({
              event: "poller_channel_error",
              liverId: liver.id,
              timedOut: isTimeout,
              error: String(err),
            })
          );
        } finally {
          clearTimeout(timeoutId);
        }
      }
    });
    await Promise.all(workers);

    const uniqueVideoIds = Array.from(new Set(candidates.map((c) => c.videoId)));
    const existingTitles = new Map<string, string>();
    for (let i = 0; i < uniqueVideoIds.length; i += SELECT_CHUNK_SIZE) {
      const chunk = uniqueVideoIds.slice(i, i + SELECT_CHUNK_SIZE);
      const placeholders = chunk.map(() => "?").join(", ");
      const existingRows = await env.DB.prepare(
        `SELECT youtube_video_id, title FROM streams WHERE youtube_video_id IN (${placeholders})`
      )
        .bind(...chunk)
        .all<{ youtube_video_id: string; title: string }>();
      for (const row of existingRows.results ?? []) {
        existingTitles.set(row.youtube_video_id, row.title);
      }
    }

    const diff = computeDiffEntries(candidates, existingTitles);

    if (diff.toWrite.length > 0) {
      const upsertStmt = env.DB.prepare(
        `INSERT INTO streams (
          id, youtube_video_id, title, description, host_liver_id,
          participant_ids_json, published_at, status, stream_type,
          is_members_only, added_via, updated_at
        ) VALUES (?, ?, ?, '', ?, ?, ?, 'archive', 'live', 0, 'auto_sync', ?)
        ON CONFLICT(youtube_video_id) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at`
      );
      const statements = diff.toWrite.map((entry) =>
        upsertStmt.bind(
          `yt-${entry.videoId}`,
          entry.videoId,
          entry.title,
          entry.liverId,
          JSON.stringify([entry.liverId]),
          entry.publishedAt,
          startedAt
        )
      );
      for (let i = 0; i < statements.length; i += BATCH_WRITE_CHUNK_SIZE) {
        await env.DB.batch(statements.slice(i, i + BATCH_WRITE_CHUNK_SIZE));
      }
    }

    console.log(
      JSON.stringify({
        event: "poller_cron_completed",
        totalActiveLivers: results.length,
        batchSlot: slot,
        numBatches,
        checkedChannels: batch.length,
        failedChannels,
        timedOutChannels,
        fetchedEntries,
        excludedMembersCount,
        unchangedSkipped: diff.unchangedSkipped,
        insertedNew: diff.insertedNew,
        updatedTitle: diff.updatedTitle,
        writtenRows: diff.toWrite.length,
      })
    );
  },

  async fetch() {
    return new Response(JSON.stringify({ status: "ok", service: "nijina-link-poller" }), {
      headers: { "content-type": "application/json" },
    });
  },
};
