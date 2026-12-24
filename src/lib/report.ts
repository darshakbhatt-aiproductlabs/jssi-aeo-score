import { useApp, type Analysis, type AnswerRow } from "@/lib/store";
import { peers } from "@/data/peers";
import { brandAt, brandTest, brandToken } from "@/lib/brands";
import { isOwned } from "@/lib/owned";
import { pack } from "@/data/prompts";
import { canonicalHub, cleanUrl, deepestOwned, sourceKind, sourceLabel } from "@/lib/score";
import { analyzeRun, JUDGE_FALSE, type Intel } from "@/lib/intelligence";
import { fanBoard, fanFrom, type Fan } from "@/lib/fan";
import { isRegulatoryQuestion, isRegulatoryUrl } from "@/lib/judge";
import { personaLabel } from "@/data/market";
import { unitOfPrompt } from "@/lib/field";
import type { Bu } from "@/data/bus";

export type Standing = {
  name: string;
  you: boolean;
  firstPicks: number;
  shortlisted: number;
  avgRank: number | null;
  score: number;
};

export type Band = {
  label: string;
  weight: number;
  questions: number;
  firstPick: number;
  shortlisted: number;
  cited: number;
  what: string;
};

export type PeerNote = {
  name: string;
  withYou: number;
  tookBuy: number;
  line: string;
};

export type Loss = {
  text: string;
  intent: string;
  weight: number;
  asr: boolean;
  reason: string;
  kind: "Article" | "Citation" | "Page";
  url: string;
};

export type Play = {
  question: string;
  intent: string;
  weight: number;
  reason: string;
  steps: string[];
  sources: { host: string; kind: string; url: string; rank: number }[];
  yourRank: number | null;
  ahead: { host: string; kind: string; url: string; rank: number }[];
  url: string;
  needle: string;
};

export type Report = {
  runName: string;
  engine: string;
  unit: string;
  partial: boolean;
  done: number;
  expected: number;
  n: number;
  share: number;
  named: number;
  cited: number;
  first: number;
  missing: number;
  you: Standing;
  standings: Standing[];
  narrative: string;
  bands: Band[];
  peers: PeerNote[];
  domains: { host: string; kind: string; count: number }[];
  ownedUrls: { url: string; question: string }[];
  losses: Loss[];
  actions: string[];
  plays: Play[];
  articles: { title: string; url: string; why: string }[];
  backlinks: { host: string; count: number; note: string }[];
  brief: string;
  intel: Intel;
  audits: QuestionAudit[];
  responses: number;
  repeats: number;
  modelCount: number;
  consistency: number | null;
  flagged: number;
  queues: WorkQueues;
  secondRead: {
    question: string;
    same: boolean;
    primary: string;
    other: string;
    primaryAnswer: string;
    otherAnswer: string;
    primaryModel: string;
    otherModel: string;
    insight: string;
    primaryNamed: boolean;
    primaryFirst: boolean;
    primaryCited: boolean;
    otherNamed: boolean;
    otherFirst: boolean;
    otherCited: boolean;
  }[];
  fan: ReturnType<typeof fanBoard>;
};

export type FlagId = "top" | "co" | "diff" | "nolink" | "dropped" | "missed" | "error" | "listed" | "regulatory";

export type WorkQuestion = {
  promptId: string;
  question: string;
  intent: string;
  weight: number;
  status: FlagId;
  why: string;
};

export type UpdateCard = {
  url: string;
  badge: "AI Read & Dropped" | "Matched Live Page";
  questions: WorkQuestion[];
  checklist: string[];
  compareUrl: string | null;
};

export type HubCard = {
  url: string;
  title: string;
  proof: string;
  questions: WorkQuestion[];
  checklist: string[];
};

export type OutreachCard = {
  url: string;
  host: string;
  questions: number;
  note: string;
};

export type WorkQueues = {
  update: UpdateCard[];
  hubs: HubCard[];
  trade: OutreachCard[];
  brokers: OutreachCard[];
  oems: OutreachCard[];
};

export type AuditModel = {
  name: string;
  named: number;
  cited: number;
  recommended: number;
  n: number;
  rows: AnswerRow[];
};

export type QuestionAudit = {
  promptId: string;
  question: string;
  intent: string;
  weight: number;
  asr: boolean;
  persona: string;
  moment: string;
  bu: Bu;
  passes: number;
  named: number;
  cited: number;
  recommended: number;
  status: FlagId;
  severity: number;
  why: string;
  needs: string[];
  models: AuditModel[];
  follows: AnswerRow[];
  sources: { url: string; host: string; label: string }[];
  proposedUrl: string;
  targetKind: "read" | "hub" | "none";
  targetTitle: string;
  targetProof: string;
};

export function responseMath(run: { rows?: AnswerRow[]; expected?: number }) {
  const rows = run.rows ?? [];
  const scored = rows.filter((row) => (row.turn ?? 1) === 1);
  const questions = new Set(scored.map((row) => row.promptId)).size;
  const primary = new Map<string, number>();
  let second = false;
  for (const row of scored) {
    if (row.read === "second") second = true;
    else primary.set(row.promptId, (primary.get(row.promptId) ?? 0) + 1);
  }
  const repeats = Math.max(1, ...primary.values(), 0);
  return {
    questions,
    responses: rows.length,
    repeats,
    models: second ? 2 : 1,
    followUps: rows.filter((row) => row.turn === 2).length,
    expected: run.expected ?? rows.length,
  };
}

export function responseLine(math: ReturnType<typeof responseMath>) {
  const factors: string[] = [];
  if (math.models > 1) factors.push(`${math.models} models`);
  if (math.repeats > 1) factors.push(`${math.repeats} repeats`);
  const extra = math.followUps ? `${factors.length ? " + " : ""}${math.followUps} follow-up${math.followUps === 1 ? "" : "s"}` : "";
  const eq = factors.length || extra ? ` (${factors.join(" × ")}${extra})` : "";
  return `${math.questions} question${math.questions === 1 ? "" : "s"} · ${math.responses} response${math.responses === 1 ? "" : "s"}${eq}`;
}

const FLAG_SEVERITY: Record<FlagId, number> = {
  error: 5,
  missed: 4,
  dropped: 4,
  nolink: 3,
  diff: 2,
  listed: 0,
  regulatory: 0,
  co: 0,
  top: 0,
};

