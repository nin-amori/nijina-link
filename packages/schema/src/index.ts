import { z } from "zod";

export const BranchSchema = z.enum(["JP", "EN", "ex-ID", "ex-KR"]);
export type Branch = z.infer<typeof BranchSchema>;

export const LiverStatusSchema = z.enum(["active", "graduated"]);
export type LiverStatus = z.infer<typeof LiverStatusSchema>;

export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
export const IsoDateTimeSchema = z.string().datetime({ offset: true });
export const BirthdaySchema = z.string().regex(/^\d{2}-\d{2}$/, "Expected MM-DD");

export const LiverSchema = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  nameJa: z.string().min(1),
  nameEn: z.string().min(1),
  aliases: z.array(z.string().min(1)).default([]),
  branch: BranchSchema,
  status: LiverStatusSchema,
  debutDate: IsoDateSchema,
  graduatedDate: IsoDateSchema.optional(),
  birthday: BirthdaySchema,
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  oshiMark: z.string().min(1),
  youtubeChannelId: z.string().min(1),
  avatarUrl: z.string().url().optional(),
  xHandle: z.string().optional(),
  waveId: z.string().optional(),
  unitIds: z.array(z.string()).default([]),
  summaryJa: z.string().default(""),
  summaryEn: z.string().default(""),
});
export type Liver = z.infer<typeof LiverSchema>;

export const GroupKindSchema = z.enum(["wave", "official_unit", "unofficial_combo"]);
export type GroupKind = z.infer<typeof GroupKindSchema>;

export const GroupSchema = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  nameJa: z.string().min(1),
  nameEn: z.string().min(1),
  kind: GroupKindSchema,
  branch: BranchSchema.or(z.literal("CROSS")),
  memberIds: z.array(z.string()).min(2),
  formedDate: IsoDateSchema.optional(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#38BDF8"),
  descriptionJa: z.string().default(""),
  descriptionEn: z.string().default(""),
});
export type Group = z.infer<typeof GroupSchema>;

export const EventSchema = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  nameJa: z.string().min(1),
  nameEn: z.string().min(1),
  startDate: IsoDateSchema,
  endDate: IsoDateSchema.optional(),
  participantIds: z.array(z.string()).default([]),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#8B5CF6"),
  descriptionJa: z.string().default(""),
  descriptionEn: z.string().default(""),
});
export type NijinaEvent = z.infer<typeof EventSchema>;

export const StreamStatusSchema = z.enum(["live", "upcoming", "archive", "unavailable"]);
export type StreamStatus = z.infer<typeof StreamStatusSchema>;

export const StreamTypeSchema = z.enum(["live", "collab", "music", "event", "anniversary"]);
export type StreamType = z.infer<typeof StreamTypeSchema>;

export const MediaFormatSchema = z.enum(["video", "short", "stream"]);
export type MediaFormat = z.infer<typeof MediaFormatSchema>;

export const StreamSchema = z.object({
  id: z.string().min(1),
  youtubeVideoId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().default(""),
  hostLiverId: z.string().min(1),
  participantIds: z.array(z.string()).min(1),
  publishedAt: IsoDateTimeSchema,
  scheduledAt: IsoDateTimeSchema.optional(),
  status: StreamStatusSchema,
  streamType: StreamTypeSchema,
  mediaFormat: MediaFormatSchema.optional(),
  gameTag: z.string().optional(),
  eventId: z.string().optional(),
  isMembersOnly: z.literal(false),
  addedVia: z.enum(["master", "auto_sync", "community_loop_c"]).default("auto_sync"),
});
export type Stream = z.infer<typeof StreamSchema>;

export const EdgeKindSchema = z.enum(["collab", "wave", "unit", "music", "event", "relation"]);
export type EdgeKind = z.infer<typeof EdgeKindSchema>;

