import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { extractCollaborators, inferGameTag, inferStreamType } from "../src/extractor.js";
import { loadMasterDataset } from "../src/loader.js";

const dataDir = resolve(import.meta.dirname, "../../../data");

interface GoldenCollabCase {
  id: string;
  title: string;
  description: string;
  hostLiverId: string;
  isMembersOnly: boolean;
  expectedParticipantIds: string[];
  expectedExcluded: boolean;
}

describe("collaborator extraction golden set", () => {
  const dataset = loadMasterDataset(dataDir);
  const goldenCases: GoldenCollabCase[] = JSON.parse(
    readFileSync(resolve(dataDir, "golden-set/collab-extraction.json"), "utf8")
  );

  for (const tc of goldenCases) {
    it(`passes golden case: ${tc.id}`, () => {
      const result = extractCollaborators(
        {
          title: tc.title,
          description: tc.description,
          hostLiverId: tc.hostLiverId,
          isMembersOnly: tc.isMembersOnly,
        },
        dataset.livers
      );
      expect(result.excluded).toBe(tc.expectedExcluded);
      expect([...result.participantIds].sort()).toEqual([...tc.expectedParticipantIds].sort());
    });
  }

  it("ignores URL paths and generic common words while matching explicit mentions", () => {
    const res = extractCollaborators(
      {
        title: "【歌ってみた】オリジナル曲 Ado ver. / Petit Planet プレイ",
        description:
          "詳細: https://www.pokemon.co.jp/ex/pocoapokemon/ja/ 魔王魂様 せかいせいふく ヴァレンタイン",
        hostLiverId: "kaisei",
      },
      dataset.livers
    );
    expect(res.excluded).toBe(false);
    expect(res.participantIds).toEqual(["kaisei"]);
  });

  it("prevents shared short aliases on host streams from matching other livers", () => {
    const res = extractCollaborators(
      {
        title: "【Valheim】Rai Galilei solo stream",
        description: "Support Rai on stream!",
        hostLiverId: "rai-galilei",
      },
      dataset.livers
    );
    expect(res.participantIds).toEqual(["rai-galilei"]);
  });
});

describe("inferGameTag", () => {
  it("preserves trimmed existing override over text match", () => {
    expect(inferGameTag("マイクラ耐久", "  Custom Tag  ")).toBe("Custom Tag");
  });

  it("ignores blank existing override and infers from text", () => {
    expect(inferGameTag("スプラ3 バンカラマッチ", "   ")).toBe("Splatoon");
  });

  it("matches Splatoon", () => {
    expect(inferGameTag("スプラトゥーン3 フェス")).toBe("Splatoon");
    expect(inferGameTag("Splatoon 3 Ranked")).toBe("Splatoon");
  });

  it("matches ポケモン", () => {
    expect(inferGameTag("ポケモンSV 色違い厳選")).toBe("ポケモン");
    expect(inferGameTag("Pokémon Scarlet playthrough")).toBe("ポケモン");
  });

  it("matches ARK", () => {
    expect(inferGameTag("にじARK 拠点作り")).toBe("ARK");
    expect(inferGameTag("ARK Survival Ascended")).toBe("ARK");
    expect(inferGameTag("dark souls stream")).toBeUndefined();
  });

  it("matches Monster Hunter", () => {
    expect(inferGameTag("モンハンワイルズ 参加型")).toBe("Monster Hunter");
    expect(inferGameTag("MHWilds hunt")).toBe("Monster Hunter");
  });

  it("matches 遊戯王マスターデュエル", () => {
    expect(inferGameTag("マスターデュエル ランクマ")).toBe("遊戯王マスターデュエル");
    expect(inferGameTag("遊戯王 Master Duel")).toBe("遊戯王マスターデュエル");
  });

  it("matches TRPG", () => {
    expect(inferGameTag("クトゥルフ神話TRPG セッション")).toBe("TRPG");
    expect(inferGameTag("CoC scenario")).toBe("TRPG");
  });

  it("returns undefined for unmatched text", () => {
    expect(inferGameTag("雑談しながらお茶を飲む枠")).toBeUndefined();
  });
});

describe("inferStreamType", () => {
  it("classifies music streams", () => {
    expect(inferStreamType("深夜の歌枠", 1)).toBe("music");
    expect(inferStreamType("Original Cover MV", 3)).toBe("music");
  });

  it("classifies anniversary streams", () => {
    expect(inferStreamType("誕生日3Dライブ", 4)).toBe("anniversary");
    expect(inferStreamType("5周年 記念配信", 1)).toBe("anniversary");
  });

  it("classifies event streams", () => {
    expect(inferStreamType("にじさんじ甲子園 本戦", 2)).toBe("event");
    expect(inferStreamType("カスタム大会", 1)).toBe("event");
  });

  it("classifies collab when participantCount >= 2", () => {
    expect(inferStreamType("雑談コラボ", 2)).toBe("collab");
  });

  it("respects valid fallback when title and count do not override", () => {
    expect(inferStreamType("まったり配信", 1, "music")).toBe("music");
    expect(inferStreamType("まったり配信", 1, "anniversary")).toBe("anniversary");
    expect(inferStreamType("まったり配信", 1, "event")).toBe("event");
    expect(inferStreamType("まったり配信", 1, "collab")).toBe("collab");
  });

  it("defaults to live otherwise", () => {
    expect(inferStreamType("ただの雑談", 1)).toBe("live");
    expect(inferStreamType("ただの雑談", 1, "live")).toBe("live");
    expect(inferStreamType("ただの雑談", 1, "unknown")).toBe("live");
  });
});
