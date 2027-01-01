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

// Unofficial Clips & Official Channels (kept separate from streams/snapshot.json)
export const YouTubeVideoIdSchema = z.string().regex(/^[A-Za-z0-9_-]{11}$/);
export const YouTubeChannelIdSchema = z.string().regex(/^UC[A-Za-z0-9_-]{20,}$/);

export const OfficialChannelKindSchema = z.enum([
  "branch",
  "official_unit",
  "official_clips",
]);
export type OfficialChannelKind = z.infer<typeof OfficialChannelKindSchema>;

export const OfficialChannelSchema = z.object({
  id: z.string().min(1),
  nameJa: z.string().min(1),
  nameEn: z.string().min(1),
  branch: BranchSchema.or(z.literal("CROSS")),
  kind: OfficialChannelKindSchema,
  youtubeChannelId: YouTubeChannelIdSchema,
  youtubeHandle: z.string().min(1).optional(),
  groupId: z.string().min(1).optional(),
});
export type OfficialChannel = z.infer<typeof OfficialChannelSchema>;

export const ClipMediaFormatSchema = z.enum(["video", "short"]);
export type ClipMediaFormat = z.infer<typeof ClipMediaFormatSchema>;

export const ClipSourceKindSchema = z.enum(["liver", "official_channel"]);
export type ClipSourceKind = z.infer<typeof ClipSourceKindSchema>;

export const UnofficialClipSchema = z.object({
  id: z.string().min(1),
  youtubeVideoId: YouTubeVideoIdSchema,
  title: z.string().min(1),
  description: z.string().default(""),
  mediaFormat: ClipMediaFormatSchema,
  clipChannelId: YouTubeChannelIdSchema,
  clipChannelName: z.string().min(1),
  sourceVideoId: YouTubeVideoIdSchema,
  sourceVideoUrl: z.string().url(),
  sourceChannelId: YouTubeChannelIdSchema,
  sourceChannelKind: ClipSourceKindSchema,
  sourceLiverId: z.string().min(1).optional(),
  sourceOfficialChannelId: z.string().min(1).optional(),
  sourceStreamId: z.string().min(1).optional(),
  participantIds: z.array(z.string().min(1)).default([]),
  publishedAt: IsoDateTimeSchema,
  gameTag: z.string().optional(),
  isMembersOnly: z.literal(false),
  addedVia: z.enum(["auto_sync", "poller", "community_loop_c"]).default("auto_sync"),
});
export type UnofficialClip = z.infer<typeof UnofficialClipSchema>;

export const ClipChannelSchema = z.object({
  channelId: YouTubeChannelIdSchema,
  channelName: z.string().min(1),
  verifiedClipCount: z.number().int().nonnegative().default(0),
  lastVerifiedAt: IsoDateTimeSchema.optional(),
  status: z.enum(["active", "paused"]).default("active"),
});
export type ClipChannel = z.infer<typeof ClipChannelSchema>;

export const ClipsSnapshotSchema = z.object({
  version: z.string(),
  generatedAt: IsoDateTimeSchema,
  stats: z.object({
    totalClips: z.number(),
    videoClips: z.number(),
    shortClips: z.number(),
    clipChannels: z.number(),
    liverSourcedClips: z.number(),
    officialChannelSourcedClips: z.number(),
  }),
  officialChannels: z.array(OfficialChannelSchema),
  clips: z.array(UnofficialClipSchema),
});
export type ClipsSnapshot = z.infer<typeof ClipsSnapshotSchema>;

// Site Update History & Data Change Log (kept separate from snapshot.json)
export const ChangelogCategorySchema = z.enum([
  "feature",
  "ui",
  "accuracy",
  "data",
  "infra",
  "fix",
]);
export type ChangelogCategory = z.infer<typeof ChangelogCategorySchema>;

export const ChangelogScopeSchema = z.enum(["site", "data", "both"]);
export type ChangelogScope = z.infer<typeof ChangelogScopeSchema>;

export const DataChangeTargetSchema = z.enum([
  "livers",
  "groups",
  "events",
  "relations",
  "streams",
  "official_channels",
  "clips",
]);
export type DataChangeTarget = z.infer<typeof DataChangeTargetSchema>;

export const DataChangeTypeSchema = z.enum(["add", "update", "fix", "sync"]);
export type DataChangeType = z.infer<typeof DataChangeTypeSchema>;