export const RelationQualifierKindSchema = z.enum([
  "same_unit",
  "same_wave",
  "same_event",
  "respect",
  "same_show",
  "game_team",
  "tournament_team",
  "shared_hobby",
  "mentor_junior",
  "combo_nickname",
  "music_partner",
  "language_bridge",
  "other",
]);
export type RelationQualifierKind = z.infer<typeof RelationQualifierKindSchema>;

export const RelationScaleSchema = z.enum(["major", "medium", "minor"]);
export type RelationScale = z.infer<typeof RelationScaleSchema>;

export const RelationQualifierSchema = z.object({
  id: z.string().min(1),
  fromLiverId: z.string().min(1),
  toLiverId: z.string().min(1),
  directed: z.boolean().default(false),
  kind: RelationQualifierKindSchema,
  scale: RelationScaleSchema.default("medium"),
  labelJa: z.string().min(1),
  labelEn: z.string().min(1),
  detailJa: z.string().default(""),
  detailEn: z.string().default(""),
  sourceUrl: z.string().url().optional(),
  autoDerived: z.boolean().default(false),
  addedVia: z.enum(["master", "auto_derived", "community_loop_c"]).default("master"),
});
export type RelationQualifier = z.infer<typeof RelationQualifierSchema>;

export const GraphNodeSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameJa: z.string(),
  nameEn: z.string(),
  branch: BranchSchema,
  status: LiverStatusSchema,
  colorHex: z.string(),
  oshiMark: z.string(),
  avatarUrl: z.string().url().optional(),
  x: z.number(),
  y: z.number(),
  degree: z.number(),
  collabCount: z.number(),
  crossBranchCount: z.number(),
  waveId: z.string().optional(),
  unitIds: z.array(z.string()),
});
export type GraphNode = z.infer<typeof GraphNodeSchema>;

export const GraphEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  kinds: z.array(EdgeKindSchema),
  weight: z.number(),
  collabCount: z.number(),
  musicCount: z.number(),
  firstCollabAt: z.string().optional(),
  lastCollabAt: z.string().optional(),
  isCrossBranch: z.boolean(),
  streamIds: z.array(z.string()),
  sharedGroupIds: z.array(z.string()),
  sharedEventIds: z.array(z.string()),
  qualifiers: z.array(RelationQualifierSchema).default([]),
});
export type GraphEdge = z.infer<typeof GraphEdgeSchema>;

export const InsightKindSchema = z.enum([
  "first_collab",
  "long_time_reunion",
  "trending_topic",
  "upcoming_milestone",
  "community_update",
]);
export type InsightKind = z.infer<typeof InsightKindSchema>;

export const InsightSchema = z.object({
  id: z.string(),
  kind: InsightKindSchema,
  titleJa: z.string(),
  titleEn: z.string(),
  bodyJa: z.string(),
  bodyEn: z.string(),
  liverIds: z.array(z.string()).default([]),
  streamId: z.string().optional(),
  occurredAt: z.string(),
  badge: z.string(),
  accentHex: z.string().default("#38BDF8"),
});
export type Insight = z.infer<typeof InsightSchema>;

export const GraphSnapshotSchema = z.object({
  version: z.string(),
  generatedAt: IsoDateTimeSchema,
  referenceDate: IsoDateSchema,
  stats: z.object({
    totalLivers: z.number(),
    activeLivers: z.number(),
    graduatedLivers: z.number(),
    jpLivers: z.number(),
    enLivers: z.number(),
    totalStreams: z.number(),
    totalEdges: z.number(),
    crossBranchEdges: z.number(),
  }),
  livers: z.array(LiverSchema),
  groups: z.array(GroupSchema),
  events: z.array(EventSchema),
  streams: z.array(StreamSchema),
  nodes: z.array(GraphNodeSchema),
  edges: z.array(GraphEdgeSchema),
  insights: z.array(InsightSchema),
});
export type GraphSnapshot = z.infer<typeof GraphSnapshotSchema>;

