import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import {
  ClipChannelSchema,
  DataChangeEntrySchema,
  EventSchema,
  GroupSchema,
  LiverSchema,
  OfficialChannelSchema,
  RelationQualifierSchema,
  SiteUpdateEntrySchema,
  StreamMetricsSchema,
  StreamSchema,
  UnofficialClipSchema,
  type ClipChannel,
  type DataChangeEntry,
  type Liver,
  type MasterDataset,
  type OfficialChannel,
  type RelationQualifier,
  type SiteUpdateEntry,
  type StreamMetrics,
  type UnofficialClip,
} from "@nijina/schema";
import { buildOfficialChannelRegistry } from "./clips.js";
import { inferGameTag, isMembersOnlyStream, resolveMergedMediaFormat } from "./extractor.js";

function readYamlArray<T>(filePath: string, parseItem: (raw: unknown) => T): T[] {
  const rawText = readFileSync(filePath, "utf8");
  const parsed = parseYaml(rawText);
  if (!Array.isArray(parsed)) {
    throw new Error(`Expected YAML array in ${filePath}`);
  }
  return parsed.map((item, idx) => {
    try {
      return parseItem(item);
    } catch (err) {
      throw new Error(`Validation failed in ${filePath}[${idx}]: ${(err as Error).message}`);
    }
  });
}

export function loadMasterDataset(dataDir: string): MasterDataset {
  const liversDir = join(dataDir, "livers");
  const liverFiles = readdirSync(liversDir)
    .filter((f) => f.endsWith(".yaml") || f.endsWith(".yml"))
    .sort();
  const livers = liverFiles.flatMap((file) =>
    readYamlArray(join(liversDir, file), (item) => LiverSchema.parse(item))
  );

  const groups = readYamlArray(join(dataDir, "groups", "groups.yaml"), (item) =>
    GroupSchema.parse(item)
  );
  const events = readYamlArray(join(dataDir, "events", "events.yaml"), (item) =>
    EventSchema.parse(item)
  );
  const streamsDir = join(dataDir, "streams");
  const streamFiles = readdirSync(streamsDir)
    .filter((f) => f.endsWith(".yaml") || f.endsWith(".yml"))
    .sort();
  const seenVideoIds = new Set<string>();
  const streams = streamFiles
    .flatMap((file) => readYamlArray(join(streamsDir, file), (item) => StreamSchema.parse(item)))
    .filter((stream) => {
      if (seenVideoIds.has(stream.youtubeVideoId)) return false;
      seenVideoIds.add(stream.youtubeVideoId);
      return true;
    })
    .map((stream) => {
      const gameTag = inferGameTag(
        stream.title,
        stream.addedVia === "auto_sync" ? undefined : stream.gameTag,
        stream.streamType,
        {
          publishedAt: stream.publishedAt,
          hostLiverId: stream.hostLiverId,
          description: stream.description,
        }
      );
      const mediaFormat = resolveMergedMediaFormat({
        primary: stream.mediaFormat,
        title: stream.title,
        streamType: stream.streamType,
      });
      if (gameTag !== stream.gameTag || mediaFormat !== stream.mediaFormat) {
        const { gameTag: _prevGameTag, ...rest } = stream;
        return {
          ...rest,
          ...(gameTag ? { gameTag } : {}),
          mediaFormat,
        };
      }
      return stream;
    });

  const relationsDir = join(dataDir, "relations");
  let relations: RelationQualifier[] = [];
  if (existsSync(relationsDir)) {
    const relationFiles = readdirSync(relationsDir)
      .filter((f) => f.endsWith(".yaml") || f.endsWith(".yml"))
      .sort();
    relations = relationFiles.flatMap((file) =>
      readYamlArray(join(relationsDir, file), (item) => RelationQualifierSchema.parse(item))
    );
  }

  const dataset: MasterDataset = { livers, groups, events, streams, relations };
  validateDatasetIntegrity(dataset);
  return dataset;
}

