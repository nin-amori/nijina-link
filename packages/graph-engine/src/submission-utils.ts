export const CLIENT_ID_PATTERN = /^[a-zA-Z0-9_-]{16,80}$/;

const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const TRACKING_QUERY_PARAMS = new Set(["si", "feature", "pp"]);
const GITHUB_PR_URL_PATTERN = /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/(\d+)(?:[/?#].*)?$/;

export function extractGitHubPrNumber(prUrl: string | null | undefined): number | null {
  if (!prUrl) return null;
  const match = prUrl.trim().match(GITHUB_PR_URL_PATTERN);
  if (!match) return null;
  const prNumber = Number.parseInt(match[1], 10);
  return Number.isSafeInteger(prNumber) && prNumber > 0 ? prNumber : null;
}

export function resolveResearchStatusFromPrState(
  prState: string | null | undefined
): "verified_tier1" | "discarded" | null {
  if (!prState) return null;
  const normalized = prState.trim().toUpperCase();
  if (normalized === "MERGED") return "verified_tier1";
  if (normalized === "CLOSED") return "discarded";
  return null;
}

export function isValidClientId(id: string | null | undefined): id is string {
  return typeof id === "string" && CLIENT_ID_PATTERN.test(id);
}

export function normalizeSubmissionText(text: string): string {
  return text.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function normalizeSubmissionUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed.toLowerCase();
  }

  const host = parsed.hostname.toLowerCase();
  parsed.hostname = host;

  // Canonicalize YouTube video URLs to https://www.youtube.com/watch?v=<11-char-id>
  let youtubeVideoId: string | null = null;
  if (host === "youtu.be") {
    const seg = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    if (YOUTUBE_VIDEO_ID_PATTERN.test(seg)) {
      youtubeVideoId = seg;
    }
  } else if (host === "youtube.com" || host === "www.youtube.com" || host === "m.youtube.com") {
    if (parsed.pathname === "/watch" || parsed.pathname === "/watch/") {
      const v = parsed.searchParams.get("v") ?? "";
      if (YOUTUBE_VIDEO_ID_PATTERN.test(v)) {
        youtubeVideoId = v;
      }
    } else {
      const match = parsed.pathname.match(/^\/(?:shorts|live)\/([^/?#]+)/);
      if (match && YOUTUBE_VIDEO_ID_PATTERN.test(match[1])) {
        youtubeVideoId = match[1];
      }
    }
  }

  if (youtubeVideoId) {
    return `https://www.youtube.com/watch?v=${youtubeVideoId}`;
  }

  // Strip tracking query parameters
  for (const key of Array.from(parsed.searchParams.keys())) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith("utm_") || TRACKING_QUERY_PARAMS.has(lowerKey)) {
      parsed.searchParams.delete(key);
    }
  }

  // Strip trailing slash on non-root paths
  if (parsed.pathname.length > 1) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, "");
  }

  return parsed.toString();
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashClientId(clientId: string): Promise<string> {
  return sha256Hex(`nijina-client-v1:${clientId}`);
}

export async function computeSubmissionHashes(
  text: string,
  sourceUrl?: string | null
): Promise<{ contentHash: string; urlHash: string | null; normalizedUrl: string }> {
  const normalizedText = normalizeSubmissionText(text);
  const normalizedUrl = normalizeSubmissionUrl(sourceUrl);
  const contentHash = await sha256Hex(`${normalizedText}|||${normalizedUrl}`);
  const urlHash = normalizedUrl ? await sha256Hex(`url:${normalizedUrl}`) : null;
  return { contentHash, urlHash, normalizedUrl };
}
