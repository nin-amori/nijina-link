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

const URL_RE = /https?:\/\/\S+/gi;
const ASCII_NAME_RE = /^[a-z0-9 ._-]+$/;
const KATAKANA_ONLY_RE = /^[\u30A0-\u30FFー]+$/;
const HIRAGANA_PURE_RE = /^[\u3040-\u309F]+$/;
const KATAKANA_CHAR_CLASS = "[\\u30A0-\\u30FFー]";
const HIRA_OR_KANJI_CHAR_CLASS = "[\\u3040-\\u309F\\u4E00-\\u9FFF々ー]";
const JAPANESE_HONORIFICS = "さん|ちゃん|くん|様|先輩|先生|氏";

// Generic nouns or common words that remain searchable as aliases but cause
// high false-positive rates in automated stream collaborator extraction.
const GENERIC_COLLAB_ALIAS_SKIP = new Set([
  "魔王",
  "探偵",
  "王子",
  "女神",
  "教授",
  "イブ",
  "ver",
  "ex",
  "air",
  "ray",
  "petit",
  "pog",
]);

function normalize(input: string): string {
  return input.toLowerCase().replace(/\s+/g, " ").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildAmbiguousAliasSet(livers: Liver[]): Set<string> {
  const counts = new Map<string, number>();
  for (const liver of livers) {
    const uniqueCandidates = new Set(
      [liver.nameJa, liver.nameEn, ...liver.aliases]
        .map((s) => normalize(s))
        .filter((s) => s.length >= 2)
    );
    for (const c of uniqueCandidates) {
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  }
  const ambiguous = new Set<string>();
  for (const [c, count] of counts.entries()) {
    if (count > 1) ambiguous.add(c);
  }
  return ambiguous;
}

function matchesCandidateName(
  rawNoUrl: string,
  normalizedNoUrl: string,
  rawCandidate: string
): boolean {
  const trimmed = rawCandidate.trim();
  const c = normalize(trimmed);
  if (c.length < 2 || GENERIC_COLLAB_ALIAS_SKIP.has(c)) return false;

  if (ASCII_NAME_RE.test(c)) {
    if (c.length <= 3) {
      const re = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegExp(trimmed)}([^a-zA-Z0-9]|$)`);
      return re.test(rawNoUrl);
    }
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(c)}([^a-z0-9]|$)`, "i");
    return re.test(normalizedNoUrl);
  }

  if (KATAKANA_ONLY_RE.test(c) && c.length <= 3) {
    const re = new RegExp(`(?<!${KATAKANA_CHAR_CLASS})${escapeRegExp(c)}(?!${KATAKANA_CHAR_CLASS})`);
    return re.test(normalizedNoUrl);
  }

  if (HIRAGANA_PURE_RE.test(c) && c.length <= 4) {
    const re = new RegExp(
      `(?<!${HIRA_OR_KANJI_CHAR_CLASS})${escapeRegExp(c)}(?:(?!${HIRA_OR_KANJI_CHAR_CLASS})|(?=${JAPANESE_HONORIFICS}))`
    );
    return re.test(normalizedNoUrl);
  }

  return normalizedNoUrl.includes(c);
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
  const rawNoUrl = combined.replace(URL_RE, " ").replace(/\s+/g, " ").trim();
  const normalizedNoUrl = rawNoUrl.toLowerCase();
  const ambiguousAliases = buildAmbiguousAliasSet(livers);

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
      if (ambiguousAliases.has(c)) continue;
      if (matchesCandidateName(rawNoUrl, normalizedNoUrl, candidate)) {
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