export const FLAG_LABEL: Record<FlagId, string> = {
  top: "Pass — Top Pick",
  co: "Pass — Co-Recommended",
  diff: "Flag — Missing Differentiator",
  nolink: "Flag — Mentioned, No Link",
  dropped: "Flag — Read & Dropped",
  missed: "Flag — Missed",
  error: "Flag — Fact Error / Wrong Pitch",
  listed: "Noted — Listed",
  regulatory: "Noted — Regulatory",
};

export function buildAudits(input: Analysis): QuestionAudit[] {
  const run = withRows(input);
  const primary = groupRows(run.rows.filter((row) => row.read !== "second" && (row.turn ?? 1) === 1));
  const second = groupRows(run.rows.filter((row) => row.read === "second" && (row.turn ?? 1) === 1));
  const follow = groupRows(run.rows.filter((row) => row.turn === 2));
  return [...primary.entries()].map(([id, passes]) => auditQuestion(id, passes, second.get(id) ?? [], follow.get(id) ?? []));
}

const BANDS: { label: string; weight: number; intents: string[] }[] = [
  { label: "Compare — who should I choose", weight: 4, intents: ["Compare"] },
  { label: "Best of — shortlist", weight: 3, intents: ["Best of"] },
  { label: "Judgment — trust, resale, AOG, process, switch", weight: 2, intents: ["Trust", "Transfer", "AOG", "Process", "Switch"] },
  { label: "Lookup — cost and facts", weight: 1, intents: ["Cost"] },
];

type Brand = { name: string; test: (text: string) => boolean };

const YOU = /\b(jssi|jet\s*support|jetsupport)\b/i;

export function buildReport(input: Analysis, unitLabel: string): Report {
  const run = withRows(input);
  const math = responseMath(run);
  const audits = buildAudits(run);
  const rows = [...groupRows(run.rows.filter((row) => row.read !== "second" && (row.turn ?? 1) === 1)).values()].map(rollup);
  const second = [...groupRows(run.rows.filter((row) => row.read === "second" && (row.turn ?? 1) === 1)).values()].map(rollup);
  const brands = brandsFor(run);
  const perQuestion = rows.map((row) => readQuestion(row, brands));
  const standings = scoreBrands(brands, perQuestion);
  const you = standings.find((s) => s.you) ?? emptyStanding("JSSI", true);
  const others = standings.filter((s) => !s.you);
  const best = others.reduce((top, s) => (s.score > top.score ? s : top), others[0] ?? emptyStanding("Field", false));
  const n = audits.length;
  const named = audits.filter((item) => item.models.some((model) => model.n > 0 && model.named * 2 >= model.n)).length;
  const cited = audits.filter((item) => item.models.some((model) => model.n > 0 && model.cited * 2 >= model.n)).length;
  const first = audits.filter((item) => item.status === "top" || item.status === "co" || item.models.some((model) => model.n > 0 && model.recommended * 2 >= model.n)).length;
  const missing = audits.filter((item) => item.status === "missed" || item.status === "error").length;
  const flagged = audits.filter((item) => item.severity > 0).length;
  const share = n ? Math.round((named / n) * 100) : 0;
  const consistency = math.repeats > 1 && n ? Math.round((audits.reduce((sum, item) => sum + item.named / item.passes, 0) / n) * 100) : null;
  const expected = math.expected;
  const responses = math.responses;
  const bands = BANDS.map((band) => bandOf(band, rows)).filter((band) => band.questions > 0);
  const losses = audits
    .filter((item) => item.severity > 0)
    .map((item) => ({
      text: item.question,
      intent: item.intent,
      weight: item.weight,
      asr: item.asr,
      reason: item.why,
      kind: (item.status === "nolink" ? "Citation" : item.status === "error" ? "Page" : "Article") as Loss["kind"],
      url: item.proposedUrl,
    }));
  const peersNext = peerNotes(others, perQuestion, n);
  const domains = domainCounts(rows);
  const ownedUrls = rows.flatMap((row) => row.sources.filter((url) => isOwned(url)).map((url) => ({ url, question: row.text })));
  const articles = losses.slice(0, 5).map((loss) => ({ title: articleTitle(loss.text), url: loss.url, why: loss.reason }));
  const backlinks = domains
    .filter((d) => d.kind === "Rival" || d.kind === "Trade")
    .slice(0, 5)
    .map((d) => ({
      host: d.host,
      count: d.count,
      note: d.kind === "Rival" ? "A competitor page was cited instead of a JSSI page." : "A trade article was cited. A dated JSSI page in the same wording is the page to publish.",
    }));
  const intel = analyzeRun(rows, run.rivals);
  const queues = buildQueues(audits, unitLabel);
  const plays = playsFrom(queues);
  const actions = actionLines(queues);
  const narrative = narrate(you, best, bands, n);
  const secondRead = second.map((row) => comparePair(row, rows.find((item) => item.promptId === row.promptId), run.model || "Model 1"));
  const brief = briefText({ run, unitLabel, n, first, named, cited, flagged, jobsHeld: intel.jobsHeld, jobsOpen: intel.jobs.filter((job) => job.result !== "empty").length, queues, secondRead, math, consistency });

  return {
    runName: run.name || "Glance",
    engine: run.model || rows[0]?.engine || "ChatGPT",
    unit: unitLabel,
    partial: run.status === "error" || run.status === "running" || (run.status !== "done" && expected > 0 && responses < expected),
    done: responses,
    expected,
    n,
    share,
    named,
    cited,
    first,
    missing,
    you,
    standings,
    narrative,
    bands,
    peers: peersNext,
    domains,
    ownedUrls,
    losses,
    actions,
    plays,
    articles,
    backlinks,
    brief,
    intel,
    audits,
    responses,
    repeats: math.repeats,
    modelCount: math.models,
    consistency,
    flagged,
    queues,
    secondRead,
    fan: fanBoard(run.rows.filter((row) => (row.turn ?? 1) === 1)),
  };
}

