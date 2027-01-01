import { describe, expect, it } from "vitest";
import {
  buildClipChannelFeeds,
  buildYouTubePlaylistFeeds,
  classifySourceLookupHttpStatus,
  computeDiffEntries,
  decodeXmlEntities,
  parseYouTubeRssXml,
  selectBatchSlot,
} from "../../../workers/poller/src/rss";

describe("poller RSS parsing and diff-only D1 writes", () => {
  it("builds UULF (video), UUSH (short), and UULV (stream) playlist feeds for UC channels", () => {
    const feeds = buildYouTubePlaylistFeeds("UCIeSUTOTkF9Hs7q3SGcO-Ow");
    expect(feeds).toEqual([
      {
        mediaFormat: "video",
        url: "https://www.youtube.com/feeds/videos.xml?playlist_id=UULFIeSUTOTkF9Hs7q3SGcO-Ow",
      },
      {
        mediaFormat: "short",
        url: "https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHIeSUTOTkF9Hs7q3SGcO-Ow",
      },
      {
        mediaFormat: "stream",
        url: "https://www.youtube.com/feeds/videos.xml?playlist_id=UULVIeSUTOTkF9Hs7q3SGcO-Ow",
      },
    ]);

    const fallback = buildYouTubePlaylistFeeds("custom-handle");
    expect(fallback).toEqual([
      {
        mediaFormat: "stream",
        url: "https://www.youtube.com/feeds/videos.xml?channel_id=custom-handle",
      },
    ]);
  });

  it("decodes XML entities, detects /shorts/ links, respects defaultMediaFormat, and flags members-only", () => {
    expect(decodeXmlEntities("A &amp; B &lt;C&gt; &quot;D&quot; &#39;E&#39;")).toBe(
      `A & B <C> "D" 'E'`
    );

    const xml = `
      <feed>
        <entry>
          <yt:videoId>vid00000001</yt:videoId>
          <title>  APEX &amp;   雑談 &quot;夜枠&quot; &#39;テスト&#39;  </title>
          <link rel="alternate" href="https://www.youtube.com/watch?v=vid00000001"/>
          <media:description>通常配信の概要欄です</media:description>
          <published>2026-12-27T10:00:00+00:00</published>
        </entry>
        <entry>
          <yt:videoId>sh000000001</yt:videoId>
          <title>歌ってみたショート</title>
          <link rel="alternate" href="https://www.youtube.com/shorts/sh000000001"/>
          <published>2026-12-27T09:30:00+00:00</published>
        </entry>
        <entry>
          <yt:videoId>vid00000002</yt:videoId>
          <title>【メン限】まったり雑談</title>
          <published>2026-12-27T09:00:00+00:00</published>
        </entry>
      </feed>
    `;

    const parsed = parseYouTubeRssXml(xml, "video");
    expect(parsed).toEqual([
      {
        videoId: "vid00000001",
        title: `APEX & 雑談 "夜枠" 'テスト'`,
        description: "通常配信の概要欄です",
        fullDescription: "通常配信の概要欄です",
        publishedAt: "2026-12-27T10:00:00+00:00",
        mediaFormat: "video",
        excluded: false,
      },
      {
        videoId: "sh000000001",
        title: "歌ってみたショート",
        description: "",
        fullDescription: "",
        publishedAt: "2026-12-27T09:30:00+00:00",
        mediaFormat: "short",
        excluded: false,
      },
      {
        videoId: "vid00000002",
        title: "【メン限】まったり雑談",
        description: "",
        fullDescription: "",
        publishedAt: "2026-12-27T09:00:00+00:00",
        mediaFormat: "video",
        excluded: true,
      },
    ]);
  });

  it("preserves fullDescription beyond 600 chars and builds clip channel UULF/UUSH feeds", () => {
    const padding = "あ".repeat(650);
    const sourceUrl = "https://www.youtube.com/live/SRCclip0001";
    const xml = `
      <feed>
        <entry>
          <yt:videoId>clp00000001</yt:videoId>
          <title>テスト切り抜き</title>
          <media:description>${padding} 元配信: ${sourceUrl}</media:description>
          <published>2026-12-29T10:00:00+00:00</published>
        </entry>
      </feed>
    `;
    const parsed = parseYouTubeRssXml(xml, "video");
    expect(parsed[0]!.description.length).toBe(600);
    expect(parsed[0]!.fullDescription).toContain(sourceUrl);

    expect(buildClipChannelFeeds("UCIeSUTOTkF9Hs7q3SGcO-Ow")).toEqual([
      {
        mediaFormat: "video",
        url: "https://www.youtube.com/feeds/videos.xml?playlist_id=UULFIeSUTOTkF9Hs7q3SGcO-Ow",
      },
      {
        mediaFormat: "short",
        url: "https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHIeSUTOTkF9Hs7q3SGcO-Ow",
      },
    ]);
  });

  it("skips unchanged entries, updates changed title or mediaFormat, and deduplicates by priority short > video > stream", () => {
    const existing = new Map([
      ["unchanged01", { title: "同じタイトル", mediaFormat: "stream" as const }],
      ["updated0001", { title: "旧タイトル", mediaFormat: "stream" as const }],
      ["reclass0001", { title: "歌ってみた", mediaFormat: "stream" as const }],
    ]);

    const diff = computeDiffEntries(
      [
        {
          videoId: "unchanged01",
          title: "同じタイトル",
          liverId: "kanae",
          publishedAt: "2026-12-27T08:00:00Z",
          mediaFormat: "stream",
        },
        {
          videoId: "updated0001",
          title: "新タイトル（更新済み）",
          liverId: "kuzuha",
          publishedAt: "2026-12-27T09:00:00Z",
          mediaFormat: "stream",
        },
        {
          videoId: "reclass0001",
          title: "歌ってみた",
          liverId: "mito-tsukino",
          publishedAt: "2026-12-27T09:30:00Z",
          mediaFormat: "video",
        },
        {
          videoId: "newvideo001",
          title: "新規アイテム",
          liverId: "mito-tsukino",
          publishedAt: "2026-12-27T10:00:00Z",
          mediaFormat: "stream",
        },
        {
          videoId: "newvideo001",
          title: "新規アイテム",
          liverId: "mito-tsukino",
          publishedAt: "2026-12-27T10:00:00Z",
          mediaFormat: "short",
        },
      ],
      existing
    );

    expect(diff.unchangedSkipped).toBe(1);
    expect(diff.insertedNew).toBe(1);
    expect(diff.updatedTitle).toBe(2);
    expect(diff.toWrite).toEqual([
      {
        videoId: "updated0001",
        title: "新タイトル（更新済み）",
        liverId: "kuzuha",
        publishedAt: "2026-12-27T09:00:00Z",
        mediaFormat: "stream",
        changeKind: "update",
      },
      {
        videoId: "reclass0001",
        title: "歌ってみた",
        liverId: "mito-tsukino",
        publishedAt: "2026-12-27T09:30:00Z",
        mediaFormat: "video",
        changeKind: "update",
      },
      {
        videoId: "newvideo001",
        title: "新規アイテム",
        liverId: "mito-tsukino",
        publishedAt: "2026-12-27T10:00:00Z",
        mediaFormat: "short",
        changeKind: "insert",
      },
    ]);
  });

  it("rescues #shorts titles ingested with default stream format and schedules D1 update", () => {
    const existing = new Map([
      [
        "shLegacy001",
        { title: "【#VCRSTORY】切り抜き #shorts", mediaFormat: "stream" as const },
      ],
    ]);

    const diff = computeDiffEntries(
      [
        {
          videoId: "shLegacy001",
          title: "【#VCRSTORY】切り抜き #shorts",
          liverId: "kanae",
          publishedAt: "2026-12-29T03:21:40Z",
          mediaFormat: "stream",
        },
      ],
      existing
    );

    expect(diff.updatedTitle).toBe(1);
    expect(diff.toWrite).toEqual([
      {
        videoId: "shLegacy001",
        title: "【#VCRSTORY】切り抜き #shorts",
        liverId: "kanae",
        publishedAt: "2026-12-29T03:21:40Z",
        mediaFormat: "short",
        changeKind: "update",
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
    expect(diff.updatedDescription).toBe(0);
  });

  it("updates D1 when description is backfilled or amended after stream creation, while skipping whitespace-only diffs and >600-char curated texts", () => {
    const curatedLongDesc = "完全版概要欄 ".repeat(100);
    const existing = new Map([
      [
        "backfill001",
        { title: "【AmongUs】宇宙旅行", description: "", mediaFormat: "stream" as const },
      ],
      [
        "amended0001",
        {
          title: "3Dバラエティ番組",
          description: "サムネイル 笹木咲",
          mediaFormat: "stream" as const,
        },
      ],
      [
        "samews00001",
        {
          title: "通常配信",
          description: "  通常\n概要欄  ",
          mediaFormat: "stream" as const,
        },
      ],
      [
        "curated0001",
        {
          title: "完全版アーカイブ",
          description: curatedLongDesc,
          mediaFormat: "stream" as const,
        },
      ],
      [
        "emptycand01",
        {
          title: "既存概要欄保持",
          description: "既存のコラボ記載 @Kanae",
          mediaFormat: "stream" as const,
        },
      ],
    ]);

    const diff = computeDiffEntries(
      [
        {
          videoId: "backfill001",
          title: "【AmongUs】宇宙旅行",
          description: "参加者: @ItsukiSakyo @UsamiRito",
          liverId: "lain-paterson",
          publishedAt: "2026-12-28T09:58:58Z",
          mediaFormat: "stream",
        },
        {
          videoId: "amended0001",
          title: "3Dバラエティ番組",
          description: "アンジュ・カトリーナ @AngeKatrina 剣持刀也 @KenmochiToya サムネイル 笹木咲",
          liverId: "chaika-hanabatake",
          publishedAt: "2026-12-30T14:47:06Z",
          mediaFormat: "stream",
        },
        {
          videoId: "samews00001",
          title: "通常配信",
          description: "通常 概要欄",
          liverId: "kanae",
          publishedAt: "2026-12-30T10:00:00Z",
          mediaFormat: "stream",
        },
        {
          videoId: "curated0001",
          title: "完全版アーカイブ",
          description: "短縮版概要欄",
          liverId: "kuzuha",
          publishedAt: "2026-12-30T11:00:00Z",
          mediaFormat: "stream",
        },
        {
          videoId: "emptycand01",
          title: "既存概要欄保持",
          description: "",
          liverId: "mito-tsukino",
          publishedAt: "2026-12-30T12:00:00Z",
          mediaFormat: "stream",
        },
      ],
      existing
    );

    expect(diff.insertedNew).toBe(0);
    expect(diff.updatedTitle).toBe(0);
    expect(diff.updatedDescription).toBe(2);
    expect(diff.unchangedSkipped).toBe(3);
    expect(diff.toWrite.map((x) => ({ videoId: x.videoId, changeKind: x.changeKind }))).toEqual([
      { videoId: "backfill001", changeKind: "update" },
      { videoId: "amended0001", changeKind: "update" },
    ]);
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

  it("classifies 404/410 watch lookups as unavailable and transient statuses as deferred", () => {
    expect(classifySourceLookupHttpStatus(404)).toBe("unavailable");
    expect(classifySourceLookupHttpStatus(410)).toBe("unavailable");
    expect(classifySourceLookupHttpStatus(429)).toBe("deferred");
    expect(classifySourceLookupHttpStatus(500)).toBe("deferred");
    expect(classifySourceLookupHttpStatus(503)).toBe("deferred");
  });
});
