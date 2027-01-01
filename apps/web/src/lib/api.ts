import type {
  ChangelogSnapshot,
  ClipMediaFormat,
  ClipSourceKind,
  ClipsSnapshot,
  GraphSnapshot,
  Liver,
  LiveStreamsResponse,
  MetricsSnapshot,
  OfficialChannel,
  ResearchOutcome,
  Stream,
  StreamMetrics,
  SubmissionInput,
  SubmissionTriageResult,
  TriageDecision,
  UnofficialClip,
} from "@nijina/schema";

const CLIENT_ID_STORAGE_KEY = "nijina_client_id_v1";
const CLIENT_ID_PATTERN = /^[a-zA-Z0-9_-]{16,80}$/;

let cachedClientId: string | null = null;

function generateClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `brw_${hex}`;
  }
  return `brw_${crypto.randomUUID().replace(/-/g, "")}`;
}

export function getOrCreateClientId(): string {
  if (cachedClientId && CLIENT_ID_PATTERN.test(cachedClientId)) {
    return cachedClientId;
  }

  try {
    const stored = localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (stored && CLIENT_ID_PATTERN.test(stored)) {
      cachedClientId = stored;
      return stored;
    }
  } catch {
    // Ignore storage read errors (e.g. private browsing restrictions)
  }

  const generated = generateClientId();
  cachedClientId = generated;

  try {
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
  } catch {
    // Ignore storage write errors; keep in-memory cache for this session
  }

  return generated;
}

export async function fetchSnapshot(): Promise<GraphSnapshot> {
  try {
    const res = await fetch("/api/snapshot");
    if (res.ok) {
      return (await res.json()) as GraphSnapshot;
    }
  } catch {
    // Fall back to static snapshot asset when /api/snapshot is unavailable or invalid
  }

  const fallbackRes = await fetch("/data/snapshot.json");
  if (!fallbackRes.ok) {
    throw new Error(`Failed to fetch snapshot: ${fallbackRes.status}`);
  }
  return (await fallbackRes.json()) as GraphSnapshot;
}

export type SubmissionResearchStatus =
  | "pending"
  | "verified_tier1"
  | "pr_created_tier2"
  | "discarded";

export interface SubmissionHistoryItem {
  id: string;
  textPreview: string | null;
  sourceUrl: string | null;
  targetLiverIds: string[];
  decision: TriageDecision;
  category: string;
  actionabilityScore: number;
  researchStatus: SubmissionResearchStatus;
  reasonJa: string | null;
  researchSummary: string | null;
  prUrl: string | null;
  createdAt: string;
}

export interface DuplicateSubmissionInfo {
  id?: string;
  decision: TriageDecision;
  researchStatus: SubmissionResearchStatus;
  reasonJa?: string | null;
  prUrl?: string | null;
  createdAt: string;
}

export interface SubmissionSuccessResponse {
  ok: true;
  duplicate?: false;
  submissionId?: string;
  triage: SubmissionTriageResult;
  research: ResearchOutcome;
}

export interface SubmissionDuplicateResponse {
  ok: false;
  duplicate: true;
  duplicateScope: "self" | "global";
  error: string;
  existing?: DuplicateSubmissionInfo;
}

export type SubmissionApiResponse = SubmissionSuccessResponse | SubmissionDuplicateResponse;

export async function submitKnowledgeTip(input: SubmissionInput): Promise<SubmissionApiResponse> {
  const res = await fetch("/api/submissions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Nijina-Client-Id": getOrCreateClientId(),
    },
    body: JSON.stringify(input),
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    duplicate?: boolean;
    duplicateScope?: "self" | "global";
    error?: string;
    existing?: DuplicateSubmissionInfo;
    submissionId?: string;
    triage?: SubmissionTriageResult;
    research?: ResearchOutcome;
  };

  if (res.status === 409 && data.duplicate === true) {
    return {
      ok: false,
      duplicate: true,
      duplicateScope: data.duplicateScope === "self" ? "self" : "global",
      error: data.error ?? "同じ内容の情報提供がすでに送信されています。",
      existing: data.existing,
    };
  }

  if (!res.ok) {
    throw new Error(data.error ?? "送信に失敗しました");
  }

  return {
    ok: true,
    duplicate: false,
    submissionId: data.submissionId,
    triage: data.triage as SubmissionTriageResult,
    research: data.research as ResearchOutcome,
  };
}

