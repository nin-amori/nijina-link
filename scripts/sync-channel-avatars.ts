import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import type { Liver } from "@nijina/schema";

function normalizeAvatarUrl(raw: string): string {
  // Replace size directive like =s900-c-k-c0x00ffffff-no-rj with lightweight s176
  return raw.replace(/=s\d+[^"'\s]*/, "=s176-c-k-c0x00ffffff-no-rj");
}

function isValidAvatarUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.pathname.length >= 20;
  } catch {
    return false;
  }
}

async function fetchAvatarUrl(channelId: string): Promise<string | null> {
  const url = `https://www.youtube.com/channel/${encodeURIComponent(channelId)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; nijina-link-bot/0.1; +https://nijina.link)",
        "Accept-Language": "ja,en;q=0.9",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const ogMatch = html.match(
      /<meta property="og:image" content="(https:\/\/yt3\.(?:googleusercontent|ggpht)\.com\/[^"]+)"/
    );
    if (ogMatch?.[1] && isValidAvatarUrl(ogMatch[1])) {
      return normalizeAvatarUrl(ogMatch[1]);
    }
    const anyMatch = html.match(/https:\/\/yt3\.(?:googleusercontent|ggpht)\.com\/[A-Za-z0-9_=-]{20,}/);
    return anyMatch && isValidAvatarUrl(anyMatch[0]) ? normalizeAvatarUrl(anyMatch[0]) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  async function next() {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results;
}

async function syncFile(filePath: string) {
  const raw = readFileSync(filePath, "utf8");
  const livers = parseYaml(raw) as Liver[];
  if (!Array.isArray(livers)) throw new Error(`Expected array in ${filePath}`);

  const results = await runWithConcurrency(livers, 4, async (liver) => {
    const fetched = await fetchAvatarUrl(liver.youtubeChannelId);
    return fetched;
  });

  let updated = 0;
  let kept = 0;
  let missing = 0;

  const nextLivers = livers.map((liver, i) => {
    const fetched = results[i];
    if (fetched) {
      updated += 1;
      return { ...liver, avatarUrl: fetched };
    }
    if (liver.avatarUrl) {
      kept += 1;
      return liver;
    }
    missing += 1;
    return liver;
  });

  writeFileSync(filePath, stringifyYaml(nextLivers), "utf8");
  return { file: filePath.split("/").pop(), total: livers.length, updated, kept, missing };
}

async function main() {
  const rootDir = resolve(import.meta.dirname, "..");
  const jpResult = await syncFile(resolve(rootDir, "data/livers/jp.yaml"));
  const enResult = await syncFile(resolve(rootDir, "data/livers/en.yaml"));
  console.log(JSON.stringify({ status: "ok", results: [jpResult, enResult] }, null, 2));
}

main().catch((err) => {
  console.error("Avatar sync failed:", err);
  process.exit(1);
});
