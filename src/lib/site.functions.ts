import { createServerFn } from "@tanstack/react-start";
import { isOwned } from "@/lib/owned";

export const probeSite = createServerFn({ method: "GET" }).handler(async () => {
  const targets = ["https://jetsupport.com/llms.txt", "https://www.jetsupport.com/llms.txt", "https://jetsupport.com/llm.txt"];
  const checks = await Promise.all(targets.map(lookup));
  const hit = checks.find((item) => item.ok);
  return {
    present: Boolean(hit),
    url: hit?.url ?? "https://jetsupport.com/llms.txt",
    status: hit?.status ?? checks[0]?.status ?? 0,
  };
});

export const probeAccess = createServerFn({ method: "GET" }).handler(async () => {
  const [llms, robots, sitemap] = await Promise.all([
    lookup("https://jetsupport.com/llms.txt"),
    lookup("https://jetsupport.com/robots.txt"),
    lookup("https://jetsupport.com/sitemap.xml"),
  ]);
  const text = robots.ok ? await readText("https://jetsupport.com/robots.txt") : "";
  const bots = ["GPTBot", "OAI-SearchBot", "Google-Extended", "PerplexityBot", "ClaudeBot", "CCBot"];
  return {
    llms: llms.ok,
    sitemap: sitemap.ok,
    robots: robots.ok,
    bots: bots.map((name) => ({ name, state: botState(text, name) })),
  };
});

export const probePages = createServerFn({ method: "POST" })
  .validator((input: { pages?: { url?: string; needle?: string }[] }) => {
    const pages = (input.pages ?? [])
      .slice(0, 8)
      .map((page) => ({ url: String(page.url ?? ""), needle: String(page.needle ?? "").slice(0, 90) }))
      .filter((page) => allowed(page.url));
    return { pages };
  })
  .handler(async ({ data }) => {
    const checks = await Promise.all(
      data.pages.map(async (page) => {
        const hit = await lookup(page.url);
        if (!hit.ok) return { url: page.url, status: hit.status, live: false, says: false };
        const text = (await readText(page.url)).toLowerCase();
        const needle = page.needle.toLowerCase();
        return { url: page.url, status: hit.status, live: true, says: needle.length > 20 && text.includes(needle) };
      }),
    );
    return { checks };
  });

function allowed(url: string) {
  return isOwned(url) && safePublic(url);
}

async function lookup(url: string) {
  try {
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(8000) });
    return { url, ok: res.ok, status: res.status };
  } catch {
    return { url, ok: false, status: 0 };
  }
}

const PAGE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

async function readText(url: string) {
  try {
    const res = await fetch(url, { redirect: "follow", headers: PAGE_HEADERS, signal: AbortSignal.timeout(8000) });
    return res.ok ? await res.text() : "";
  } catch {
    return "";
  }
}

function botState(text: string, bot: string): "blocked" | "allowed" | "not named" {
  if (!text) return "not named";
  const block = text.match(new RegExp(`user-agent:\\s*${bot}[\\s\\S]*?(?=user-agent:|$)`, "i"))?.[0] ?? "";
  const star = text.match(/user-agent:\s*\*[\s\S]*?(?=user-agent:|$)/i)?.[0] ?? "";
  const rule = block || star;
  if (!rule) return "not named";
  if (/disallow:\s*\/\s*$/im.test(rule) && !/allow:\s*\//i.test(rule)) return "blocked";
  return block ? "allowed" : "not named";
}

const SITEMAPS = ["https://jetsupport.com/sitemap.xml", "https://traxxall.com/sitemap.xml", "https://conklindd.com/sitemap.xml"];
const LOC_CAP = 2000;
let cachedLocs: { url: string; words: Set<string>; kind: PageKind }[] | null = null;

export const matchPages = createServerFn({ method: "POST" })
  .validator((input: { questions?: string[] }) => ({
    questions: (input.questions ?? []).slice(0, 12).map((q) => String(q).slice(0, 240)),
  }))
  .handler(async ({ data }) => {
    const locs = await loadLocs();
    return {
      matches: data.questions.map((question) => {
        const words = wordsOf(question);
        let best: { url: string; score: number; kind: PageKind } | null = null;
        for (const loc of locs) {
          let score = 0;
          for (const word of words) if (loc.words.has(word)) score += 1;
          if (loc.kind === "news" || score < 2) continue;
          const next = { url: loc.url, score, kind: loc.kind };
          if (!best || preferPage(next, best)) best = next;
        }
        const hit = best?.url ?? null;
        return { question, url: hit, label: hit ? `Update existing page: ${hit}` : "Create new page" };
      }),
    };
  });

export const comparePages = createServerFn({ method: "POST" })
  .validator((input: { theirs?: string; ours?: string }) => ({
    theirs: String(input.theirs ?? ""),
    ours: input.ours ? String(input.ours) : "",
  }))
  .handler(async ({ data }) => {
    if (!safePublic(data.theirs)) return { ok: false as const, error: "Only public https pages can be compared." };
    if (data.ours && !safePublic(data.ours)) return { ok: false as const, error: "Only public https pages can be compared." };
    const blocked = "The external page blocked automated HTML fetching, showing your page's signals only.";
    const missing = "No existing JSSI page matched — include these winning elements when creating the new page.";
    const [theirsHtml, oursHtml] = await Promise.all([readText(data.theirs), data.ours ? readText(data.ours) : Promise.resolve("")]);
    if (!theirsHtml && oursHtml) {
      return { ok: true as const, theirs: null, ours: signals(oursHtml), theirUrl: data.theirs, ourUrl: data.ours, note: blocked };
    }
    if (!theirsHtml) return { ok: false as const, error: "The winning page did not return HTML." };
    if (!oursHtml) {
      return { ok: true as const, theirs: signals(theirsHtml), ours: null, theirUrl: data.theirs, ourUrl: data.ours || null, note: missing };
    }
    return { ok: true as const, theirs: signals(theirsHtml), ours: signals(oursHtml), theirUrl: data.theirs, ourUrl: data.ours, note: "" };
  });

async function loadLocs() {
  if (cachedLocs) return cachedLocs;
  const lists = await Promise.all(SITEMAPS.map((url) => locsFromUrl(url)));
  const seen = new Set<string>();
  const locs: { url: string; words: Set<string>; kind: PageKind }[] = [];
  for (const item of lists.flat()) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    locs.push(item);
  }
  locs.sort((a, b) => kindRank(b.kind) - kindRank(a.kind));
  const capped = locs.slice(0, LOC_CAP);
  if (capped.length) cachedLocs = capped;
  return capped;
}

