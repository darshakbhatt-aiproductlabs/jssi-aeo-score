import { brandTest } from "@/lib/brands";
import { isOwned } from "@/lib/owned";

export type Polarity = "recommended" | "shared_win" | "neutral_listed" | "caveated" | "excluded";
export type CiteRole = "jssi-claim" | "rival-claim" | "background";
export type MentionedEntity = "JSSI" | "Traxxall" | "AviatorMX" | "Conklin" | "PartsHub" | "Aviation Capital" | null;

export type Evaluation = {
  jssiMentioned: boolean;
  mentionedEntity: MentionedEntity;
  recommendationRank: number | null;
  polarity: Polarity;
  differentiatorsPresent: string[];
  truthCardViolations: string[];
  personaFitIssue: boolean;
  rivalWinner: string | null;
};

const REGULATORY_HOSTS = ["faasafety.gov", "faa.gov", "ecfr.gov", "govinfo.gov", "law.cornell.edu", "ntsb.gov", "dot.gov", "transportation.gov", "regulations.gov", "nbaa.org", "aopa.org"];

export function isRegulatoryUrl(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    return REGULATORY_HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
  } catch {
    return false;
  }
}

/** A rule lookup, not a vendor question that happens to cite the FAA. */
export function isRegulatoryQuestion(text: string) {
  const rule = /paper logbook|part\s*91|under faa rules|\bfar\b|airworthiness directive|still acceptable/i.test(text);
  const commercial = /independ[ae]nt|enjin|engine program|maintenance program|hourly (?:cost|program)|traxxall|aviator|residual value|conklin|tip[\s-]*to[\s-]*tail|tracking/i.test(text);
  if (commercial && !/paper logbook|part\s*91/i.test(text)) return false;
  return rule;
}

export type CiteHit = { url: string; title: string; start: number; end: number; role: CiteRole };

const DIFFS: { id: string; re: RegExp }[] = [
  { id: "independent", re: /independent/i },
  { id: "tip-to-tail", re: /tip[\s-]*to[\s-]*tail/i },
  { id: "transferable", re: /transfer/i },
  { id: "multi-oem", re: /multi[-\s]?oem|more than one (?:oem|manufacturer)|across manufacturers/i },
  { id: "airframe-term", re: /airframe.{0,40}(?:five|5|ten|10).{0,20}year/i },
];

const FALSE_LOCAL: { id: string; re: RegExp }[] = [
  { id: "called-oem", re: /jssi (?:is|builds|manufactures).{0,40}(?:manufacturer|oem|engine maker)/i },
  { id: "called-insurer", re: /jssi (?:is|offers).{0,30}insur/i },
  { id: "cheapest", re: /jssi.{0,40}(?:cheapest|lowest price|wins on price)/i },
  { id: "traxxall-program", re: /traxxall.{0,40}hourly (?:cost )?program/i },
  { id: "conklin-program", re: /conklin.{0,40}(?:hourly program|maintenance program)/i },
  { id: "capital-bank", re: /aviation capital.{0,30}(?:is a bank|the cheapest lender)/i },
  { id: "advisory-live", re: /jssi advisory (?:is|remains) (?:open|available|a service)/i },
];

const OEMS = ["GE OnPoint", "CorporateCare", "MSP", "Eagle Service Plan", "ProAdvantage", "Smart Services", "ESP", "EAP"];