function brandsFor(run: Analysis): Brand[] {
  const list: Brand[] = [{ name: "JSSI", test: (text) => YOU.test(text) }];
  const seen = new Set(["jssi"]);
  for (const name of run.rivals) {
    const key = name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    const test = matcher(name);
    if (!test) continue;
    seen.add(key);
    list.push({ name: name.trim(), test });
  }
  for (const peer of peers) {
    const key = peer.name.toLowerCase();
    if (seen.has(key)) continue;
    const test = matcher(peer.name);
    if (!test) continue;
    if (list.some((brand) => brand.test(peer.name) || test(brand.name))) continue;
    if (!run.rows.some((row) => test(row.answer))) continue;
    seen.add(key);
    list.push({ name: shortName(peer.name), test });
  }
  return list;
}

function matcher(name: string) {
  return brandTest(name);
}

function shortName(name: string) {
  return name.length > 32 ? `${name.slice(0, 30)}…` : name;
}

function readQuestion(row: AnswerRow, brands: Brand[]) {
  const mentioned = brands.filter((brand) => brand.test(row.answer));
  const youFirst = row.firstPick;
  let buyer = youFirst ? "JSSI" : "";
  if (!buyer) {
    const rival = mentioned.find((brand) => !brand.name.startsWith("JSSI") && recommended(row.answer, brand.name));
    if (rival) buyer = rival.name;
  }
  const order = mentioned
    .map((brand) => ({ name: brand.name, at: indexOfBrand(row.answer, brand.name) }))
    .sort((a, b) => a.at - b.at);
  if (buyer) {
    const rest = order.filter((item) => item.name !== buyer);
    order.splice(0, order.length, { name: buyer, at: 0 }, ...rest);
  }
  const rank = new Map(order.map((item, i) => [item.name, i + 1]));
  return { row, mentioned: mentioned.map((b) => b.name), buyer, rank };
}

