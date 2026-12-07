import { createServerFn } from "@tanstack/react-start";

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
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === "jetsupport.com";
  } catch {
    return false;
  }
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
