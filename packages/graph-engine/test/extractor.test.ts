import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { extractCollaborators } from "../src/extractor.js";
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
});