export const SiteUpdateEntrySchema = z.object({
  id: z.string().min(1),
  date: IsoDateSchema,
  title: z.string().min(1),
  category: ChangelogCategorySchema,
  scope: ChangelogScopeSchema,
  source: z.enum(["release", "loop_log"]),
  loopNumber: z.number().int().nonnegative().optional(),
  highlights: z.array(z.string().min(1)).default([]),
  tags: z.array(z.string().min(1)).default([]),
});
export type SiteUpdateEntry = z.infer<typeof SiteUpdateEntrySchema>;

export const DataChangeFileStatSchema = z.object({
  path: z.string().min(1),
  target: DataChangeTargetSchema,
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
});
export type DataChangeFileStat = z.infer<typeof DataChangeFileStatSchema>;

export const DataChangeEntrySchema = z.object({
  id: z.string().min(1),
  date: IsoDateTimeSchema,
  commitHash: z.string().min(7).max(40).optional(),
  commitUrl: z.string().url().optional(),
  title: z.string().min(1),
  changeType: DataChangeTypeSchema,
  targets: z.array(DataChangeTargetSchema).min(1),
  files: z.array(DataChangeFileStatSchema).default([]),
  summary: z.string().default(""),
  addedEntities: z.array(z.string().min(1)).default([]),
});
export type DataChangeEntry = z.infer<typeof DataChangeEntrySchema>;

export const DailyAutoIngestionSummarySchema = z.object({
  date: IsoDateSchema,
  officialStreams: z.number().int().nonnegative(),
  officialVideos: z.number().int().nonnegative(),
  officialShorts: z.number().int().nonnegative(),
  unofficialVideoClips: z.number().int().nonnegative(),
  unofficialShortClips: z.number().int().nonnegative(),
});
export type DailyAutoIngestionSummary = z.infer<typeof DailyAutoIngestionSummarySchema>;

export const CommunityReflectionItemSchema = z.object({
  id: z.string().min(1),
  date: z.string().min(1),
  title: z.string().min(1),
  category: z.string().min(1),
  source: z.enum(["stream_dataset", "d1_submission"]),
  prUrl: z.string().url().optional(),
  streamId: z.string().min(1).optional(),
});
export type CommunityReflectionItem = z.infer<typeof CommunityReflectionItemSchema>;

export const ChangelogSnapshotSchema = z.object({
  version: z.string(),
  generatedAt: IsoDateTimeSchema,
  inventory: z.object({
    totalLivers: z.number().int().nonnegative(),
    activeLivers: z.number().int().nonnegative(),
    graduatedLivers: z.number().int().nonnegative(),
    totalGroups: z.number().int().nonnegative(),
    totalEvents: z.number().int().nonnegative(),
    totalRelations: z.number().int().nonnegative(),
    totalStreams: z.number().int().nonnegative(),
    totalOfficialChannels: z.number().int().nonnegative(),
    totalClips: z.number().int().nonnegative(),
    totalEdges: z.number().int().nonnegative(),
  }),
  stats: z.object({
    totalSiteUpdates: z.number().int().nonnegative(),
    totalDataChanges: z.number().int().nonnegative(),
    latestLoopNumber: z.number().int().nonnegative(),
    latestUpdateDate: IsoDateSchema,
  }),
  siteUpdates: z.array(SiteUpdateEntrySchema),
  dataChanges: z.array(DataChangeEntrySchema),
  dailyAutoIngestion: z.array(DailyAutoIngestionSummarySchema),
  communityReflections: z.array(CommunityReflectionItemSchema),
});
export type ChangelogSnapshot = z.infer<typeof ChangelogSnapshotSchema>;

// Public Archive Metrics (Super Chat, Membership Gifts, Views, Likes, Chat Activity)
export const ChatReplayStatusSchema = z.enum([
  "complete",
  "partial",
  "unavailable",
  "not_scanned",
]);
export type ChatReplayStatus = z.infer<typeof ChatReplayStatusSchema>;

export const StreamMetricsSchema = z.object({
  youtubeVideoId: YouTubeVideoIdSchema,
  streamId: z.string().min(1),
  hostLiverId: z.string().min(1),
  title: z.string().min(1),
  publishedAt: IsoDateTimeSchema,
  mediaFormat: MediaFormatSchema,
  viewCount: z.number().int().nonnegative(),
  likeCount: z.number().int().nonnegative().optional(),
  durationSeconds: z.number().int().nonnegative().optional(),
  chatReplayStatus: ChatReplayStatusSchema,
  chatMessageCount: z.number().int().nonnegative().default(0),
  superChatCount: z.number().int().nonnegative().default(0),
  superStickerCount: z.number().int().nonnegative().default(0),
  superChatAmountJpy: z.number().int().nonnegative().default(0),
  currencyBreakdown: z.record(z.string(), z.number().nonnegative()).default({}),
  membershipGiftCount: z.number().int().nonnegative().default(0),
  membershipGiftEvents: z.number().int().nonnegative().default(0),
  membershipJoinCount: z.number().int().nonnegative().default(0),
  replayPagesScanned: z.number().int().nonnegative().default(0),
  collectedAt: IsoDateTimeSchema,
});
export type StreamMetrics = z.infer<typeof StreamMetricsSchema>;

