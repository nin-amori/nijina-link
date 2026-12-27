import type { Liver, Stream } from "@nijina/schema";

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

export function inferStreamType(
  title: string,
  participantCount: number,
  fallback?: string
): Stream["streamType"] {
  if (/歌枠|歌ってみた|mv|cover|music|弾き語り|karaoke|sing/i.test(title)) return "music";
  if (/誕生日|birthday|周年|anniversary|記念|3d/i.test(title)) return "anniversary";
  if (/大会|甲子園|gta|杯|fest|祭り/i.test(title)) return "event";
  if (participantCount >= 2) return "collab";
  if (
    fallback === "music" ||
    fallback === "anniversary" ||
    fallback === "event" ||
    fallback === "collab"
  ) {
    return fallback;
  }
  return "live";
}

const GAME_TAG_RULES: Array<[RegExp, string]> = [
  [/minecraft|マイクラ/i, "Minecraft"],
  [/apex/i, "APEX Legends"],
  [/valorant|ヴァロ/i, "VALORANT"],
  [/gta|ストグラ/i, "GTA V"],
  [/マリカ|mario kart/i, "Mario Kart"],
  [/スト6|スト６|street fighter/i, "Street Fighter 6"],
  [/雀魂|麻雀/i, "雀魂"],
  [/パワプロ|栄冠ナイン/i, "パワプロ"],
  [/スプラ|splatoon/i, "Splatoon"],
  [/ポケモン|pok[eé]mon/i, "ポケモン"],
  [/\bark\b|にじark/i, "ARK"],
  [/モンハン|monster hunter|ワイルズ|mhwilds/i, "Monster Hunter"],
  [/league of legends|\blol\b/i, "League of Legends"],
  [/overwatch|オーバーウォッチ|\bow2\b/i, "Overwatch"],
  [/マスターデュエル|遊戯王|master duel/i, "遊戯王マスターデュエル"],
  [/dead by daylight|\bdbd\b/i, "Dead by Daylight"],
  [/among us|アモアス/i, "Among Us"],
  [/trpg|クトゥルフ|coc/i, "TRPG"],
  [/elden ring|エルデンリング/i, "Elden Ring"],
  [/スマブラ|smash bros/i, "スマブラ"],
];

export function inferGameTag(text: string, existing?: string | null): string | undefined {
  if (existing && existing.trim().length > 0) return existing.trim();
  for (const [re, tag] of GAME_TAG_RULES) {
    if (re.test(text)) return tag;
  }
  return undefined;
}
