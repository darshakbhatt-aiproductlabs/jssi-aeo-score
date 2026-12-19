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

async function readText(url: string) {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(8000) });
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
let cachedLocs: { url: string; words: Set<string> }[] | null = null;

export const matchPages = createServerFn({ method: "POST" })
  .validator((input: { questions?: string[] }) => ({
    questions: (input.questions ?? []).slice(0, 12).map((q) => String(q).slice(0, 240)),
  }))
  .handler(async ({ data }) => {
    const locs = await loadLocs();
    return {
      matches: data.questions.map((question) => {
        const words = wordsOf(question);
        let best: { url: string; score: number } | null = null;
        for (const loc of locs) {
          let score = 0;
          for (const word of words) if (loc.words.has(word)) score += 1;
          if (!best || score > best.score) best = { url: loc.url, score };
        }
        const hit = best && best.score >= 2 ? best.url : null;
        return { question, url: hit, label: hit ? `Update existing page: ${hit}` : "Create new page" };
      }),
    };
  });

export const comparePages = createServerFn({ method: "POST" })
  .validator((input: { theirs?: string; ours?: string }) => ({
    theirs: String(input.theirs ?? ""),
    ours: String(input.ours ?? ""),
  }))
  .handler(async ({ data }) => {
    if (!safePublic(data.theirs) || !safePublic(data.ours)) return { ok: false as const, error: "Only public https pages can be compared." };
    const [theirs, ours] = await Promise.all([readText(data.theirs), readText(data.ours)]);
    if (!theirs || !ours) return { ok: false as const, error: "One of the pages did not return HTML." };
    return { ok: true as const, theirs: signals(theirs), ours: signals(ours), theirUrl: data.theirs, ourUrl: data.ours };
  });

async function loadLocs() {
  if (cachedLocs) return cachedLocs;
  const lists = await Promise.all(SITEMAPS.map(async (url) => locsFrom(await readText(url))));
  const locs = lists.flat().slice(0, 400);
  if (locs.length) cachedLocs = locs;
  return locs;
}

function locsFrom(xml: string) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((match) => {
    const url = match[1].trim();
    return { url, words: wordsOf(url) };
  });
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