function recommended(text: string, name: string) {
  const token = brandToken(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rec = new RegExp(`(?:recommend|i(?:'d| would) (?:choose|go with)|best (?:choice|option)|clear(?:est)? (?:choice|winner))[^\\n]{0,80}\\b${token}`, "i");
  const after = new RegExp(`\\b${token}[^\\n]{0,60}\\b(?:is the better|is the strongest|wins|is preferable|stands out)`, "i");
  return rec.test(text) || after.test(text);
}

function indexOfBrand(text: string, name: string) {
  return brandAt(text, name);
}

function scoreBrands(
  brands: Brand[],
  questions: { row: AnswerRow; mentioned: string[]; buyer: string; rank: Map<string, number> }[],
): Standing[] {
  return brands
    .map((brand) => {
      let firstPicks = 0;
      let shortlisted = 0;
      let score = 0;
      const ranks: number[] = [];
      for (const q of questions) {
        const onList = q.mentioned.includes(brand.name);
        const won = q.buyer === brand.name;
        if (won) {
          firstPicks += 1;
          score += q.row.weight * 3;
          ranks.push(1);
        } else if (onList) {
          shortlisted += 1;
          score += q.row.weight;
          const rank = q.rank.get(brand.name);
          if (rank) ranks.push(rank);
        }
        if (brand.name === "JSSI" && q.row.cited) score += q.row.weight;
      }
      if (!firstPicks && !shortlisted && brand.name !== "JSSI") return null;
      return {
        name: brand.name,
        you: brand.name === "JSSI",
        firstPicks,
        shortlisted,
        avgRank: ranks.length ? Math.round((ranks.reduce((s, n) => s + n, 0) / ranks.length) * 10) / 10 : null,
        score,
      };
    })
    .filter((s): s is Standing => Boolean(s))
    .sort((a, b) => b.score - a.score || b.firstPicks - a.firstPicks || a.name.localeCompare(b.name));
}

function bandOf(band: { label: string; weight: number; intents: string[] }, rows: AnswerRow[]): Band {
  const mine = rows.filter((row) => band.intents.includes(row.intent));
  const firstPick = mine.filter((row) => row.firstPick).length;
  const shortlisted = mine.filter((row) => row.named && !row.firstPick).length;
  const cited = mine.filter((row) => row.cited).length;
  return {
    label: band.label,
    weight: band.weight,
    questions: mine.length,
    firstPick,
    shortlisted,
    cited,
    what: bandAdvice(band.label, mine.length, firstPick, shortlisted, cited),
  };
}

function bandAdvice(label: string, n: number, first: number, named: number, cited: number) {
  if (!n) return "";
  if (first === n && cited === n) return "This band is holding. Keep the page current and dated.";
  if (label.startsWith("Compare") && first === 0) {
    return named
      ? "You were named and a rival was the buy. Write a dated head-to-head in this wording. Winning a cheaper question does not cover this."
      : "Not in the answer on a head-to-head. This is the page to write first. Compare is weighted 4×.";
  }
  if (first === 0 && named === 0) return "Not on the shortlist in this band. A page in the buyer’s wording is the fix.";
  if (cited === 0 && named > 0) return "Named, and never with a jetsupport.com URL. The model knows the brand and cites someone else.";
  if (first > 0 && cited < first) return "You won the sentence and were not the source. Add a page the model can quote.";
  return "Mixed. The misses below say whether this is a missing page or a citation gap.";
}

function lossOf(row: AnswerRow, q: { buyer: string; mentioned: string[] } | undefined): Loss | null {
  const held = row.firstPick && row.cited;
  if (held) return null;
  const url = hubFor(row.promptId, row.intent).url;
  if (row.missing && row.asr) {
    return { text: row.text, intent: row.intent, weight: row.weight, asr: true, kind: "Page", url, reason: "Spoken typo, and JSSI is absent. People ask it this way out loud. The clean page has to match the messy wording too." };
  }
  if (!row.firstPick && q && q.buyer && q.buyer !== "JSSI") {
    return { text: row.text, intent: row.intent, weight: row.weight, asr: row.asr, kind: "Article", url, reason: `${q.buyer} was the buy. This is a question you can answer. It is not a brand-awareness gap.` };
  }
  if (row.missing) {
    return { text: row.text, intent: row.intent, weight: row.weight, asr: row.asr, kind: "Article", url, reason: row.weight >= 3 ? "Not in the answer on a high-weight question. Publish the answer in this wording." : "Not in the answer. Lower weight than a compare, still a page if the fact is yours." };
  }
  if (row.firstPick && !row.cited) {
    return { text: row.text, intent: row.intent, weight: row.weight, asr: row.asr, kind: "Citation", url, reason: "You were the recommendation and jetsupport.com was not the source. The gap is the URL, not the mention." };
  }
  if (row.named && !row.cited) {
    return { text: row.text, intent: row.intent, weight: row.weight, asr: row.asr, kind: "Citation", url, reason: "Named, with no jetsupport.com URL. Fill the citation. Do not write a brochure." };
  }
  return null;
}

function peerNotes(others: Standing[], questions: { mentioned: string[]; buyer: string }[], n: number): PeerNote[] {
  return others.slice(0, 5).map((peer) => {
    const withYou = questions.filter((q) => q.mentioned.includes("JSSI") && q.mentioned.includes(peer.name)).length;
    const tookBuy = questions.filter((q) => q.buyer === peer.name).length;
    const line =
      tookBuy > 0
        ? `${peer.name} took the buy on ${tookBuy} of ${n} and sat next to you on ${withYou}. That is the peer to answer on a page.`
        : withYou > 0
          ? `${peer.name} is named with you on ${withYou} of ${n} and did not take the buy. Shortlist peer, not the first chase.`
          : `${peer.name} showed up without you. Score ${peer.score}.`;
    return { name: peer.name, withYou, tookBuy, line };
  });
}

function domainCounts(rows: AnswerRow[]) {
  const map = new Map<string, { host: string; kind: string; count: number }>();
  for (const row of rows) {
    const seen = new Set<string>();
    for (const url of row.sources) {
      const host = hostOf(url);
      if (!host || seen.has(host)) continue;
      seen.add(host);
      const kind = sourceKind(url);
      const cur = map.get(host) ?? { host, kind, count: 0 };
      cur.count += 1;
      map.set(host, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

function buildPlays(rows: AnswerRow[], claims: Intel["claims"]): Play[] {
  const plays: Play[] = [];
  for (const row of rows) {
    const sources = sourceSeats(row);
    const yours = sources.find((seat) => seat.kind === "Owned");
    const yourRank = yours?.rank ?? null;
    const ahead = yourRank ? sources.filter((seat) => seat.rank < yourRank) : sources;
    const claim = claims.find((item) => item.question === row.text && item.verdict !== "exclusive" && item.verdict !== "shared");
    const bad = claim && ["wrong", "wrong-argument", "closed-out", "shared-thin"].includes(claim.verdict);
    const held = Boolean(yours) && yourRank === 1 && !row.missing && !bad;
    if (held) continue;
    const reason = playReason(row, claim, ahead, yourRank);
    plays.push({
      question: row.text,
      intent: row.intent,
      weight: row.weight,
      reason,
      steps: playSteps(row, ahead, yourRank),
      sources,
      yourRank,
      ahead: ahead.map((seat) => ({ host: seat.host, kind: seat.kind, url: seat.url, rank: seat.rank })),
      url: hubFor(row.promptId, row.intent).url,
      needle: mustSay(row).slice(0, 90),
    });
  }
  return plays.sort((a, b) => b.weight - a.weight || b.ahead.length - a.ahead.length);
}

function sourceSeats(row: AnswerRow) {
  const seen = new Set<string>();
  const seats: Play["sources"] = [];
  for (const url of row.sources) {
    const host = hostOf(url);
    if (!host || seen.has(host)) continue;
    seen.add(host);
    seats.push({ host, kind: sourceKind(url), url, rank: seats.length + 1 });
  }
  return seats;
}

function playReason(
  row: AnswerRow,
  claim: Intel["claims"][number] | undefined,
  ahead: Play["sources"],
  yourRank: number | null,
) {
  if (claim && ["wrong", "wrong-argument", "closed-out", "shared-thin"].includes(claim.verdict)) return `Core reason: ${claim.note}`;
  if (row.missing) return "Core reason: JSSI is not in the answer. The model answered from other pages. This is absence, not a close loss.";
  if (!yourRank) {
    const lead = ahead[0];
    return lead
      ? `Core reason: JSSI is in the sentence and not in the sources. ${lead.host} is source rank 1 (${lead.kind}). The mention is not a citation.`
      : "Core reason: JSSI may be named, and no URL was attached. There is no source to outrank until a page exists.";
  }
  return `Core reason: jetsupport.com is source rank ${yourRank}. ${ahead.map((seat) => seat.host).join(", ")} ${ahead.length === 1 ? "was kept" : "were kept"} ahead of it.`;
}

function playSteps(row: AnswerRow, ahead: Play["sources"], yourRank: number | null) {
  const title = articleTitle(row.text);
  const line = mustSay(row);
  return [
    `Publish one page. Title it with the question, word for word: “${title}”.`,
    `The first paragraph has to say this, and nothing softer: ${line}`,
    ahead.length
      ? `On this question the model kept these pages, in this order: ${ahead.map((seat) => `${seat.rank}. ${seat.host} (${seat.kind}) ${seat.url}`).join(" · ")}. A source is a page the model searched and chose to attach. It is not a link you bought.`
      : "No URL was attached. There is no host to chase and no backlink that fixes it. The page is the whole job.",
    yourRank
      ? `An owned page is already source rank ${yourRank}. The next run should move it ahead of ${ahead[0]?.host ?? "the page in front"}.`
      : "No owned page was in the set the model kept.",
    "Re-run this exact question. It is done only when an owned URL is attached and the first paragraph above is in the answer.",
  ];
}

function mustSay(row: AnswerRow) {
  if (row.intent === "Compare" || row.intent === "Best of") return "JSSI is independent of the manufacturer. It can cover engines, airframe and APU together. An engine program’s funds normally transfer with the aircraft. Do not say it wins by being cheaper.";
  if (row.intent === "AOG") return "Who is called, what is shipped, and that this is not the manufacturer’s desk. For a part, say whether it is in stock, the tag, and when it ships.";
  if (row.intent === "Transfer") return "An engine program is normally perpetual and the funds transfer with the aircraft. Airframe coverage is a term, usually five or ten years.";
  if (row.intent === "Trust") return "JSSI does not build the engine. The manufacturer still supports it. The program is who plans the event and who pays.";
  if (row.intent === "Cost") return "If the number is an aircraft cost, say it comes from Conklin, not from a program rate. If it is a program, publish the basis. Do not say JSSI is the cheapest.";
  if (row.persona === "technician") return "In stock, the tag, and when it ships. Do not open with the hourly program.";
  if (row.persona === "broker") return "The fact that makes a broker look informed. Do not ask them to sell JSSI.";
  return "Answer the question in the first paragraph, name the business unit, and do not open with a slogan.";
}

function narrate(you: Standing, best: Standing | undefined, bands: Band[], n: number) {
  if (!n) return "No answers yet. The report starts when the first batch comes back.";
  const compare = bands.find((b) => b.label.startsWith("Compare"));
  const lead = !best || you.score > best.score;
  const tied = best && you.score === best.score;
  const scoreLine = lead
    ? `You lead on weighted score (${you.score} vs ${best?.score ?? 0}).`
    : tied
      ? `Weighted score is tied at ${you.score}.`
      : `${best?.name ?? "A peer"} leads on weighted score (${best?.score ?? 0} vs your ${you.score}).`;
  if (you.score === 0 && (!best || best.score === 0)) {
    return "Nobody in this run took a first pick the scorer could see. The score is zero across the field. The gap is absence, not a close loss.";
  }
  if (compare && compare.questions && compare.firstPick === 0) {
    return `${scoreLine} You still lost every compare. A rival was the buy. Compare is weighted 4×, so those losses outweigh lighter wins.`;
  }
  if (!lead && you.firstPicks > 0) {
    return `${scoreLine} Your points are real, and they are not on the questions a buyer uses to choose.`;
  }
  return scoreLine;
}

function comparePair(row: AnswerRow, primary: AnswerRow | undefined, primaryModel: string) {
  const seat = (item: AnswerRow | undefined) => (!item ? "No answer" : item.firstPick ? "First pick" : item.named ? "Named" : "Absent");
  const primarySeat = seat(primary);
  const otherSeat = seat(row);
  const same = Boolean(primary && primary.named === row.named && primary.firstPick === row.firstPick && primary.cited === row.cited);
  let insight = "Both models give JSSI the same seat and the same citation. This question is stable.";
  if (!primary) insight = "The first model has no answer for this question.";
  else if (primary.named !== row.named) insight = primary.named ? "Only the first model names JSSI. Do not brief the model that leaves it out." : "Only the second model names JSSI. Do not brief the model that leaves it out.";
  else if (primary.cited !== row.cited) insight = primary.cited ? "Both name JSSI. Only the first model cites jetsupport.com." : "Both name JSSI. Only the second model cites jetsupport.com.";
  else if (primary.firstPick !== row.firstPick) insight = "They do not agree who the buyer should choose. Treat this question as unsettled.";
  return {
    question: row.text,
    same,
    primary: primarySeat,
    other: otherSeat,
    primaryAnswer: primary?.answer ?? "",
    otherAnswer: row.answer,
    primaryModel,
    otherModel: row.engine || "Model 2",
    insight,
    primaryNamed: Boolean(primary?.named),
    primaryFirst: Boolean(primary?.firstPick),
    primaryCited: Boolean(primary?.cited),
    otherNamed: Boolean(row.named),
    otherFirst: Boolean(row.firstPick),
    otherCited: Boolean(row.cited),
  };
}

function briefText(input: {
  run: Analysis;
  unitLabel: string;
  n: number;
  first: number;
  named: number;
  cited: number;
  flagged: number;
  jobsHeld: number;
  jobsOpen: number;
  queues: WorkQueues;
  secondRead: Report["secondRead"];
  math: ReturnType<typeof responseMath>;
  consistency: number | null;
}) {
  const update = input.queues.update.map((card, index) => `${index + 1}. Update ${card.url} (${card.badge})\n   ${card.questions.map((item) => item.question).join(" · ")}`);
  const hubs = input.queues.hubs.map((card, index) => `${index + 1}. ${card.title}\n   ${card.url}\n   ${card.questions.map((item) => item.question).join(" · ")}\n   Proof: ${card.proof}`);
  const trade = input.queues.trade.map((card) => `- ${card.url} · ${card.questions} question${card.questions === 1 ? "" : "s"}. ${card.note}`);
  const brokers = input.queues.brokers.map((card) => `- ${card.url} · ${card.questions} question${card.questions === 1 ? "" : "s"}. ${card.note}`);
  const oems = input.queues.oems.map((card) => `- ${card.url} · ${card.questions} question${card.questions === 1 ? "" : "s"}. ${card.note}`);
  const split = input.secondRead.filter((row) => !row.same);
  return [
    `${input.run.name || "Glance"} · ${input.unitLabel} · ${input.run.model || "ChatGPT"}`,
    responseLine(input.math),
    `Mentioned on ${input.named} of ${input.n} questions${input.consistency != null ? ` (${input.consistency}% repeat consistency)` : ""}. A JSSI website was linked on ${input.cited} of ${input.n}. Recommended on ${input.first} of ${input.n}. ${input.flagged} question${input.flagged === 1 ? "" : "s"} need action.`,
    input.jobsOpen ? `Buyer decision stages in good shape: ${input.jobsHeld} of ${input.jobsOpen}.` : "",
    "Pages to update",
    ...(update.length ? update : ["None. No flagged question already has a live page the model read."]),
    "New hubs needed",
    ...(hubs.length ? hubs : ["None."]),
    "Third-party outreach",
    ...(trade.length ? ["Trade press", ...trade] : []),
    ...(brokers.length ? ["Brokers and valuation", ...brokers] : []),
    ...(oems.length ? ["OEM fact sheets — category reference, do not try to outrank", ...oems] : []),
    !trade.length && !brokers.length && !oems.length ? "No third-party URL to brief." : "",
    input.secondRead.length
      ? split.length
        ? `Two models disagree on ${split.length} of ${input.secondRead.length} questions. Do not brief a split as settled.`
        : `Two models agree on all ${input.secondRead.length} questions.`
      : "",
    ...split.slice(0, 4).map((row) => `- ${row.question}: ${row.insight}`),
  ]
    .filter(Boolean)
    .join("\n");
}

function articleTitle(question: string) {
  const clean = question.replace(/\{RIVALS\}/g, "the alternatives").replace(/\s+/g, " ").trim();
  return clean.length > 90 ? `${clean.slice(0, 88)}…` : clean;
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function emptyStanding(name: string, you: boolean): Standing {
  return { name, you, firstPicks: 0, shortlisted: 0, avgRank: null, score: 0 };
}

function withRows(run: Analysis): Analysis {
  return { ...run, rows: (run.rows ?? []).map(safeRow) };
}

function safeRow(row: AnswerRow): AnswerRow {
  const sources = Array.isArray(row?.sources) ? row.sources.map((url) => cleanUrl(url)).filter(Boolean) : [];
  const named = Boolean(row?.named);
  const cited = Boolean(row?.cited);
  const judge = row?.judge
    ? {
        ...row.judge,
        differentiatorsPresent: row.judge.differentiatorsPresent ?? [],
        truthCardViolations: row.judge.truthCardViolations ?? [],
        jssiMentioned: Boolean(row.judge.jssiMentioned),
        personaFitIssue: Boolean(row.judge.personaFitIssue),
      }
    : undefined;
  const fan = row?.fan
    ? {
        gap: row.fan.gap ?? "unknown",
        form: row.fan.form ?? "none",
        queries: row.fan.queries ?? [],
        read: (row.fan.read ?? []).map((url) => cleanUrl(url)).filter(Boolean),
        cites: (row.fan.cites ?? []).filter((cite) => cite?.url).map((cite) => ({ ...cite, url: cleanUrl(cite.url) })),
      }
    : undefined;
  return {
    ...row,
    promptId: row?.promptId || "row",
    text: row?.text || "",
    intent: row?.intent || "",
    weight: row?.weight || 1,
    asr: Boolean(row?.asr),
    engine: row?.engine || "",
    answer: row?.answer || "",
    live: Boolean(row?.live),
    named,
    cited,
    firstPick: Boolean(row?.firstPick),
    missing: row?.missing ?? (!named && !cited),
    sources,
    judge,
    fan,
  };
}

function groupRows(rows: AnswerRow[]) {
  const map = new Map<string, AnswerRow[]>();
  for (const row of rows) {
    const list = map.get(row.promptId) ?? [];
    list.push(row);
    map.set(row.promptId, list);
  }
  return map;
}

function rollup(group: AnswerRow[]): AnswerRow {
  const base = group[0];
  const n = group.length;
  const named = group.filter((row) => row.named).length * 2 >= n;
  const cited = group.filter((row) => row.cited).length * 2 >= n;
  const firstPick = group.filter((row) => isTopPass(row)).length * 2 >= n;
  const sources = [...new Set(group.flatMap((row) => row.sources))];
  const queries = [...new Set(group.flatMap((row) => row.fan?.queries ?? []))];
  const read = [...new Set(group.flatMap((row) => row.fan?.read ?? []))];
  const cites = mergeCites(group);
  const fan: Fan = fanFrom({ named, cited, queries, read, cites });
  if (group.some(isDroppedPass) && group.filter((row) => row.cited).length < n) fan.gap = "synthesis";
  const judge = group.find((row) => row.judge?.truthCardViolations.length)?.judge ?? group.find((row) => row.judge?.personaFitIssue)?.judge ?? group.find((row) => row.judge)?.judge;
  return { ...base, named, cited, firstPick, missing: !named && !cited, sources, fan, judge };
}

function mergeCites(group: AnswerRow[]) {
  const seen = new Set<string>();
  const cites: { url: string; title: string; role?: "jssi-claim" | "rival-claim" | "background" }[] = [];
  for (const row of group) {
    for (const cite of row.fan?.cites ?? []) {
      if (!cite.url || seen.has(cite.url)) continue;
      seen.add(cite.url);
      cites.push(cite);
    }
  }
  return cites;
}

function isTopPass(row: AnswerRow) {
  if (row.judge) return row.judge.polarity === "recommended" || (row.judge.polarity === "shared_win" && row.judge.recommendationRank === 1);
  return row.firstPick;
}

function isCoPass(row: AnswerRow) {
  return Boolean(row.judge && row.judge.polarity === "shared_win" && row.judge.differentiatorsPresent.length > 0);
}

function isDroppedPass(row: AnswerRow) {
  const readOwned = (row.fan?.read ?? []).some((url) => isOwned(url));
  return row.fan?.gap === "synthesis" || (readOwned && !row.cited);
}

function isRegulatoryPass(row: AnswerRow) {
  if (!isRegulatoryQuestion(row.text)) return false;
  if (row.named || row.cited || row.judge?.jssiMentioned) return false;
  const urls = [...(row.sources ?? []), ...(row.fan?.cites ?? []).map((cite) => cite.url), ...(row.fan?.read ?? [])].filter(Boolean);
  const commercial = urls.filter((url) => !isRegulatoryUrl(url));
  if (urls.some((url) => isRegulatoryUrl(url)) && commercial.length === 0) return true;
  return /paper logbook|part\s*91|under faa rules/i.test(row.text);
}

function statusOf(passes: AnswerRow[]): FlagId {
  if (!passes.length) return "missed";
  const n = passes.length;
  const named = passes.filter((row) => row.named || row.judge?.jssiMentioned).length;
  const cited = passes.filter((row) => row.cited).length;
  const majority = (count: number) => count * 2 >= n;
  const anyViolation = passes.some((row) => (row.judge?.truthCardViolations?.length ?? 0) > 0);
  const regulatory = passes.filter(isRegulatoryPass).length;
  if (!anyViolation && named === 0 && regulatory * 2 >= n) return "regulatory";
  const violations = anyViolation && passes.some((row) => (row.judge?.truthCardViolations?.length ?? 0) > 0 && (row.named || row.judge?.jssiMentioned));
  const wrongPitch = named > 0 && majority(passes.filter((row) => (row.named || row.judge?.jssiMentioned) && row.judge?.personaFitIssue).length);
  if (violations || wrongPitch) return "error";
  if (!majority(named) && !majority(cited)) return "missed";
  if (passes.some(isDroppedPass) && cited < n) return "dropped";
  if (majority(passes.filter((row) => row.judge?.polarity === "recommended").length)) return "top";
  if (majority(passes.filter(isCoPass).length)) return "co";
  if (majority(passes.filter(isTopPass).length)) return "top";
  if (majority(named) && cited === 0) return "nolink";
  if (passes.some((row) => row.judge?.polarity === "caveated" || (row.judge?.polarity === "shared_win" && row.judge.differentiatorsPresent.length === 0))) return "diff";
  if (majority(named) && cited > 0) return "listed";
  return "missed";
}

function whyFor(status: FlagId, passes: AnswerRow[]) {
  const rival = passes.find((row) => row.judge?.rivalWinner)?.judge?.rivalWinner;
  const violation = passes.flatMap((row) => (row.named || row.judge?.jssiMentioned ? row.judge?.truthCardViolations ?? [] : []))[0];
  if (status === "top") return "JSSI was the recommendation.";
  if (status === "co") return "JSSI was recommended beside the manufacturer, and the answer said how it is different.";
  if (status === "diff") return "JSSI was named beside the manufacturer without saying why JSSI is different.";
  if (status === "nolink") return "JSSI was named, and no JSSI website was linked.";
  if (status === "dropped") return "The model opened a JSSI page while searching and still left JSSI out of the answer.";
  if (status === "error") {
    if (violation) {
      const row = passes.find((item) => item.judge?.truthCardViolations.includes(violation));
      const sentence = row ? offending(row.answer, violation) : "";
      return `False claim: ${JUDGE_FALSE[violation] ?? violation}${sentence ? ` The answer said: “${sentence}”` : ""}`;
    }
    return "JSSI was mentioned, and the pitch does not fit this buyer.";
  }
  if (status === "regulatory") {
    const known = pack.find((item) => item.text === passes[0]?.text);
    const tie = known?.bu === "mts" ? " A Traxxall or AviatorMX page is not required for the regulation itself." : "";
    return `AI properly cited FAA/regulatory authorities. No vendor was expected and no standalone page is needed.${tie}`;
  }
  if (status === "listed") return "JSSI was named and linked, but it was not the recommendation.";
  return rival ? `${rival} was chosen instead of JSSI.` : "JSSI was not in the answer.";
}

function needsFor(status: FlagId, passes: AnswerRow[]) {
  const row = passes[0];
  if (status === "error") {
    const ids = [...new Set(passes.flatMap((item) => (item.named || item.judge?.jssiMentioned ? item.judge?.truthCardViolations ?? [] : [])))];
    const needs: string[] = [];
    if (ids.length) needs.push(`Correct the false claim: ${ids.map((id) => JUDGE_FALSE[id] ?? id).join(" ")}`);
    const price = ids.includes("cheapest") || passes.some((item) => (item.persona === "dom" || item.persona === "pilot") && (item.named || item.judge?.jssiMentioned) && item.judge?.personaFitIssue && /cheapest|lowest price/i.test(item.answer.slice(0, 240)));
    if (price) needs.push("Do not lead with price.");
    if (!needs.length) needs.push("The pitch does not fit this buyer. Say what this person actually decides.");
    return needs;
  }
  if (status === "dropped") return ["Put a 40–60 word answer in the first section of the JSSI page the model already opened.", "Make that page the one the answer links."];
  if (status === "nolink") return ["Keep the mention. Add the JSSI URL in the sentence the model can quote."];
  if (status === "diff") return ["Say the difference in one sentence: independent of the manufacturer, tip-to-tail, or the engine funds transfer at sale."];
  if (status === "missed") return [row?.intent === "Compare" || row?.intent === "Best of" ? "Answer this on the OEM vs independent hub, next to the manufacturer, and state the difference." : "Answer this on the canonical hub for this unit, in the wording of the question."];
  return [];
}

function offending(text: string, id: string) {
  const parts = text.split(/(?<=[.!?])\s+/);
  const needle = id === "cheapest" ? /cheap|price/i : /jssi|traxxall|conklin|aviation capital/i;
  const hit = parts.find((part) => needle.test(part));
  if (!hit) return "";
  return hit.length > 180 ? `${hit.slice(0, 178)}…` : hit;
}

function modelOf(rows: AnswerRow[], fallback: string): AuditModel {
  return {
    name: shortEngine(rows[0]?.engine || fallback),
    named: rows.filter((row) => row.named).length,
    cited: rows.filter((row) => row.cited).length,
    recommended: rows.filter((row) => isTopPass(row) || isCoPass(row)).length,
    n: rows.length,
    rows,
  };
}

function shortEngine(label: string) {
  return label.split("—")[0].trim() || label;
}

function auditQuestion(id: string, passes: AnswerRow[], other: AnswerRow[], follows: AnswerRow[] = []): QuestionAudit {
  const row = passes[0];
  const status = statusOf(passes);
  const sources = new Map<string, { url: string; host: string; label: string }>();
  for (const item of [...passes, ...other]) {
    const urls = [...item.sources, ...(item.fan?.cites ?? []).map((cite) => cite.url)];
    for (const url of urls) {
      if (!url || isOwned(url) || sources.has(url)) continue;
      sources.set(url, { url, host: hostOf(url), label: sourceLabel(url) });
    }
  }
  return {
    promptId: id,
    question: row.text,
    intent: row.intent,
    weight: row.weight,
    asr: row.asr,
    persona: row.persona ? personaLabel(row.persona) : "—",
    moment: row.moment ?? "",
    bu: unitOfPrompt(id, row.text, row.moment, row.intent, useApp.getState().custom.find((item) => item.id === id)?.bu),
    passes: passes.length,
    named: passes.filter((item) => item.named).length,
    cited: passes.filter((item) => item.cited).length,
    recommended: passes.filter((item) => isTopPass(item) || isCoPass(item)).length,
    status,
    severity: FLAG_SEVERITY[status],
    why: whyFor(status, passes),
    needs: needsFor(status, passes),
    models: [modelOf(passes, "Model 1"), ...(other.length ? [modelOf(other, "Model 2")] : [])],
    follows,
    sources: [...sources.values()],
    proposedUrl: regulatoryTarget(status, passes, id, row.intent).url,
    targetKind: regulatoryTarget(status, passes, id, row.intent).kind,
    targetTitle: regulatoryTarget(status, passes, id, row.intent).title,
    targetProof: regulatoryTarget(status, passes, id, row.intent).proof,
  };
}

function regulatoryTarget(status: FlagId, passes: AnswerRow[], id: string, intent: string) {
  const hub = hubFor(id, intent);
  if (status === "regulatory") return { url: "", kind: "none" as const, title: "No JSSI commercial page needed — FAA/Regulatory reference", proof: "" };
  const read = deepestOwned(passes.flatMap((item) => item.fan?.read ?? []));
  if (read) return { url: read, kind: "read" as const, title: "Update existing page (AI already read & dropped it)", proof: hub.proof };
  return { url: hub.url, kind: "hub" as const, title: hub.title, proof: hub.proof };
}

function hubFor(id: string, intent: string) {
  const known = pack.find((item) => item.id === id);
  return canonicalHub(known?.bu ?? "hcm", intent, known?.product);
}

function workQuestion(item: QuestionAudit): WorkQuestion {
  return { promptId: item.promptId, question: item.question, intent: item.intent, weight: item.weight, status: item.status, why: item.why };
}

function buildQueues(audits: QuestionAudit[], unitLabel: string): WorkQueues {
  const open = audits.filter((item) => item.status !== "regulatory" && item.severity > 0);
  const update = new Map<string, UpdateCard>();
  const hubs = new Map<string, HubCard>();
  for (const item of open) {
    const question = workQuestion(item);
    if (item.targetKind === "read" && item.proposedUrl) {
      const card = update.get(item.proposedUrl) ?? { url: item.proposedUrl, badge: "AI Read & Dropped" as const, questions: [], checklist: editChecklist(item.intent), compareUrl: null as string | null };
      card.questions.push(question);
      card.compareUrl = card.compareUrl ?? commercialUrl(item);
      update.set(item.proposedUrl, card);
    } else if (item.proposedUrl) {
      const card = hubs.get(item.proposedUrl) ?? { url: item.proposedUrl, title: item.targetTitle, proof: item.targetProof, questions: [], checklist: editChecklist(item.intent) };
      card.questions.push(question);
      hubs.set(item.proposedUrl, card);
    }
  }
  const trade = new Map<string, OutreachCard>();
  const brokers = new Map<string, OutreachCard>();
  const oems = new Map<string, OutreachCard>();
  const conklin = /conklin/i.test(unitLabel);
  for (const item of open) {
    const seen = new Set<string>();
    for (const source of item.sources) {
      if (seen.has(source.url) || source.label === "FAA / Regulatory" || source.label === "Owned") continue;
      seen.add(source.url);
      const bucket = source.label === "Trade Press" ? trade : source.label === "Broker / Valuation" ? brokers : source.label === "OEM / Competitor" ? oems : null;
      if (!bucket) continue;
      const note = source.label === "Trade Press"
        ? "Pitch an editorial update or expert commentary so JSSI is cited accurately here."
        : source.label === "Broker / Valuation"
          ? conklin
            ? "Direct peer for Conklin. Brief the broker or analyst on transferability and residual value."
            : "Brief brokers and analysts on JSSI transferability and residual-value data."
          : "Category reference. Do not try to outrank it. Counter-position on the JSSI comparison hub.";
      const card = bucket.get(source.url) ?? { url: source.url, host: source.host, questions: 0, note };
      card.questions += 1;
      bucket.set(source.url, card);
    }
  }
  const byCount = (cards: OutreachCard[]) => cards.sort((a, b) => b.questions - a.questions);
  return { update: [...update.values()], hubs: [...hubs.values()], trade: byCount([...trade.values()]), brokers: byCount([...brokers.values()]), oems: byCount([...oems.values()]) };
}

function commercialUrl(item: QuestionAudit) {
  return item.sources.find((source) => source.label === "OEM / Competitor" || source.label === "Trade Press")?.url ?? null;
}

function editChecklist(intent: string) {
  const compare = intent === "Compare" || intent === "Best of";
  return [
    "Add an H2 that matches the buyer question.",
    "Put a 40–60 word direct answer at the top of that section.",
    compare ? "Add an HTML comparison table." : "Answer in the buyer's words. Do not open with a brochure.",
    "Add FAQPage JSON-LD.",
    "Show a visible last-updated date.",
  ];
}

function playsFrom(queues: WorkQueues): Play[] {
  const pages = queues.update.map((card) => playCard(card.questions.map((item) => item.question).join(" · "), card.questions[0]?.intent ?? "", card.questions[0]?.weight ?? 1, `${card.badge}. ${card.questions.length} question${card.questions.length === 1 ? "" : "s"} belong on this page.`, card.checklist, card.url));
  const hubs = queues.hubs.map((card) => playCard(card.title, card.questions[0]?.intent ?? "", card.questions[0]?.weight ?? 1, card.questions.map((item) => item.question).join(" · "), [`Proof to include: ${card.proof}`, ...card.checklist], card.url));
  return [...pages, ...hubs];
}

function playCard(question: string, intent: string, weight: number, reason: string, steps: string[], url: string): Play {
  return { question, intent, weight, reason, steps, sources: [], yourRank: null, ahead: [], url, needle: question.slice(0, 90) };
}

function actionLines(queues: WorkQueues) {
  const lines = [
    ...queues.update.map((card) => `Pages to update: ${card.url} — ${card.questions.length} question${card.questions.length === 1 ? "" : "s"} (${card.badge}).`),
    ...queues.hubs.map((card) => `New hub: ${card.title} — ${card.url}. ${card.questions.length} question${card.questions.length === 1 ? "" : "s"}.`),
    ...queues.trade.map((card) => `Trade press: ${card.url} — cited on ${card.questions} question${card.questions === 1 ? "" : "s"}.`),
    ...queues.brokers.map((card) => `Broker or valuation: ${card.url} — cited on ${card.questions} question${card.questions === 1 ? "" : "s"}.`),
    ...queues.oems.map((card) => `OEM fact sheet: ${card.url} — category reference, do not outrank.`),
  ];
  return lines.length ? lines : ["Nothing in this run needs a page. Re-run the same questions after the next publish."];
}

function auditToPlay(item: QuestionAudit): Play {
  const ahead = item.sources
    .filter((source) => source.label !== "FAA / Regulatory")
    .map((source, index) => ({ host: source.host, kind: source.label, url: source.url, rank: index + 1 }));
  return {
    question: item.question,
    intent: item.intent,
    weight: item.weight,
    reason: item.why,
    steps: item.needs,
    sources: ahead,
    yourRank: null,
    ahead,
    url: item.proposedUrl,
    needle: item.needs[0]?.slice(0, 90) ?? item.why.slice(0, 90),
  };
}
