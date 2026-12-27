import type { Liver } from "@nijina/schema";

const MEMBERS_ONLY_PATTERNS = [
  /メン限/,
  /メンバー限定/,
  /メンバーシップ限定/,
  /member[- ]?only/i,
  /members[- ]?only/i,
  /membership[- ]?only/i,
  /ファンクラブ限定/,
  /FC限定/,
];

export function isMembersOnlyText(text: string): boolean {
  return MEMBERS_ONLY_PATTERNS.some((pattern) => pattern.test(text));
}

export interface RawStreamMetadata {
  title: string;
  description: string;
  hostLiverId: string;
  isMembersOnly?: boolean;
}

export interface ExtractionResult {
  excluded: boolean;
  reason?: string;
  participantIds: string[];
  matchedBy: Record<string, string[]>;
}

function normalize(input: string): string {
  return input.toLowerCase().replace(/\s+/g, " ").trim();
}

export function extractCollaborators(
  stream: RawStreamMetadata,
  livers: Liver[]
): ExtractionResult {
  const combined = `${stream.title}\n${stream.description}`;

  if (stream.isMembersOnly || isMembersOnlyText(combined)) {
    return {
      excluded: true,
      reason: "members_only_excluded",
      participantIds: [],
      matchedBy: {},
    };
  }

  const normalized = normalize(combined);
  const participants = new Set<string>([stream.hostLiverId]);
  const matchedBy: Record<string, string[]> = {};

  for (const liver of livers) {
    if (liver.id === stream.hostLiverId) continue;

    const reasons: string[] = [];

    if (combined.includes(liver.youtubeChannelId)) {
      reasons.push("youtube_channel_id");
    }
    if (liver.xHandle && normalized.includes(`@${liver.xHandle.toLowerCase()}`)) {
      reasons.push("x_handle");
    }

    const candidates = [liver.nameJa, liver.nameEn, ...liver.aliases];
    for (const candidate of candidates) {
      const c = normalize(candidate);
      if (c.length < 2) continue;

      if (/^[a-z0-9 ._-]+$/.test(c)) {
        const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
        if (re.test(normalized)) {
          reasons.push(`name:${candidate}`);
          break;
        }
      } else if (normalized.includes(c)) {
        reasons.push(`name:${candidate}`);
        break;
      }
    }

    if (reasons.length > 0) {
      participants.add(liver.id);
      matchedBy[liver.id] = reasons;
    }
  }

  return {
    excluded: false,
    participantIds: Array.from(participants),
    matchedBy,
  };
}
