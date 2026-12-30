import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ChangelogSnapshotSchema, type Stream, type UnofficialClip } from "@nijina/schema";
import {
  buildChangelogSnapshot,
  buildDailyAutoIngestion,
  classifyDataPathTarget,
  extractAddedYamlEntitiesFromDiff,
  inferDataChangeType,
  parseLoopLogMarkdown,
} from "../src/changelog.js";

describe("changelog parser, diff helpers, and snapshot builder", () => {
  it("parses Loop log markdown, strips 次回候補 & uncommitted notes, and sorts newest first", () => {
    const md = `
# ログ

## 完了済みサイクル

### Loop 1（2026-12-27）— 基盤構築
- **基盤**: モノレポ整備
- **次回候補**:
  - 内部メモA
  - 内部メモB

### Loop 2（2026-12-28）— 誤検出ガード強化
- コラボ抽出精度を改善
- ワークスペース上のローカル未コミット変更の整理

## 次回改善候補キュー
- [ ] これ以降は対象外
`;
    const entries = parseLoopLogMarkdown(md);
    expect(entries).toHaveLength(2);
    expect(entries[0]!.loopNumber).toBe(2);
    expect(entries[0]!.category).toBe("accuracy");
    expect(entries[0]!.highlights).toEqual(["コラボ抽出精度を改善"]);
    expect(entries[1]!.loopNumber).toBe(1);
    expect(entries[1]!.highlights).toEqual(["基盤: モノレポ整備"]);
  });

  it("parses real docs/loop-log.md with >= 100 entries and valid YYYY-MM-DD dates", () => {
    const logPath = resolve(import.meta.dirname, "../../../docs/loop-log.md");
    const md = readFileSync(logPath, "utf8");
    const entries = parseLoopLogMarkdown(md);
    expect(entries.length).toBeGreaterThanOrEqual(100);
    expect(entries[0]!.loopNumber).toBeGreaterThanOrEqual(104);
    for (const entry of entries) {
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.highlights.some((h) => h.includes("次回候補"))).toBe(false);
    }
  });

  it("classifies data paths, infers change types, and extracts newly added YAML entities", () => {
    expect(classifyDataPathTarget("data/livers/jp.yaml")).toBe("livers");
    expect(classifyDataPathTarget("data/groups/groups.yaml")).toBe("groups");
    expect(classifyDataPathTarget("data/events/events.yaml")).toBe("events");
    expect(classifyDataPathTarget("data/relations/qualifiers.yaml")).toBe("relations");
    expect(classifyDataPathTarget("data/streams/curated-streams.yaml")).toBe("streams");
    expect(classifyDataPathTarget("data/channels/official-channels.yaml")).toBe("official_channels");
    expect(classifyDataPathTarget("data/clips/unofficial-clips.yaml")).toBe("clips");
    expect(classifyDataPathTarget("data/golden-set/collab-extraction.json")).toBeNull();
    expect(classifyDataPathTarget("data/changelog/data-changes.yaml")).toBeNull();
    expect(classifyDataPathTarget("apps/web/src/App.tsx")).toBeNull();

    expect(
      inferDataChangeType("fix(loop89): fix channel ID", [
        { path: "data/livers/en.yaml", target: "livers", additions: 2, deletions: 2 },
      ])
    ).toBe("fix");
    expect(
      inferDataChangeType("chore: update rss", [
        { path: "data/streams/rss-streams.yaml", target: "streams", additions: 50, deletions: 5 },
      ])
    ).toBe("sync");
    expect(
      inferDataChangeType("feat(loop104): enrich collabs", [
        { path: "data/streams/curated-streams.yaml", target: "streams", additions: 100, deletions: 0 },
      ])
    ).toBe("add");

    const diff = [
      "+++ b/data/livers/jp.yaml",
      "+  nameJa: 月ノ美兎",
      '+  title: "【雑談】テスト配信"',
      "+  labelJa: 公式番組で共演",
      "-  nameJa: 旧表記",
    ].join("\n");
    expect(extractAddedYamlEntitiesFromDiff(diff, 10)).toEqual([
      "月ノ美兎",
      "【雑談】テスト配信",
      "公式番組で共演",
    ]);
  });

  it("builds daily auto-ingestion buckets and validates full ChangelogSnapshot", () => {
    const streams: Stream[] = [
      {
        id: "s1",
        youtubeVideoId: "vid00000001",
        title: "Live stream",
        description: "",
        hostLiverId: "kanae",
        participantIds: ["kanae"],
        publishedAt: "2026-12-30T10:00:00Z",
        status: "archive",
        streamType: "live",
        mediaFormat: "stream",
        isMembersOnly: false,
        addedVia: "auto_sync",
      },
      {
        id: "s2",
        youtubeVideoId: "vid00000002",
        title: "Short video #shorts",
        description: "",
        hostLiverId: "kanae",
        participantIds: ["kanae"],
        publishedAt: "2026-12-30T11:00:00Z",
        status: "archive",
        streamType: "collab",
        mediaFormat: "short",
        isMembersOnly: false,
        addedVia: "community_loop_c",
      },
    ];
    const clips: UnofficialClip[] = [
      {
        id: "clip-CLP00000001",
        youtubeVideoId: "CLP00000001",
        title: "Clip short",
        description: "",
        mediaFormat: "short",
        clipChannelId: "UCclipperTestChannel00001",
        clipChannelName: "Clipper",
        sourceVideoId: "vid00000001",
        sourceVideoUrl: "https://www.youtube.com/watch?v=vid00000001",
        sourceChannelId: "UCspv01oxUFf_MTSipURRhkA",
        sourceChannelKind: "liver",
        sourceLiverId: "kanae",
        participantIds: ["kanae"],
        publishedAt: "2026-12-30T12:00:00Z",
        isMembersOnly: false,
        addedVia: "auto_sync",
      },
    ];

    const daily = buildDailyAutoIngestion(streams, clips);
    expect(daily).toEqual([
      {
        date: "2026-12-30",
        officialStreams: 1,
        officialVideos: 0,
        officialShorts: 1,
        unofficialVideoClips: 0,
        unofficialShortClips: 1,
      },
    ]);

    const snap = buildChangelogSnapshot({
      releases: [
        {
          id: "release-1",
          date: "2026-12-30",
          title: "Release 1",
          category: "feature",
          scope: "site",
          source: "release",
          highlights: ["H1"],
          tags: ["UI"],
        },
      ],
      loopEntries: [
        {
          id: "loop-104",
          date: "2026-12-30",
          title: "Loop 104",
          category: "data",
          scope: "data",
          source: "loop_log",
          loopNumber: 104,
          highlights: [],
          tags: [],
        },
      ],
      dataChanges: [],
      streams,
      clips,
      inventory: {
        totalLivers: 240,
        activeLivers: 200,
        graduatedLivers: 40,
        totalGroups: 44,
        totalEvents: 5,
        totalRelations: 300,
        totalStreams: 2,
        totalOfficialChannels: 15,
        totalClips: 1,
        totalEdges: 1000,
      },
    });

    const parsed = ChangelogSnapshotSchema.parse(snap);
    expect(parsed.siteUpdates[0]!.id).toBe("release-1");
    expect(parsed.stats.latestLoopNumber).toBe(104);
    expect(parsed.communityReflections).toHaveLength(1);
    expect(parsed.communityReflections[0]!.streamId).toBe("s2");
  });
});
