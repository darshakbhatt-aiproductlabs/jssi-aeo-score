export type Gap = "cited" | "synthesis" | "retrieval" | "memory" | "unknown";
export type CiteForm = "inline" | "unlinked" | "none";

export type Fan = {
  queries: string[];
  read: string[];
  cites: { url: string; title: string }[];
  gap: Gap;
  form: CiteForm;
};

const OWNED = /jetsupport\.com|jssi\.com/i;

export function fanFrom(input: {
  named: boolean;
  cited?: boolean;
  queries?: string[];
  read?: string[];
  cites?: { url: string; title?: string }[];
}): Fan {
  const queries = uniq(input.queries ?? []).slice(0, 8);
  const read = uniq(input.read ?? []).slice(0, 12);
  const cites = uniqCites(input.cites ?? []).slice(0, 8);
  const ownedCite = cites.some((item) => OWNED.test(item.url));
  const ownedRead = read.some((url) => OWNED.test(url));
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
  const hosts = new Map<string, number>();
  for (const row of live) {
    if (!row.fan || row.fan.gap === "cited") continue;
    for (const cite of row.fan.cites) {
      if (OWNED.test(cite.url)) continue;
      const host = hostOf(cite.url);
      if (!host) continue;
      hosts.set(host, (hosts.get(host) ?? 0) + 1);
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
      dropped: row.fan!.read.filter((url) => OWNED.test(url)),
    })),
    hitlist: [...hosts.entries()]
      .map(([host, n]) => ({ host, n, kind: archetype(host) }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 6),
  };
}

export function gapWord(gap: Gap) {
  if (gap === "cited") return "Cited";
  if (gap === "synthesis") return "Read, not cited";
  if (gap === "retrieval") return "Never found";
  if (gap === "memory") return "Named from memory";
  return "No search";
}

function archetype(host: string) {
  if (/ainonline|aviationweek|flyingmag|bjtonline|businessjet/.test(host)) return "Trade";
  if (/reddit|quora|youtube|stack/.test(host)) return "Community";
  if (/faa\.gov|wikipedia|skybrary/.test(host)) return "Reference";
  if (/geaerospace|rolls-royce|honeywell|rtx\.|txtav|bombardier|gulfstream|embraer|dassault/.test(host)) return "Manufacturer";
  if (/campsystems|veryon|eap\.aero|jetnet|standardaero/.test(host)) return "Peer";
  return "Other";
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function uniq(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function uniqCites(values: { url: string; title?: string }[]) {
  const seen = new Set<string>();
  const out: { url: string; title: string }[] = [];
  for (const item of values) {
    const url = item.url.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push({ url, title: (item.title ?? "").slice(0, 80) });
  }
  return out;
}
