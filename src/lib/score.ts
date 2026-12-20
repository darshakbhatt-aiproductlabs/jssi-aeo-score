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

export function cleanUrl(raw: string) {
  let text = String(raw ?? "").trim().replace(/^[`"'([{]+|[`"'.,)\]]+$/g, "");
  text = text.replace(/[?&]utm_[^=&#\s]+=[^&#\s]*/gi, "");
  text = text.replace(/\?&/g, "?").replace(/[?&]$/g, "");
  return text;
}

export function voiceShare(flags: { named: boolean; cited: boolean; firstPick: boolean }[]) {
  if (!flags.length) return 0;
  const hits = flags.filter((f) => f.named || f.cited || f.firstPick).length;
  return Math.round((hits / flags.length) * 100);
}

export type SourceLabel = "Owned" | "FAA / Regulatory" | "Trade Press" | "Broker / Valuation" | "OEM / Competitor" | "Other";

const TRADE_HOSTS = ["ainonline.com", "avbuyer.com", "aviationweek.com", "aviationpros.com", "twinandturbine.com", "bjtonline.com", "flyingmag.com", "what2fly.com", "businessjet.com", "globalair.com"];
const BROKER_HOSTS = ["guardianjet.com", "colibriaircraft.com", "vref.com", "jetnet.com", "aircraftcostcalculator.com", "amstatcorp.com", "cirium.com", "controller.com"];
const OEM_HOSTS = ["geaerospace.com", "rolls-royce.com", "honeywell.com", "rtx.com", "txtav.com", "bombardier.com", "dassaultfalcon.com", "embraer.com", "gulfstream.com", "pilatus-aircraft.com", "campsystems.com", "veryon.com", "eap.aero", "standardaero.com", "duncanaviation.aero", "partsbase.com", "ilsmart.com", "willislease.com", "wlfc.global", "bluetail.com", "betterplane.com"];

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

function hostIn(url: string, domains: string[]) {
  const host = hostOf(url);
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`) || host.includes(domain.split(".")[0]));
}

export function sourceLabel(url: string): SourceLabel {
  if (isOwned(url)) return "Owned";
  if (isRegulatoryUrl(url)) return "FAA / Regulatory";
  if (hostIn(url, TRADE_HOSTS) || /businessjet/i.test(hostOf(url))) return "Trade Press";
  if (hostIn(url, BROKER_HOSTS)) return "Broker / Valuation";
  if (hostIn(url, OEM_HOSTS) || /honeywell|pilatus|willislease/i.test(hostOf(url))) return "OEM / Competitor";
  return "Other";
}

export function sourceKind(url: string): "Owned" | "Rival" | "Trade" | "Broker" | "Regulatory" | "Other" {
  const label = sourceLabel(url);
  if (label === "Owned") return "Owned";
  if (label === "FAA / Regulatory") return "Regulatory";
  if (label === "Trade Press") return "Trade";
  if (label === "OEM / Competitor") return "Rival";
  if (label === "Broker / Valuation") return "Broker";
  return "Other";
}

export function deepestOwned(urls: string[]) {
  const owned = urls.filter((url) => isOwned(url));
  if (!owned.length) return null;
  return [...owned].sort((a, b) => pathDepth(b) - pathDepth(a))[0];
}

function pathDepth(url: string) {
  try {
    return new URL(url).pathname.split("/").filter(Boolean).length;
  } catch {
    return 0;
  }
}

export function canonicalHub(bu: string, intent: string, product?: string) {
  const compare = intent === "Compare" || intent === "Best of";
  if (bu === "parts") return { title: "Parts and leasing hub", url: "https://jetsupport.com/parts-leasing/", proof: "parts availability / 8130-3" };
  if (bu === "mts" && product === "aviator") return { title: "AviatorMX owner-operator hub", url: "https://aviatormx.com/", proof: "owner-operator records, not a flight-department suite" };
  if (bu === "mts") return { title: "Traxxall fleet tracking hub", url: "https://traxxall.com/features/", proof: "fleet tracking and the records that move at sale" };
  if (bu === "capital") return { title: "Aviation Capital financing hub", url: "https://jetsupport.com/aviation-capital/", proof: "asset-based underwriting" };
  if (bu === "conklin") return { title: "Conklin operating cost and residual value hub", url: "https://conklindd.com/", proof: "operating cost and residual value" };
  return {
    title: "Hourly maintenance programs hub",
    url: "https://jetsupport.com/maintenance-programs/",
    proof: compare ? "independent, Tip-to-Tail, perpetual engine transfer" : "independent, Tip-to-Tail, perpetual engine transfer",
  };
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
      page: canonicalHub(scope === "advisory" ? "hcm" : scope, "Compare").url,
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
        ? "Treat each gap as one canonical page for that business unit. Do not invent a separate URL for every question."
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