export const LiverMetricsAggregateSchema = z.object({
  liverId: z.string().min(1),
  measuredStreams: z.number().int().nonnegative(),
  replayScannedStreams: z.number().int().nonnegative(),
  totalViews: z.number().int().nonnegative(),
  totalLikes: z.number().int().nonnegative(),
  totalSuperChatJpy: z.number().int().nonnegative(),
  totalSuperChatCount: z.number().int().nonnegative(),
  totalSuperStickerCount: z.number().int().nonnegative(),
  totalMembershipGifts: z.number().int().nonnegative(),
  totalMembershipJoins: z.number().int().nonnegative(),
  totalChatMessages: z.number().int().nonnegative(),
  topStreamId: z.string().min(1).optional(),
});
export type LiverMetricsAggregate = z.infer<typeof LiverMetricsAggregateSchema>;

export const MetricsSnapshotSchema = z.object({
  version: z.string(),
  generatedAt: IsoDateTimeSchema,
  fxRatesBaseJpy: z.record(z.string(), z.number().positive()),
  stats: z.object({
    totalMeasuredStreams: z.number().int().nonnegative(),
    replayCompleteStreams: z.number().int().nonnegative(),
    replayPartialStreams: z.number().int().nonnegative(),
    replayUnavailableStreams: z.number().int().nonnegative(),
    totalViews: z.number().int().nonnegative(),
    totalLikes: z.number().int().nonnegative(),
    totalSuperChatJpy: z.number().int().nonnegative(),
    totalSuperChatCount: z.number().int().nonnegative(),
    totalSuperStickerCount: z.number().int().nonnegative(),
    totalMembershipGifts: z.number().int().nonnegative(),
    totalMembershipJoins: z.number().int().nonnegative(),
    totalChatMessages: z.number().int().nonnegative(),
  }),
  liverRankings: z.array(LiverMetricsAggregateSchema),
  streams: z.array(StreamMetricsSchema),
});
export type MetricsSnapshot = z.infer<typeof MetricsSnapshotSchema>;

// Real-time Live & Upcoming Streams (fetched dynamically from public schedule, never embedded in snapshot.json)
export const LiveStreamPlatformSchema = z.enum(["youtube", "twitch", "other"]);
export type LiveStreamPlatform = z.infer<typeof LiveStreamPlatformSchema>;

export const LiveStreamStatusSchema = z.enum(["live", "upcoming"]);
export type LiveStreamStatus = z.infer<typeof LiveStreamStatusSchema>;

export const LiveStreamItemSchema = z.object({
  id: z.string().min(1),
  externalId: z.string().min(1),
  status: LiveStreamStatusSchema,
  platform: LiveStreamPlatformSchema,
  title: z.string().min(1),
  url: z.string().url(),
  youtubeVideoId: YouTubeVideoIdSchema.optional(),
  thumbnailUrl: z.string().url().optional(),
  startAt: z.string().min(1),
  channelName: z.string().min(1),
  channelAvatarUrl: z.string().url().optional(),
  liverId: z.string().min(1).optional(),
  branch: BranchSchema.or(z.literal("CROSS")).optional(),
  gameTag: z.string().optional(),
  isOfficialChannel: z.boolean().optional(),
});
export type LiveStreamItem = z.infer<typeof LiveStreamItemSchema>;

export const LiveStreamsResponseSchema = z.object({
  fetchedAt: IsoDateTimeSchema,
  source: z.enum(["nijisanji_official", "cache", "unavailable"]),
  stale: z.boolean().default(false),
  counts: z.object({
    live: z.number().int().nonnegative(),
    upcoming: z.number().int().nonnegative(),
    byBranch: z.record(z.string(), z.number().int().nonnegative()),
  }),
  live: z.array(LiveStreamItemSchema),
  upcoming: z.array(LiveStreamItemSchema),
});
export type LiveStreamsResponse = z.infer<typeof LiveStreamsResponseSchema>;
