import { describe, expect, it } from "vitest";
import {
  computeSubmissionHashes,
  extractGitHubPrNumber,
  hashClientId,
  isValidClientId,
  normalizeSubmissionText,
  normalizeSubmissionUrl,
  resolveResearchStatusFromPrState,
  sha256Hex,
} from "../src/submission-utils.js";

describe("submission-utils", () => {
  describe("isValidClientId", () => {
    it("accepts valid alphanumeric, underscore, and hyphen IDs between 16 and 80 chars", () => {
      expect(isValidClientId("a".repeat(16))).toBe(true);
      expect(isValidClientId("client_1234-5678_abcdEFGH")).toBe(true);
      expect(isValidClientId("x".repeat(80))).toBe(true);
    });

    it("rejects empty, short, overly long, or invalid-character IDs", () => {
      expect(isValidClientId(undefined)).toBe(false);
      expect(isValidClientId(null)).toBe(false);
      expect(isValidClientId("")).toBe(false);
      expect(isValidClientId("a".repeat(15))).toBe(false);
      expect(isValidClientId("a".repeat(81))).toBe(false);
      expect(isValidClientId("invalid id with spaces!")).toBe(false);
      expect(isValidClientId("bad/chars:in;client-id")).toBe(false);
    });
  });

  describe("normalizeSubmissionText", () => {
    it("applies NFKC normalization, trims, collapses whitespace, and lowercases", () => {
      expect(normalizeSubmissionText("  Ｈｅｌｌｏ   Ｗｏｒｌｄ\n\tテスト　１２３  ")).toBe(
        "hello world テスト 123"
      );
    });
  });

  describe("normalizeSubmissionUrl", () => {
    const vid = "dQw4w9WgXcQ";
    const canonical = `https://www.youtube.com/watch?v=${vid}`;

    it("returns empty string for empty or nullish inputs", () => {
      expect(normalizeSubmissionUrl(null)).toBe("");
      expect(normalizeSubmissionUrl(undefined)).toBe("");
      expect(normalizeSubmissionUrl("   ")).toBe("");
    });

    it("canonicalizes YouTube URL variants to www.youtube.com/watch?v=<id>", () => {
      expect(normalizeSubmissionUrl(`https://youtu.be/${vid}?si=abc123`)).toBe(canonical);
      expect(normalizeSubmissionUrl(`https://youtube.com/shorts/${vid}?feature=share`)).toBe(canonical);
      expect(normalizeSubmissionUrl(`https://www.youtube.com/shorts/${vid}/?si=xyz`)).toBe(canonical);
      expect(normalizeSubmissionUrl(`https://youtube.com/live/${vid}?pp=ygU`)).toBe(canonical);
      expect(normalizeSubmissionUrl(`https://m.youtube.com/watch?v=${vid}&utm_source=x`)).toBe(canonical);
      expect(normalizeSubmissionUrl(`https://www.youtube.com/watch?v=${vid}&t=42s`)).toBe(canonical);
    });

    it("strips tracking query parameters and trailing slashes on non-root paths", () => {
      expect(
        normalizeSubmissionUrl(
          "https://EXAMPLE.com/path/to/page/?utm_source=twitter&utm_medium=social&si=foo&feature=bar&pp=baz&keep=1"
        )
      ).toBe("https://example.com/path/to/page?keep=1");
    });

    it("keeps root path intact and falls back to trimmed lowercase for non-URL strings", () => {
      expect(normalizeSubmissionUrl("https://Example.COM/")).toBe("https://example.com/");
      expect(normalizeSubmissionUrl("  Not-A-Valid-URL  ")).toBe("not-a-valid-url");
    });
  });

  describe("hashClientId & computeSubmissionHashes", () => {
    it("produces deterministic prefixed SHA-256 hash for client IDs", async () => {
      const id = "client_1234567890_abcdef";
      const h1 = await hashClientId(id);
      const h2 = await hashClientId(id);
      const rawHash = await sha256Hex(id);
      expect(h1).toBe(h2);
      expect(h1).toMatch(/^[a-f0-9]{64}$/);
      expect(h1).not.toBe(rawHash);
    });

    it("produces identical urlHash and contentHash for equivalent YouTube URLs and text", async () => {
      const a = await computeSubmissionHashes(
        "  甲斐田晴 と ペトラ の 初コラボ  ",
        "https://youtu.be/dQw4w9WgXcQ?si=sharetoken"
      );
      const b = await computeSubmissionHashes(
        "甲斐田晴 と ペトラ の 初コラボ",
        "https://m.youtube.com/watch?v=dQw4w9WgXcQ&utm_source=share"
      );
      expect(a.normalizedUrl).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
      expect(a.urlHash).toBe(b.urlHash);
      expect(a.contentHash).toBe(b.contentHash);
      expect(a.urlHash).toMatch(/^[a-f0-9]{64}$/);
    });

    it("returns null urlHash when sourceUrl is empty", async () => {
      const result = await computeSubmissionHashes("コラボ情報のメモ", "");
      expect(result.normalizedUrl).toBe("");
      expect(result.urlHash).toBeNull();
      expect(result.contentHash).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  describe("extractGitHubPrNumber", () => {
    it("extracts positive integer PR numbers from valid GitHub PR URLs", () => {
      expect(extractGitHubPrNumber("https://github.com/owner/repo/pull/42")).toBe(42);
      expect(extractGitHubPrNumber("  https://github.com/org-name/my.repo/pull/1234  ")).toBe(1234);
    });

    it("handles trailing slashes, query parameters, and hash fragments", () => {
      expect(extractGitHubPrNumber("https://github.com/owner/repo/pull/7/")).toBe(7);
      expect(extractGitHubPrNumber("https://github.com/owner/repo/pull/8/files")).toBe(8);
      expect(extractGitHubPrNumber("https://github.com/owner/repo/pull/9?tab=checks")).toBe(9);
      expect(extractGitHubPrNumber("https://github.com/owner/repo/pull/10#issuecomment-1")).toBe(10);
    });

    it("returns null for non-PR GitHub URLs, non-GitHub URLs, zero, and empty/nullish inputs", () => {
      expect(extractGitHubPrNumber("https://github.com/owner/repo/issues/42")).toBeNull();
      expect(extractGitHubPrNumber("https://github.com/owner/repo/pulls")).toBeNull();
      expect(extractGitHubPrNumber("https://github.com/owner/repo/pull/0")).toBeNull();
      expect(extractGitHubPrNumber("https://github.com/owner/repo/pull/abc")).toBeNull();
      expect(extractGitHubPrNumber("https://gitlab.com/owner/repo/pull/42")).toBeNull();
      expect(extractGitHubPrNumber("http://github.com/owner/repo/pull/42")).toBeNull();
      expect(extractGitHubPrNumber("")).toBeNull();
      expect(extractGitHubPrNumber("   ")).toBeNull();
      expect(extractGitHubPrNumber(null)).toBeNull();
      expect(extractGitHubPrNumber(undefined)).toBeNull();
    });
  });

  describe("resolveResearchStatusFromPrState", () => {
    it("maps MERGED to verified_tier1 and CLOSED to discarded case-insensitively", () => {
      expect(resolveResearchStatusFromPrState("MERGED")).toBe("verified_tier1");
      expect(resolveResearchStatusFromPrState("  merged  ")).toBe("verified_tier1");
      expect(resolveResearchStatusFromPrState("CLOSED")).toBe("discarded");
      expect(resolveResearchStatusFromPrState(" closed\n")).toBe("discarded");
    });

    it("returns null for OPEN, empty, nullish, and unknown states", () => {
      expect(resolveResearchStatusFromPrState("OPEN")).toBeNull();
      expect(resolveResearchStatusFromPrState("open")).toBeNull();
      expect(resolveResearchStatusFromPrState("DRAFT")).toBeNull();
      expect(resolveResearchStatusFromPrState("")).toBeNull();
      expect(resolveResearchStatusFromPrState("   ")).toBeNull();
      expect(resolveResearchStatusFromPrState(null)).toBeNull();
      expect(resolveResearchStatusFromPrState(undefined)).toBeNull();
    });
  });
});
