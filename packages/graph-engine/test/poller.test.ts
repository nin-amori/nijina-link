import { describe, expect, it } from "vitest";
import {
  computeDiffEntries,
  decodeXmlEntities,
  parseYouTubeRssXml,
  selectBatchSlot,
} from "../../../workers/poller/src/rss";

describe("poller RSS parsing and diff-only D1 writes", () => {
  it("decodes XML entities, normalizes whitespace, and flags members-only titles", () => {
    expect(decodeXmlEntities("A &amp; B &lt;C&gt; &quot;D&quot; &#39;E&#39;")).toBe(
      `A & B <C> "D" 'E'`
    );

    const xml = `
      <feed>
        <entry>
          <yt:videoId>vid00000001</yt:videoId>
          <title>  APEX &amp;   雑談 &quot;夜枠&quot; &#39;テスト&#39;  </title>
          <published>2026-12-27T10:00:00+00:00</published>
        </entry>
        <entry>
          <yt:videoId>vid00000002</yt:videoId>
          <title>【メン限】まったり雑談</title>
          <published>2026-12-27T09:00:00+00:00</published>
        </entry>
      </feed>
    `;

    const parsed = parseYouTubeRssXml(xml);
    expect(parsed).toEqual([
      {
        videoId: "vid00000001",
        title: `APEX & 雑談 "夜枠" 'テスト'`,
        publishedAt: "2026-12-27T10:00:00+00:00",
        excluded: false,
      },
      {
        videoId: "vid00000002",
        title: "【メン限】まったり雑談",
        publishedAt: "2026-12-27T09:00:00+00:00",
        excluded: true,
      },
    ]);
  });

  it("skips unchanged entries, writes only inserts and title updates, and deduplicates video IDs", () => {
    const existing = new Map<string, string>([
      ["unchanged01", "同じタイトル"],
      ["updated0001", "旧タイトル"],
    ]);

    const diff = computeDiffEntries(
      [
        {
          videoId: "unchanged01",
          title: "同じタイトル",
          liverId: "kanae",
          publishedAt: "2026-12-27T08:00:00Z",
        },
        {
          videoId: "updated0001",
          title: "新タイトル（更新済み）",
          liverId: "kuzuha",
          publishedAt: "2026-12-27T09:00:00Z",
        },
        {
          videoId: "newvideo001",
          title: "新規配信",
          liverId: "mito-tsukino",
          publishedAt: "2026-12-27T10:00:00Z",
        },
        {
          videoId: "newvideo001",
          title: "重複候補",
          liverId: "mito-tsukino",
          publishedAt: "2026-12-27T10:00:00Z",
        },
      ],
      existing
    );

    expect(diff.unchangedSkipped).toBe(1);
    expect(diff.insertedNew).toBe(1);
    expect(diff.updatedTitle).toBe(1);
    expect(diff.toWrite).toEqual([
      {
        videoId: "updated0001",
        title: "新タイトル（更新済み）",
        liverId: "kuzuha",
        publishedAt: "2026-12-27T09:00:00Z",
        changeKind: "update",
      },
      {
        videoId: "newvideo001",
        title: "新規配信",
        liverId: "mito-tsukino",
        publishedAt: "2026-12-27T10:00:00Z",
        changeKind: "insert",
      },
    ]);
  });

  it("produces zero writes when all fetched streams are unchanged", () => {
    const existing = new Map<string, string>([["vid00000001", "Existing Title"]]);
    const diff = computeDiffEntries(
      [
        {
          videoId: "vid00000001",
          title: "Existing Title",
          liverId: "kanae",
          publishedAt: "2026-12-27T08:00:00Z",
        },
      ],
      existing
    );

    expect(diff.toWrite).toEqual([]);
    expect(diff.unchangedSkipped).toBe(1);
    expect(diff.insertedNew).toBe(0);
    expect(diff.updatedTitle).toBe(0);
  });

  it("partitions 200 items into 5 exact non-overlapping slots with batchSize 40", () => {
    const items = Array.from({ length: 200 }, (_, i) => `liver-${String(i).padStart(3, "0")}`);
    const intervalMs = 15 * 60 * 1000;
    const collected: string[] = [];

    for (let slotIndex = 0; slotIndex < 5; slotIndex += 1) {
      const result = selectBatchSlot(items, 40, slotIndex * intervalMs, intervalMs);
      expect(result.numBatches).toBe(5);
      expect(result.slot).toBe(slotIndex);
      expect(result.batch).toHaveLength(40);
      collected.push(...result.batch);
    }

    expect(new Set(collected).size).toBe(200);
    expect(collected).toEqual(items);

    const wrapped = selectBatchSlot(items, 40, 5 * intervalMs, intervalMs);
    expect(wrapped.slot).toBe(0);
    expect(wrapped.batch).toEqual(items.slice(0, 40));
  });

  it("handles empty lists and clamps invalid inputs in selectBatchSlot", () => {
    const empty = selectBatchSlot([], 40, 15 * 60 * 1000);
    expect(empty).toEqual({ slot: 0, numBatches: 1, batch: [] });

    const clamped = selectBatchSlot(["a", "b", "c"], 0, -5000, 0);
    expect(clamped).toEqual({ slot: 0, numBatches: 3, batch: ["a"] });
  });
});
