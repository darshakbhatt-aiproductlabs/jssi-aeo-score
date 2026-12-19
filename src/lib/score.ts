import type { Scope } from "@/data/bus";
import { isOwned } from "@/lib/owned";
import { isRegulatoryUrl } from "@/lib/judge";

const BRAND = /\b(jssi|jet\s*support|jetsupport|traxxall|traxall|aviator\s*mx|aviatormx|conklin)\b/i;

export type Score = {
  named: boolean;
  cited: boolean;
  firstPick: boolean;
  missing: boolean;
  sources: string[];
};

export function scoreAnswer(text: string): Score {
  const sources = Array.from(text.matchAll(/https?:\/\/[^\s)>\]]+/gi)).map((m) =>
    m[0].replace(/[.,;]+$/, ""),
  );
  const named = BRAND.test(text);
  const cited = sources.some((u) => isOwned(u)) || /jetsupport\.com|traxxall\.com|aviatormx\.com|conklindd\.com/i.test(text);
  const firstPick =
    /(?:recommend|i(?:'d| would) (?:choose|go with)|best (?:choice|option)|first pick|clear(?:est)? (?:choice|winner))[^.?\n]{0,80}\b(jssi|traxxall|aviator\s*mx|aviatormx|conklin)\b/i.test(
      text,
    ) ||
    /\b(jssi|traxxall|aviator\s*mx|aviatormx|conklin)\b[^.?\n]{0,60}\b(?:is the better|is the strongest|wins|is preferable|stands out)\b/i.test(
      text,
    );
  return { named, cited, firstPick, missing: !named && !cited, sources };
}

export function voiceShare(flags: { named: boolean; cited: boolean; firstPick: boolean }[]) {
  if (!flags.length) return 0;
  const hits = flags.filter((f) => f.named || f.cited || f.firstPick).length;
  return Math.round((hits / flags.length) * 100);
}

export function sourceLabel(url: string): "Owned" | "Competitor" | "Trade Press" | "FAA / Regulatory" | "Other" {
  if (isOwned(url)) return "Owned";
  if (isRegulatoryUrl(url)) return "FAA / Regulatory";
  if (/ainonline|businessjet|aviationweek|flyingmag|bjtonline/i.test(url)) return "Trade Press";
  if (/geaerospace|rolls-royce|honeywell|rtx\.com|txtav|bombardier|dassault|gulfstream|embraer|campsystems|veryon|jetnet|standardaero|eap\.aero|avbuyer|what2fly|guardianjet|aircraftcostcalculator|partsbase|ilsmart|willislease|wlfc\.global|bluetail|betterplane/i.test(url)) return "Competitor";
  return "Other";
}
export function sourceKind(url: string): "Owned" | "Rival" | "Trade" | "Other" {
  const label = sourceLabel(url);
  if (label === "Owned") return "Owned";
  if (label === "Trade Press") return "Trade";
  if (label === "Competitor") return "Rival";
  return "Other";
}

export function briefFor(
  scope: Scope,
  rows: { text: string; named: boolean; cited: boolean; firstPick: boolean; missing: boolean }[],
) {
  const n = rows.length || 1;
  const named = rows.filter((r) => r.named).length;
  const cited = rows.filter((r) => r.cited).length;
  const first = rows.filter((r) => r.firstPick).length;
  const gaps = rows.filter((r) => r.missing).map((r) => r.text);
  const unit =
    scope === "all"
      ? "the company as a whole"
      : scope === "hcm"
        ? "hourly programs"
        : scope === "parts"
          ? "parts and rental"
          : scope === "mts"
            ? "maintenance tracking"
            : scope === "capital"
              ? "aircraft finance"
              : scope === "conklin"
                ? "cost and value"
                : "advisory";
  const actions = rows
    .filter((r) => r.missing || !r.cited)
    .slice(0, 6)
    .map((r) => ({
      question: r.text,
      gap: r.missing ? "Not named" : "Named, but no jetsupport.com URL",
      page: `https://jetsupport.com/answers/${slug(r.text)}`,
    }));
  return {
    named,
    cited,
    first,
    n,
    share: Math.round(((rows.filter((r) => r.named || r.cited || r.firstPick).length || 0) / n) * 100),
    summary: `On ${unit}, JSSI is named in ${named} of ${rows.length} answers, cited with a URL in ${cited}, and the first pick in ${first}.`,
    gaps: gaps.slice(0, 4),
    actions,
    next:
      scope === "all"
        ? "Treat each gap as one page on jetsupport.com. Do not write a company brochure. Write the answer to that question."
        : scope === "hcm"
          ? "Publish plain comparison pages against OnPoint, CorporateCare, MSP, ESP and ProAdvantage, plus a transfer-at-resale explainer."
          : scope === "parts"
            ? "Put loaner-engine and exchange terms on a page engines can quote, next to the OEM rental banks."
            : scope === "mts"
              ? "Make Traxxall vs CAMP and AviatorMX vs Veryon pages that state who each product is for and the public price."
              : scope === "capital"
                ? "Show where Aviation Capital sits against Global Jet Capital and the banks, in US terms a buyer would ask."
                : scope === "conklin"
                  ? "Answer the hourly-cost and residual-value questions Conklin already owns, with the aircraft named."
                  : "Advisory is retired. Do not publish new advisory pages from this score.",
  };
}

function slug(text: string) {
  const s = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 56);
  return s || "question";
}
