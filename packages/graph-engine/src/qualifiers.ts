import type {
  RelationQualifier,
  RelationQualifierKind,
  RelationScale,
} from "@nijina/schema";

export interface RelationQualifierKindMeta {
  kind: RelationQualifierKind;
  labelJa: string;
  labelEn: string;
  defaultScale: RelationScale;
  accentHex: string;
  badgeClass: string;
}

export const RELATION_QUALIFIER_META: Record<
  RelationQualifierKind,
  RelationQualifierKindMeta
> = {
  same_unit: {
    kind: "same_unit",
    labelJa: "同ユニット",
    labelEn: "Same Unit",
    defaultScale: "major",
    accentHex: "#4F46E5",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-800",
  },
  same_wave: {
    kind: "same_wave",
    labelJa: "同期",
    labelEn: "Same Wave",
    defaultScale: "major",
    accentHex: "#0284C7",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
  },
  same_event: {
    kind: "same_event",
    labelJa: "同企画",
    labelEn: "Same Event",
    defaultScale: "medium",
    accentHex: "#D97706",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  respect: {
    kind: "respect",
    labelJa: "尊敬・憧れ",
    labelEn: "Respect",
    defaultScale: "medium",
    accentHex: "#E11D48",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
  },
  same_show: {
    kind: "same_show",
    labelJa: "番組一緒",
    labelEn: "Co-host Show",
    defaultScale: "major",
    accentHex: "#7C3AED",
    badgeClass: "border-violet-200 bg-violet-50 text-violet-800",
  },
  game_team: {
    kind: "game_team",
    labelJa: "同じゲームチーム",
    labelEn: "Game Team",
    defaultScale: "medium",
    accentHex: "#059669",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  tournament_team: {
    kind: "tournament_team",
    labelJa: "大会チーム",
    labelEn: "Tournament Team",
    defaultScale: "major",
    accentHex: "#EA580C",
    badgeClass: "border-orange-200 bg-orange-50 text-orange-800",
  },
  shared_hobby: {
    kind: "shared_hobby",
    labelJa: "同じ趣味",
    labelEn: "Shared Hobby",
    defaultScale: "minor",
    accentHex: "#0D9488",
    badgeClass: "border-teal-200 bg-teal-50 text-teal-800",
  },
  mentor_junior: {
    kind: "mentor_junior",
    labelJa: "先輩・後輩",
    labelEn: "Mentor / Junior",
    defaultScale: "medium",
    accentHex: "#2563EB",
    badgeClass: "border-blue-200 bg-blue-50 text-blue-800",
  },
  combo_nickname: {
    kind: "combo_nickname",
    labelJa: "コンビ愛称",
    labelEn: "Combo",
    defaultScale: "medium",
    accentHex: "#DB2777",
    badgeClass: "border-pink-200 bg-pink-50 text-pink-800",
  },
  music_partner: {
    kind: "music_partner",
    labelJa: "音楽パートナー",
    labelEn: "Music Partner",
    defaultScale: "medium",
    accentHex: "#9333EA",
    badgeClass: "border-purple-200 bg-purple-50 text-purple-800",
  },
  language_bridge: {
    kind: "language_bridge",
    labelJa: "越境の架け橋",
    labelEn: "Cross-Branch Bridge",
    defaultScale: "minor",
    accentHex: "#0891B2",
    badgeClass: "border-cyan-200 bg-cyan-50 text-cyan-800",
  },
  other: {
    kind: "other",
    labelJa: "その他関係",
    labelEn: "Relation",
    defaultScale: "minor",
    accentHex: "#475569",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
};

export const RELATION_SCALE_META: Record<
  RelationScale,
  { scale: RelationScale; labelJa: string; labelEn: string; order: number; pillClass: string }
> = {
  major: {
    scale: "major",
    labelJa: "大",
    labelEn: "Major",
    order: 0,
    pillClass: "bg-slate-900 text-white",
  },
  medium: {
    scale: "medium",
    labelJa: "中",
    labelEn: "Medium",
    order: 1,
    pillClass: "bg-slate-600 text-white",
  },
  minor: {
    scale: "minor",
    labelJa: "小",
    labelEn: "Minor",
    order: 2,
    pillClass: "bg-slate-200 text-slate-700",
  },
};

export function sortQualifiers(qualifiers: RelationQualifier[]): RelationQualifier[] {
  return [...qualifiers].sort((a, b) => {
    const scaleDiff = RELATION_SCALE_META[a.scale].order - RELATION_SCALE_META[b.scale].order;
    if (scaleDiff !== 0) return scaleDiff;
    if (a.autoDerived !== b.autoDerived) return a.autoDerived ? 1 : -1;
    if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function getQualifierScaleWeight(scale: RelationScale): number {
  if (scale === "major") return 1.2;
  if (scale === "medium") return 0.8;
  return 0.4;
}
