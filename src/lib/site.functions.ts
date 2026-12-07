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

async function lookup(url: string) {
  try {
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(8000) });
    return { url, ok: res.ok, status: res.status };
  } catch {
    return { url, ok: false, status: 0 };
  }
}