async function locsFromUrl(url: string) {
  const xml = await readText(url);
  const children = sitemapChildren(xml).slice(0, 6);
  const pages = children.length ? (await Promise.all(children.map(async (child) => pageLocs(await readText(child))))).flat() : pageLocs(xml);
  return pages.map((page) => ({ url: page, words: wordsOf(page), kind: pageKind(page) }));
}

function sitemapChildren(xml: string) {
  if (!/<sitemapindex[\s>]/i.test(xml)) return [];
  return locsIn(xml).filter((url) => /\.xml(?:$|\?)/i.test(url) && safePublic(url));
}

function pageLocs(xml: string) {
  return locsIn(xml).filter((url) => safePublic(url) && !/\.xml(?:$|\?)/i.test(url) && !MEDIA.test(url));
}

function locsIn(xml: string) {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map((match) => decodeXml(match[1].trim())).filter(Boolean);
}

function decodeXml(value: string) {
  const amp = "&" + "amp;";
  const lt = "&" + "lt;";
  const gt = "&" + "gt;";
  const quot = "&" + "quot;";
  const apos = "&" + "apos;";
  return value.split(amp).join("&").split(lt).join("<").split(gt).join(">").split(quot).join('"').split(apos).join("'");
}

const MEDIA = /\.(?:jpe?g|png|gif|webp|svg|avif|pdf|mp4|mov|zip|webm)(?:$|\?)/i;

type PageKind = "core" | "page" | "news";

const NEWS_PATH = /\/(?:news|press|blog|stories|story|article|articles|insights|media|releases?)(?:[/-]|$)|\/press-release|\/\d{4}\/\d{2}\//;
const CORE_PATH = /program|hourly|parts|traxxall|aviator|conklin|capital/;

function pageKind(url: string): PageKind {
  let path = url.toLowerCase();
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    /* keep the raw string */
  }
  if (NEWS_PATH.test(path)) return "news";
  if (CORE_PATH.test(path)) return "core";
  return "page";
}

function kindRank(kind: PageKind) {
  if (kind === "core") return 2;
  if (kind === "page") return 1;
  return 0;
}

function preferPage(next: { score: number; kind: PageKind }, best: { score: number; kind: PageKind }) {
  const delta = next.score - best.score;
  if (delta >= 2) return true;
  if (delta <= -2) return false;
  const kindDelta = kindRank(next.kind) - kindRank(best.kind);
  if (kindDelta !== 0) return kindDelta > 0;
  return delta > 0;
}

function wordsOf(value: string) {
  return new Set(value.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3 && !["https", "http", "www", "html", "with", "from", "that", "this"].includes(word)));
}

function safePublic(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^(10\.|127\.|0\.0\.0\.0|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

function signals(html: string) {
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const words = text.split(" ").filter(Boolean);
  const first = words.slice(0, 100).join(" ");
  return {
    words: words.length,
    direct: first.length > 40,
    table: /<table/i.test(html),
    list: /<ul|<ol/i.test(html),
    faq: /faq/i.test(html),
    dated: /dateModified|datetime=|20(2[4-9]|3\d)/i.test(html),
    schema: /FAQPage|Product|Organization/i.test(html),
    tip: /tip[\s-]*to[\s-]*tail/i.test(text),
    transfer: /transfer/i.test(first),
  };
}