export async function fetchMySubmissions(): Promise<SubmissionHistoryItem[]> {
  const res = await fetch("/api/submissions/mine", {
    method: "GET",
    cache: "no-store",
    headers: {
      "X-Nijina-Client-Id": getOrCreateClientId(),
    },
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    submissions?: SubmissionHistoryItem[];
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error ?? `投稿履歴の取得に失敗しました (${res.status})`);
  }

  return data.submissions ?? [];
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}/${m}/${day}`;
}

export function formatDateTimeJst(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function isCrossBranchStream(stream: Stream, liverMap: Map<string, Liver>): boolean {
  const branches = new Set(
    stream.participantIds.map((id) => liverMap.get(id)?.branch).filter(Boolean)
  );
  return branches.size >= 2;
}

export const SCHEDULE_GAME_PRESET_KEY = "nijina_schedule_game_preset";
export const SCHEDULE_TAB_PRESET_KEY = "nijina_schedule_tab_preset";

export type ScheduleTab = "archives" | "clips" | "live" | "birthdays";

export interface ClipsApiResponse {
  version: string;
  source: "d1+snapshot" | "snapshot";
  counts: {
    all: number;
    video: number;
    short: number;
    liverSourced: number;
    officialChannelSourced: number;
  };
  total: number;
  officialChannels: OfficialChannel[];
  items: UnofficialClip[];
}

function filterClipsClientFallback(
  snap: ClipsSnapshot,
  opts: {
    format?: "all" | ClipMediaFormat;
    sourceKind?: "all" | ClipSourceKind;
    liverId?: string;
    sourceVideoId?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }
): ClipsApiResponse {
  let scoped = [...snap.clips].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  if (opts.liverId) {
    scoped = scoped.filter(
      (c) => c.sourceLiverId === opts.liverId || c.participantIds.includes(opts.liverId!)
    );
  }
  if (opts.sourceVideoId) {
    scoped = scoped.filter((c) => c.sourceVideoId === opts.sourceVideoId);
  }
  const counts = {
    all: scoped.length,
    video: scoped.filter((c) => c.mediaFormat === "video").length,
    short: scoped.filter((c) => c.mediaFormat === "short").length,
    liverSourced: scoped.filter((c) => c.sourceChannelKind === "liver").length,
    officialChannelSourced: scoped.filter((c) => c.sourceChannelKind === "official_channel")
      .length,
  };
  let filtered = scoped;
  if (opts.format && opts.format !== "all") {
    filtered = filtered.filter((c) => c.mediaFormat === opts.format);
  }
  if (opts.sourceKind && opts.sourceKind !== "all") {
    filtered = filtered.filter((c) => c.sourceChannelKind === opts.sourceKind);
  }
  if (opts.q && opts.q.trim()) {
    const ql = opts.q.trim().toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.title.toLowerCase().includes(ql) ||
        c.clipChannelName.toLowerCase().includes(ql) ||
        (c.gameTag ?? "").toLowerCase().includes(ql)
    );
  }
  const offset = opts.offset ?? 0;
  const limit = opts.limit ?? 48;
  return {
    version: snap.version,
    source: "snapshot",
    counts,
    total: filtered.length,
    officialChannels: snap.officialChannels,
    items: filtered.slice(offset, offset + limit),
  };
}

export async function fetchClips(params?: {
  format?: "all" | ClipMediaFormat;
  sourceKind?: "all" | ClipSourceKind;
  liverId?: string;
  sourceVideoId?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<ClipsApiResponse | null> {
  const qs = new URLSearchParams();
  if (params?.format && params.format !== "all") qs.set("format", params.format);
  if (params?.sourceKind && params.sourceKind !== "all") qs.set("sourceKind", params.sourceKind);
  if (params?.liverId) qs.set("liverId", params.liverId);
  if (params?.sourceVideoId) qs.set("sourceVideoId", params.sourceVideoId);
  if (params?.q) qs.set("q", params.q);
  if (params?.limit !== undefined) qs.set("limit", String(params.limit));
  if (params?.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();

  try {
    const res = await fetch(`/api/clips${query ? `?${query}` : ""}`);
    if (res.ok) return (await res.json()) as ClipsApiResponse;
  } catch {
    // fall back to static asset
  }

  try {
    const res = await fetch("/data/clips.json");
    if (!res.ok) return null;
    const snap = (await res.json()) as ClipsSnapshot;
    return filterClipsClientFallback(snap, params ?? {});
  } catch {
    return null;
  }
}

export async function fetchLiverClips(
  slug: string,
  limit = 60,
  offset = 0,
  format: "all" | ClipMediaFormat = "all"
): Promise<ClipsApiResponse | null> {
  const qs = new URLSearchParams();
  qs.set("limit", String(limit));
  if (offset > 0) qs.set("offset", String(offset));
  if (format !== "all") qs.set("format", format);
  try {
    const res = await fetch(`/api/livers/${encodeURIComponent(slug)}/clips?${qs.toString()}`);
    if (res.ok) return (await res.json()) as ClipsApiResponse;
  } catch {
    // ignore and return null
  }
  return null;
}

export interface ChangelogApiResponse extends ChangelogSnapshot {
  liveFeed?: {
    d1Streams?: number;
    d1Clips?: number;
    recentStreams: Array<{
      id: string;
      title: string;
      publishedAt: string;
      updatedAt: string;
      mediaFormat: string;
      hostLiverId: string;
    }>;
    recentClips: Array<{
      id: string;
      youtubeVideoId: string;
      title: string;
      mediaFormat: string;
      clipChannelName: string;
      sourceVideoUrl: string;
      publishedAt: string;
      updatedAt: string;
    }>;
  };
}

export async function fetchChangelog(): Promise<ChangelogApiResponse | null> {
  try {
    const res = await fetch("/api/changelog");
    if (res.ok) return (await res.json()) as ChangelogApiResponse;
  } catch {
    // fall back to static asset
  }
  try {
    const res = await fetch("/data/changelog.json");
    if (!res.ok) return null;
    return (await res.json()) as ChangelogApiResponse;
  } catch {
    return null;
  }
}

export async function fetchLiveStreams(opts?: {
  refresh?: boolean;
}): Promise<LiveStreamsResponse | null> {
  const qs = opts?.refresh ? "?refresh=1" : "";
  try {
    const res = await fetch(`/api/live${qs}`, {
      cache: opts?.refresh ? "no-store" : "default",
    });
    if (!res.ok) return null;
    return (await res.json()) as LiveStreamsResponse;
  } catch {
    return null;
  }
}

export function formatLiveElapsed(startAtIso: string, nowMs = Date.now()): string {
  const startMs = Date.parse(startAtIso);
  if (!Number.isFinite(startMs)) return "配信中";
  const diffMin = Math.floor((nowMs - startMs) / 60_000);
  if (diffMin < 1) return "開始したばかり";
  if (diffMin < 60) return `${diffMin}分配信中`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins > 0 ? `${hours}時間${mins}分配信中` : `${hours}時間配信中`;
}

export function formatUpcomingCountdown(startAtIso: string, nowMs = Date.now()): string {
  const startMs = Date.parse(startAtIso);
  if (!Number.isFinite(startMs)) return "予定";
  const diffMin = Math.ceil((startMs - nowMs) / 60_000);
  if (diffMin <= 0) return "まもなく開始";
  if (diffMin < 60) return `あと${diffMin}分`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `あと${days}日`;
  }
  return mins > 0 ? `あと${hours}時間${mins}分` : `あと${hours}時間`;
}

export async function fetchMetrics(liverId?: string): Promise<MetricsSnapshot | null> {
  const qs = liverId ? `?liverId=${encodeURIComponent(liverId)}` : "";
  try {
    const res = await fetch(`/api/metrics${qs}`);
    if (res.ok) return (await res.json()) as MetricsSnapshot;
  } catch {
    // fall back to static asset
  }
  try {
    const res = await fetch("/data/metrics.json");
    if (!res.ok) return null;
    return (await res.json()) as MetricsSnapshot;
  } catch {
    return null;
  }
}

export async function fetchStreamMetrics(
  streamId: string
): Promise<{ metrics: StreamMetrics | null; fxRatesBaseJpy: Record<string, number> } | null> {
  try {
    const res = await fetch(`/api/streams/${encodeURIComponent(streamId)}/metrics`);
    if (res.ok) {
      return (await res.json()) as {
        metrics: StreamMetrics | null;
        fxRatesBaseJpy: Record<string, number>;
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export async function fetchStreamClips(streamId: string): Promise<ClipsApiResponse | null> {
  try {
    const res = await fetch(`/api/streams/${encodeURIComponent(streamId)}/clips`);
    if (res.ok) return (await res.json()) as ClipsApiResponse;
  } catch {
    // ignore and return null
  }
  return null;
}

export interface LiverMediaResponse {
  liverId: string;
  slug: string;
  source: "d1+snapshot" | "snapshot";
  counts: {
    all: number;
    stream: number;
    video: number;
    short: number;
    host: number;
    guest: number;
    collab: number;
  };
  total: number;
  items: Stream[];
}

export async function fetchLiverMedia(slug: string): Promise<LiverMediaResponse | null> {
  try {
    const res = await fetch(`/api/livers/${encodeURIComponent(slug)}/media?limit=300`);
    if (!res.ok) return null;
    return (await res.json()) as LiverMediaResponse;
  } catch {
    return null;
  }
}

/** Navigate to /schedule pre-selected to a specific tab via sessionStorage. */
export function navigateToScheduleTab(tab: ScheduleTab, onNavigate: (path: string) => void): void {
  try {
    sessionStorage.setItem(SCHEDULE_TAB_PRESET_KEY, tab);
  } catch {
    // Ignore storage access errors (e.g. private browsing restrictions)
  }
  onNavigate("/schedule");
}

/** Navigate to /schedule pre-filtered by a specific game tag via sessionStorage. */
export function navigateToScheduleGame(tag: string, onNavigate: (path: string) => void): void {
  try {
    sessionStorage.setItem(SCHEDULE_TAB_PRESET_KEY, "archives");
    sessionStorage.setItem(SCHEDULE_GAME_PRESET_KEY, tag);
  } catch {
    // Ignore storage access errors (e.g. private browsing restrictions)
  }
  onNavigate("/schedule");
}
