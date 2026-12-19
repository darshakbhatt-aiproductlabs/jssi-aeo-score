import type { CiteRole } from "@/lib/judge";
import { isRegulatoryUrl } from "@/lib/judge";
import { hostOf, isOwned } from "@/lib/owned";
import { cleanUrl } from "@/lib/score";

export type Gap = "cited" | "synthesis" | "retrieval" | "memory" | "unknown";
export type CiteForm = "inline" | "unlinked" | "none";

export type FanCite = { url: string; title: string; start?: number; end?: number; role?: CiteRole };

export type Fan = {
  queries: string[];
  read: string[];
  cites: FanCite[];
  gap: Gap;
  form: CiteForm;
};

export function fanFrom(input: {
  named: boolean;
  cited?: boolean;
  queries?: string[];
  read?: string[];
  cites?: FanCite[];
}): Fan {
  const queries = uniq(input.queries ?? []).slice(0, 8);
  const read = uniq(input.read ?? []).slice(0, 12);
  const cites = uniqCites(input.cites ?? []).slice(0, 8);
  const ownedCite = cites.some((item) => isOwned(item.url));
  const ownedRead = read.some((url) => isOwned(url));
  let gap: Gap = "unknown";
  if (ownedCite || input.cited) gap = "cited";
  else if (ownedRead) gap = "synthesis";
  else if (input.named) gap = "memory";
  else if (queries.length || read.length) gap = "retrieval";
  const form: CiteForm = ownedCite || input.cited ? "inline" : input.named ? "unlinked" : "none";
  return { queries, read, cites, gap, form };
}

export function fanBoard(rows: { text: string; fan?: Fan }[]) {
  const live = rows.filter((row) => row.fan);
  const count = (gap: Gap) => live.filter((row) => row.fan?.gap === gap).length;
  const pages = new Map<string, { n: number; kind: string }>();
  for (const row of live) {
    if (!row.fan || row.fan.gap === "cited") continue;
    for (const cite of row.fan.cites) {
      if (isOwned(cite.url) || isRegulatoryUrl(cite.url)) continue;
      const kind = cite.role === "rival-claim" ? archetype(hostOf(cite.url)) : archetype(hostOf(cite.url));
      const current = pages.get(cite.url) ?? { n: 0, kind };
      current.n += 1;
      pages.set(cite.url, current);
    }
  }
  return {
    recorded: live.length,
    cited: count("cited"),
    synthesis: count("synthesis"),
    retrieval: count("retrieval"),
    memory: count("memory"),
    questions: live.map((row) => ({
      question: row.text,
      gap: row.fan!.gap,
      form: row.fan!.form,
      queries: row.fan!.queries,
      dropped: row.fan!.read.filter((url) => isOwned(url)),
      cites: row.fan!.cites.map((cite) => ({ url: cite.url, role: roleWord(cite.role) })),
    })),
    hitlist: [...pages.entries()]
      .map(([url, item]) => ({ url, host: hostOf(url), n: item.n, kind: outreachKind(item.kind) }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 8),
  };
}

export function roleWord(role?: string) {
  if (role === "jssi-claim") return "JSSI claim";
  if (role === "rival-claim") return "Rival claim";
  if (role === "background") return "Background";
  return "";
}

export function gapWord(gap: Gap) {
  if (gap === "cited") return "Cited";
  if (gap === "synthesis") return "Read, not cited";
  if (gap === "retrieval") return "Never found";
  if (gap === "memory") return "Named from memory";
  return "No search";
}

function outreachKind(kind: string) {
  if (kind === "Trade") return "Trade outreach";
  if (kind === "Community") return "Community";
  if (kind === "Manufacturer") return "OEM fact sheet";
  if (kind === "Peer") return "Peer page";
  return kind;
}

function archetype(host: string) {
  if (/ainonline|aviationweek|flyingmag|bjtonline|businessjet/.test(host)) return "Trade";
  if (/reddit|quora|youtube|stack|jetnet|vref|controller\.com|avbuyer|what2fly|guardianjet/.test(host)) return "Community";
  if (/faa\.gov|ecfr\.gov|govinfo\.gov|law\.cornell\.edu|wikipedia|skybrary/.test(host)) return "Reference";
  if (/geaerospace|rolls-royce|honeywell|rtx\.|txtav|bombardier|gulfstream|embraer|dassault/.test(host)) return "Manufacturer";
  if (/campsystems|veryon|eap\.aero|standardaero|partsbase|ilsmart|willislease|wlfc\.global|bluetail|betterplane|aircraftcostcalculator/.test(host)) return "Peer";
  return "Other";
}

export function stabilityOf(rows: { promptId: string; text: string; pass?: number; turn?: number; read?: string; named: boolean; cited: boolean; firstPick: boolean }[]) {
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    if ((row.turn ?? 1) !== 1 || row.read === "second") continue;
    const list = groups.get(row.promptId) ?? [];
    list.push(row);
    groups.set(row.promptId, list);
  }
  return [...groups.values()]
    .filter((group) => group.length > 1)
    .map((group) => ({
      text: group[0].text,
      n: group.length,
      cited: group.filter((row) => row.cited).length,
      named: group.filter((row) => row.named).length,
      first: group.filter((row) => row.firstPick).length,
    }));
}

function uniq(values: string[]) {
  return [...new Set(values.map((value) => cleanUrl(value)).filter(Boolean))];
}

function uniqCites(values: FanCite[]) {
  const seen = new Set<string>();
  const out: FanCite[] = [];
  for (const item of values) {
    const url = cleanUrl(item.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push({ ...item, url, title: (item.title ?? "").slice(0, 80) });
  }
  return out;
}
