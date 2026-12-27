import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateSubmissionLocal } from "../src/decisions.js";
import { researchApprovedSubmission } from "../src/researcher.js";

const dataDir = resolve(import.meta.dirname, "../../../data");

interface GoldenTriageCase {
  id: string;
  text: string;
  sourceUrl: string;
  expectedDecision: "approve_for_research" | "hold" | "reject";
  expectedCategory?: string;
}

describe("Loop C Decisions API triage golden set", () => {
  const goldenCases: GoldenTriageCase[] = JSON.parse(
    readFileSync(resolve(dataDir, "golden-set/submission-triage.json"), "utf8")
  );

  for (const tc of goldenCases) {
    it(`routes submission case: ${tc.id}`, () => {
      const result = evaluateSubmissionLocal({
        text: tc.text,
        sourceUrl: tc.sourceUrl,
        targetLiverIds: [],
      });
      expect(result.decision).toBe(tc.expectedDecision);
      if (tc.expectedDecision === "reject") {
        expect(result.discardRawText).toBe(true);
      }
      if (tc.expectedCategory) {
        expect(result.category.choice).toBe(tc.expectedCategory);
      }
    });
  }

  it("routes approved YouTube collab to tier1_auto_apply and combo text to tier2_create_pr", async () => {
    const collabInput = {
      text: "甲斐田晴とペトラの初コラボ弾き語り枠が公開アーカイブにあります！",
      sourceUrl: "https://www.youtube.com/watch?v=example123",
      targetLiverIds: ["haru-kaida", "petra-gurin"],
    };
    const t1 = evaluateSubmissionLocal(collabInput);
    const r1 = await researchApprovedSubmission(collabInput, t1);
    expect(r1.tier).toBe("tier1_auto_apply");

    const comboInput = {
      text: "不破湊と黛灰のメッシャーズに英語表記の説明を追加してほしいです。",
      sourceUrl: "",
      targetLiverIds: ["minato-fuwa", "mayuzumi-kai"],
    };
    const t2 = evaluateSubmissionLocal(comboInput);
    const r2 = await researchApprovedSubmission(comboInput, t2);
    expect(r2.tier).toBe("tier2_create_pr");
    expect(r2.prTitle).toBeTruthy();
  });
});