export function validateDatasetIntegrity(dataset: MasterDataset): void {
  const errors: string[] = [];

  const liverIds = new Set<string>();
  const liverSlugs = new Set<string>();
  const channelIds = new Set<string>();

  for (const liver of dataset.livers) {
    if (liverIds.has(liver.id)) errors.push(`Duplicate liver id: ${liver.id}`);
    if (liverSlugs.has(liver.slug)) errors.push(`Duplicate liver slug: ${liver.slug}`);
    if (channelIds.has(liver.youtubeChannelId)) {
      errors.push(`Duplicate YouTube channel id: ${liver.youtubeChannelId}`);
    }
    liverIds.add(liver.id);
    liverSlugs.add(liver.slug);
    channelIds.add(liver.youtubeChannelId);
  }

  const groupIds = new Set<string>();
  for (const group of dataset.groups) {
    if (groupIds.has(group.id)) errors.push(`Duplicate group id: ${group.id}`);
    groupIds.add(group.id);
    for (const memberId of group.memberIds) {
      if (!liverIds.has(memberId)) {
        errors.push(`Group ${group.id} references unknown liverId: ${memberId}`);
      }
    }
  }

  const eventIds = new Set<string>();
  for (const ev of dataset.events) {
    if (eventIds.has(ev.id)) errors.push(`Duplicate event id: ${ev.id}`);
    eventIds.add(ev.id);
    for (const pid of ev.participantIds) {
      if (!liverIds.has(pid)) {
        errors.push(`Event ${ev.id} references unknown liverId: ${pid}`);
      }
    }
  }

  for (const liver of dataset.livers) {
    for (const unitId of liver.unitIds) {
      if (!groupIds.has(unitId)) {
        errors.push(`Liver ${liver.id} references unknown unitId: ${unitId}`);
      }
    }
  }

  const streamIds = new Set<string>();
  const videoIds = new Set<string>();
  for (const stream of dataset.streams) {
    if (streamIds.has(stream.id)) errors.push(`Duplicate stream id: ${stream.id}`);
    if (videoIds.has(stream.youtubeVideoId)) {
      errors.push(`Duplicate youtubeVideoId: ${stream.youtubeVideoId}`);
    }
    streamIds.add(stream.id);
    videoIds.add(stream.youtubeVideoId);

    if (isMembersOnlyStream(stream)) {
      errors.push(`Members-only stream prohibited: ${stream.id}`);
    }
    if (!liverIds.has(stream.hostLiverId)) {
      errors.push(`Stream ${stream.id} references unknown hostLiverId: ${stream.hostLiverId}`);
    }
    for (const pid of stream.participantIds) {
      if (!liverIds.has(pid)) {
        errors.push(`Stream ${stream.id} references unknown participantId: ${pid}`);
      }
    }
    if (stream.eventId && !eventIds.has(stream.eventId)) {
      errors.push(`Stream ${stream.id} references unknown eventId: ${stream.eventId}`);
    }
  }

  const relationIds = new Set<string>();
  for (const rel of dataset.relations ?? []) {
    if (relationIds.has(rel.id)) errors.push(`Duplicate relation id: ${rel.id}`);
    relationIds.add(rel.id);
    if (rel.fromLiverId === rel.toLiverId) {
      errors.push(`Self-loop relation prohibited: ${rel.id}`);
    }
    if (!liverIds.has(rel.fromLiverId)) {
      errors.push(`Relation ${rel.id} references unknown fromLiverId: ${rel.fromLiverId}`);
    }
    if (!liverIds.has(rel.toLiverId)) {
      errors.push(`Relation ${rel.id} references unknown toLiverId: ${rel.toLiverId}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Master dataset integrity check failed:\n- ${errors.join("\n- ")}`);
  }
}

export function loadOfficialChannels(dataDir: string): OfficialChannel[] {
  const filePath = join(dataDir, "channels", "official-channels.yaml");
  if (!existsSync(filePath)) return [];
  const channels = readYamlArray(filePath, (item) => OfficialChannelSchema.parse(item));
  const ids = new Set<string>();
  const channelIds = new Set<string>();
  for (const ch of channels) {
    if (ids.has(ch.id)) {
      throw new Error(`Duplicate official channel id: ${ch.id}`);
    }
    if (channelIds.has(ch.youtubeChannelId)) {
      throw new Error(`Duplicate official YouTube channel id: ${ch.youtubeChannelId}`);
    }
    ids.add(ch.id);
    channelIds.add(ch.youtubeChannelId);
  }
  return channels;
}

export function loadClipChannels(dataDir: string): ClipChannel[] {
  const filePath = join(dataDir, "clips", "clip-channels.yaml");
  if (!existsSync(filePath)) return [];
  const channels = readYamlArray(filePath, (item) => ClipChannelSchema.parse(item));
  const seen = new Set<string>();
  for (const ch of channels) {
    if (seen.has(ch.channelId)) {
      throw new Error(`Duplicate clip channel id: ${ch.channelId}`);
    }
    seen.add(ch.channelId);
  }
  return channels;
}

export function loadUnofficialClips(
  dataDir: string,
  livers: Liver[],
  officialChannels: OfficialChannel[]
): UnofficialClip[] {
  const filePath = join(dataDir, "clips", "unofficial-clips.yaml");
  if (!existsSync(filePath)) return [];

  const clips = readYamlArray(filePath, (item) => UnofficialClipSchema.parse(item));
  const officialRegistry = buildOfficialChannelRegistry(livers, officialChannels);
  const liverIds = new Set(livers.map((l) => l.id));
  const officialIds = new Set(officialChannels.map((c) => c.id));
  const errors: string[] = [];
  const clipIds = new Set<string>();
  const videoIds = new Set<string>();

  for (const clip of clips) {
    if (clipIds.has(clip.id)) errors.push(`Duplicate clip id: ${clip.id}`);
    if (videoIds.has(clip.youtubeVideoId)) {
      errors.push(`Duplicate clip youtubeVideoId: ${clip.youtubeVideoId}`);
    }
    clipIds.add(clip.id);
    videoIds.add(clip.youtubeVideoId);

    if (isMembersOnlyStream(clip)) {
      errors.push(`Members-only clip prohibited: ${clip.id}`);
    }
    if (officialRegistry.has(clip.clipChannelId)) {
      errors.push(`Official channel upload prohibited in unofficial clips: ${clip.id}`);
    }
    if (!officialRegistry.has(clip.sourceChannelId)) {
      errors.push(`Clip ${clip.id} sourceChannelId is not official: ${clip.sourceChannelId}`);
    }
    if (clip.sourceLiverId && !liverIds.has(clip.sourceLiverId)) {
      errors.push(`Clip ${clip.id} references unknown sourceLiverId: ${clip.sourceLiverId}`);
    }
    if (
      clip.sourceOfficialChannelId &&
      !officialIds.has(clip.sourceOfficialChannelId)
    ) {
      errors.push(
        `Clip ${clip.id} references unknown sourceOfficialChannelId: ${clip.sourceOfficialChannelId}`
      );
    }
    for (const pid of clip.participantIds) {
      if (!liverIds.has(pid)) {
        errors.push(`Clip ${clip.id} references unknown participantId: ${pid}`);
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`Unofficial clips integrity check failed:\n- ${errors.join("\n- ")}`);
  }

  return clips;
}

export function loadChangelogReleases(dataDir: string): SiteUpdateEntry[] {
  const filePath = join(dataDir, "changelog", "releases.yaml");
  if (!existsSync(filePath)) return [];
  return readYamlArray(filePath, (item) => SiteUpdateEntrySchema.parse(item));
}

export function loadDataChangeHistory(dataDir: string): DataChangeEntry[] {
  const filePath = join(dataDir, "changelog", "data-changes.yaml");
  if (!existsSync(filePath)) return [];
  return readYamlArray(filePath, (item) => DataChangeEntrySchema.parse(item));
}

export function loadStreamMetrics(dataDir: string): StreamMetrics[] {
  const filePath = join(dataDir, "metrics", "stream-metrics.yaml");
  if (!existsSync(filePath)) return [];
  return readYamlArray(filePath, (item) => StreamMetricsSchema.parse(item));
}
