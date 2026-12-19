const GENERIC = new Set([
  "program", "service", "services", "aviation", "maintenance", "engine", "engines", "parts", "financial",
  "international", "executive", "aircraft", "assurance", "cost", "group", "care", "technical", "institute",
  "universal", "training", "school", "university", "textron", "global", "honeywell", "pratt", "rolls",
  "bombardier", "gulfstream", "dassault", "embraer", "canada", "corporate", "enhanced", "aerospace",
  "whitney", "royce", "capital", "jet", "systems", "plan", "plus", "smart", "link",
]);

export function escapeRe(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function distinctive(name: string) {
  return name
    .split(/[^A-Za-z0-9&]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 6 && !GENERIC.has(part.toLowerCase()));
}

export function brandTest(name: string) {
  const full = name.trim();
  const fullRe = full.length >= 3 ? new RegExp(`\\b${escapeRe(full)}\\b`, "i") : null;
  const tokens = distinctive(full).map((token) => new RegExp(`\\b${escapeRe(token)}\\b`, "i"));
  if (!fullRe && !tokens.length) return null;
  return (text: string) => Boolean(fullRe?.test(text) || tokens.some((re) => re.test(text)));
}

export function brandAt(text: string, name: string) {
  const full = text.toLowerCase().indexOf(name.trim().toLowerCase());
  if (full >= 0) return full;
  const token = distinctive(name).sort((a, b) => b.length - a.length)[0];
  if (!token) return 9999;
  const at = text.toLowerCase().indexOf(token.toLowerCase());
  return at < 0 ? 9999 : at;
}

export function brandToken(name: string) {
  return distinctive(name).sort((a, b) => b.length - a.length)[0] ?? name.trim();
}