// Loop C: Submission & Gemini Decisions API Triage
export const SubmissionCategorySchema = z.enum([
  "new_relation_or_combo",
  "missing_collab",
  "liver_alias_or_profile",
  "event_or_unit",
  "recommended_stream",
  "other",
]);
export type SubmissionCategory = z.infer<typeof SubmissionCategorySchema>;

export const SubmissionInputSchema = z.object({
  text: z.string().trim().min(5, "5文字以上で入力してください").max(1000, "1000文字以内で入力してください"),
  sourceUrl: z
    .string()
    .trim()
    .url("有効なURLを入力してください")
    .refine((u) => u.startsWith("https://") || u.startsWith("http://"), "http/https URLのみ対応しています")
    .optional()
    .or(z.literal("")),
  targetLiverIds: z.array(z.string()).max(10).default([]),
});
export type SubmissionInput = z.infer<typeof SubmissionInputSchema>;

export const TriageDecisionSchema = z.enum(["approve_for_research", "hold", "reject"]);
export type TriageDecision = z.infer<typeof TriageDecisionSchema>;

export const SubmissionResearchStatusSchema = z.enum([
  "pending",
  "verified_tier1",
  "pr_created_tier2",
  "discarded",
]);
export type SubmissionResearchStatus = z.infer<typeof SubmissionResearchStatusSchema>;

export const SubmissionHistoryItemSchema = z.object({
  id: z.string(),
  textPreview: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  targetLiverIds: z.array(z.string()).default([]),
  decision: TriageDecisionSchema,
  category: SubmissionCategorySchema,
  actionabilityScore: z.number(),
  researchStatus: SubmissionResearchStatusSchema,
  reasonJa: z.string().nullable(),
  researchSummary: z.string().nullable(),
  prUrl: z.string().nullable(),
  createdAt: z.string(),
});
export type SubmissionHistoryItem = z.infer<typeof SubmissionHistoryItemSchema>;

export const NoulMetricSchema = z.object({
  probability: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
});

export const ChoiceMetricSchema = z.object({
  choice: SubmissionCategorySchema,
  confidence: z.number().min(0).max(1),
  probabilities: z.record(z.string(), z.number().min(0).max(1)),
});

export const ScoreMetricSchema = z.object({
  score: z.number().min(0).max(4),
  confidence: z.number().min(0).max(1),
  probabilities: z.record(z.string(), z.number().min(0).max(1)),
});

export const SubmissionTriageResultSchema = z.object({
  model: z.string(),
  mode: z.enum(["gemini_decisions_api", "local_fallback"]),
  isSpamOrAbuse: NoulMetricSchema,
  isGuidelineViolation: NoulMetricSchema,
  isNijisanjiRelated: NoulMetricSchema,
  category: ChoiceMetricSchema,
  actionabilityScore: ScoreMetricSchema,
  decision: TriageDecisionSchema,
  discardRawText: z.boolean(),
  reasonJa: z.string(),
  reasonEn: z.string(),
  nextStep: z.string(),
  evaluatedAt: IsoDateTimeSchema,
});
export type SubmissionTriageResult = z.infer<typeof SubmissionTriageResultSchema>;

export const ResearchOutcomeSchema = z.object({
  model: z.string(),
  mode: z.enum(["gemini_interactions_api", "local_verifier"]),
  verified: z.boolean(),
  confidence: z.number().min(0).max(1),
  tier: z.enum(["tier1_auto_apply", "tier2_create_pr", "rejected_unverified"]),
  summary: z.string(),
  evidenceUrls: z.array(z.string()),
  proposedYamlPatch: z.string().optional(),
  prTitle: z.string().optional(),
  prBody: z.string().optional(),
});
export type ResearchOutcome = z.infer<typeof ResearchOutcomeSchema>;

export const MasterDatasetSchema = z.object({
  livers: z.array(LiverSchema),
  groups: z.array(GroupSchema),
  events: z.array(EventSchema),
  streams: z.array(StreamSchema),
  relations: z.array(RelationQualifierSchema).default([]),
});
export type MasterDataset = z.infer<typeof MasterDatasetSchema>;
