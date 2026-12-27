const STORAGE_KEY = "nijina_my_oshi_v1";

export function loadOshiIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return ["kanae", "mito-tsukino"];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return ["kanae", "mito-tsukino"];
  }
}

export function saveOshiIds(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore quota/private mode errors
  }
}

export function buildOshiShareUrl(ids: string[], origin = "https://nijina.link"): string {
  const base = origin.replace(/\/+$/, "");
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return `${base}/`;
  return `${base}/?oshi=${uniqueIds.map(encodeURIComponent).join(",")}`;
}

export function parseOshiIdsFromSearch(search: string, validLiverIds: Set<string>): string[] {
  const params = new URLSearchParams(search);
  const rawValues = params.getAll("oshi");
  if (rawValues.length === 0) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawValues) {
    for (const part of raw.split(",")) {
      const id = part.trim();
      if (!id || seen.has(id) || !validLiverIds.has(id)) continue;
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

export function exportOshiJson(ids: string[]): string {
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  return JSON.stringify({ version: 1, oshiIds: uniqueIds }, null, 2);
}

export function parseOshiJson(raw: string, validLiverIds: Set<string>): string[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  let candidate: unknown;
  if (Array.isArray(parsed)) {
    candidate = parsed;
  } else if (
    parsed !== null &&
    typeof parsed === "object" &&
    "oshiIds" in parsed &&
    Array.isArray((parsed as { oshiIds: unknown }).oshiIds)
  ) {
    candidate = (parsed as { oshiIds: unknown }).oshiIds;
  } else {
    return null;
  }

  if (!(candidate as unknown[]).every((item) => typeof item === "string")) {
    return null;
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of candidate as string[]) {
    const id = item.trim();
    if (!id || seen.has(id) || !validLiverIds.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}