export function judgeLocal(text: string, persona?: string): Evaluation {
  const entity = entityOf(text);
  const diffs = DIFFS.filter((item) => item.re.test(text)).map((item) => item.id);
  const violations = FALSE_LOCAL.filter((item) => item.re.test(text)).map((item) => item.id);
  const mentioned = Boolean(entity);
  const oem = OEMS.find((name) => brandTest(name)?.(text));
  const recommended = /(?:recommend|best (?:choice|option)|i(?:'d| would) (?:choose|go with))[^\n]{0,80}\b(jssi|traxxall|aviatormx|conklin)\b/i.test(text);
  const caveated = /but|however|except|hard to|does not cover/i.test(text) && mentioned;
  let polarity: Polarity = "excluded";
  if (recommended && diffs.length && oem) polarity = "shared_win";
  else if (recommended) polarity = "recommended";
  else if (mentioned && caveated) polarity = "caveated";
  else if (mentioned) polarity = "neutral_listed";
  else if (!oem) polarity = "neutral_listed";
  const personaFitIssue = persona === "technician" && /hourly program|tip-to-tail/i.test(text.slice(0, 180)) && !/stock|tag|ship/i.test(text.slice(0, 180));
  return {
    jssiMentioned: mentioned,
    mentionedEntity: entity,
    recommendationRank: polarity === "recommended" || polarity === "shared_win" ? 1 : mentioned ? 2 : null,
    polarity,
    differentiatorsPresent: diffs,
    truthCardViolations: violations,
    personaFitIssue: Boolean(personaFitIssue),
    rivalWinner: polarity === "excluded" ? oem ?? null : null,
  };
}

export function classifyCites(text: string, cites: { url: string; title?: string; start?: number; end?: number }[]): CiteHit[] {
  return cites.map((cite) => {
    const start = cite.start ?? 0;
    const end = cite.end ?? 0;
    const slice = end > start ? text.slice(Math.max(0, start - 80), Math.min(text.length, end + 40)) : "";
    const around = slice || text;
    if (isRegulatoryUrl(cite.url)) {
      return { url: cite.url, title: cite.title ?? "", start, end, role: "background" as const };
    }
    let role: CiteRole = "background";
    if (/\b(jssi|jet\s*support|traxxall|aviatormx|conklin|partshub|aviation capital)\b/i.test(around) && (isOwned(cite.url) || end > start)) {
      role = /\b(jssi|jet\s*support|traxxall|aviatormx|conklin|partshub)\b/i.test(around) ? "jssi-claim" : "rival-claim";
    } else if (OEMS.some((name) => around.toLowerCase().includes(name.toLowerCase()))) role = "rival-claim";
    else if (end > start) role = "background";
    return { url: cite.url, title: cite.title ?? "", start, end, role };
  });
}

export function parseJudge(raw: string): Evaluation | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(raw.slice(start, end + 1)) as Partial<Evaluation>;
    if (typeof value.jssiMentioned !== "boolean" || typeof value.polarity !== "string") return null;
    return {
      jssiMentioned: value.jssiMentioned,
      mentionedEntity: value.mentionedEntity ?? null,
      recommendationRank: typeof value.recommendationRank === "number" ? value.recommendationRank : null,
      polarity: value.polarity as Polarity,
      differentiatorsPresent: Array.isArray(value.differentiatorsPresent) ? value.differentiatorsPresent.map(String) : [],
      truthCardViolations: Array.isArray(value.truthCardViolations) ? value.truthCardViolations.map(String) : [],
      personaFitIssue: Boolean(value.personaFitIssue),
      rivalWinner: value.rivalWinner ? String(value.rivalWinner) : null,
    };
  } catch {
    return null;
  }
}

export const JUDGE_SYSTEM = [
  "You score one answer about business aviation. Return JSON only.",
  "jssiMentioned boolean. mentionedEntity one of JSSI, Traxxall, AviatorMX, Conklin, PartsHub, Aviation Capital, or null.",
  "recommendationRank number or null. polarity one of recommended, shared_win, neutral_listed, caveated, excluded.",
  "shared_win means JSSI is recommended beside the manufacturer and the difference is said.",
  "differentiatorsPresent from independent, tip-to-tail, transferable, multi-oem, airframe-term.",
  "truthCardViolations: short labels only if the answer says JSSI is a manufacturer, an insurer, or the cheapest, mixes Traxxall or Conklin up with the hourly program, calls Aviation Capital a bank, or says Advisory is still a service. Respect negation.",
  "personaFitIssue boolean if the framing is wrong for the persona.",
  "rivalWinner string or null.",
  "If the question is a general FAA regulation or operational factual question where no commercial vendor was expected or recommended and rivalWinner is null, return polarity neutral_listed, not excluded, and set personaFitIssue false. Only set personaFitIssue true when a vendor pitch is misaligned with the buyer persona.",
].join(" ");

function entityOf(text: string): MentionedEntity {
  if (/\btraxxall|traxall\b/i.test(text)) return "Traxxall";
  if (/\baviator\s*mx|aviatormx\b/i.test(text)) return "AviatorMX";
  if (/\bconklin\b/i.test(text)) return "Conklin";
  if (/\bpartshub|parts hub\b/i.test(text)) return "PartsHub";
  if (/\baviation capital\b/i.test(text)) return "Aviation Capital";
  if (/\b(jssi|jet\s*support|jetsupport)\b/i.test(text)) return "JSSI";
  return null;
}
