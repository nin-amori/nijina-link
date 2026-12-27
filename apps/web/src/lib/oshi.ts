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
