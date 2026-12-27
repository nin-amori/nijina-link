import type {
  GraphSnapshot,
  Liver,
  ResearchOutcome,
  Stream,
  SubmissionInput,
  SubmissionTriageResult,
} from "@nijina/schema";

export type Lang = "ja" | "en";

export function displayName(liver: { nameJa: string; nameEn: string }, lang: Lang): string {
  return lang === "ja" ? liver.nameJa : liver.nameEn;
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

export interface SubmissionApiResponse {
  ok: boolean;
  triage: SubmissionTriageResult;
  research: ResearchOutcome;
}

export async function submitKnowledgeTip(input: SubmissionInput): Promise<SubmissionApiResponse> {
  const res = await fetch("/api/submissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as Partial<SubmissionApiResponse> & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? "送信に失敗しました");
  }
  return data as SubmissionApiResponse;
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
