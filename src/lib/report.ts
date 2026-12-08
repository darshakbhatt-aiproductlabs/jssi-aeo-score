import type { Analysis, AnswerRow } from "@/lib/store";
import { peers } from "@/data/peers";
import { sourceKind } from "@/lib/score";
import { analyzeRun, type Intel } from "@/lib/intelligence";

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
  ahead: { host: string; kind: string; rank: number }[];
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
};

const YOU = /\b(jssi|jet\s*support|jetsupport)\b/i;
const STOP = new Set(["program", "service", "services", "aviation", "maintenance", "engine", "engines", "parts", "financial", "international", "executive", "aircraft", "assurance", "cost", "group", "care", "technical", "institute", "universal", "training", "school", "university"]);

const BANDS: { label: string; weight: number; intents: string[] }[] = [
  { label: "Compare — who should I choose", weight: 4, intents: ["Compare"] },
  { label: "Best of — shortlist", weight: 3, intents: ["Best of"] },
  { label: "Judgment — trust, resale, AOG, process, switch", weight: 2, intents: ["Trust", "Transfer", "AOG", "Process", "Switch"] },
  { label: "Lookup — cost and facts", weight: 1, intents: ["Cost"] },
];

type Brand = { name: string; test: (text: string) => boolean };

export function buildReport(run: Analysis, unitLabel: string): Report {
  const rows = run.rows.filter((row) => row.read !== "second");
  const second = run.rows.filter((row) => row.read === "second");
  const brands = brandsFor(run);
  const perQuestion = rows.map((row) => readQuestion(row, brands));
  const standings = scoreBrands(brands, perQuestion);
  const you = standings.find((s) => s.you) ?? emptyStanding("JSSI", true);
  const others = standings.filter((s) => !s.you);
  const best = others.reduce((top, s) => (s.score > top.score ? s : top), others[0] ?? emptyStanding("Field", false));
  const n = rows.length;
  const named = rows.filter((r) => r.named).length;
  const cited = rows.filter((r) => r.cited).length;
  const first = rows.filter((r) => r.firstPick).length;
  const missing = rows.filter((r) => r.missing).length;
  const share = n ? Math.round((rows.filter((r) => r.named || r.cited || r.firstPick).length / n) * 100) : 0;
  const calls = run.expected ?? n + second.length;
  const paired = second.length > 0 && n > 0 && second.length >= n;
  const expected = paired ? n : calls;
  const complete = calls > 0 && run.rows.length >= calls;
  const bands = BANDS.map((band) => bandOf(band, rows)).filter((band) => band.questions > 0);
  const losses = rows.map((row) => lossOf(row, perQuestion.find((q) => q.row === row))).filter((loss): loss is Loss => Boolean(loss));
  const peersNext = peerNotes(others, perQuestion, n);
  const domains = domainCounts(rows);
  const ownedUrls = rows.flatMap((row) =>
    row.sources.filter((url) => /jetsupport\.com|jssi\.com/i.test(url)).map((url) => ({ url, question: row.text })),
  );
  const articles = losses.slice(0, 5).map((loss) => ({
    title: articleTitle(loss.text),
    url: loss.url,
    why: loss.reason,
  }));
  const backlinks = domains
    .filter((d) => d.kind === "Rival" || d.kind === "Trade")
    .slice(0, 5)
    .map((d) => ({
      host: d.host,
      count: d.count,
      note:
        d.kind === "Rival"
          ? "A peer site took the source slot. Answer the same question on jetsupport.com so the model does not have to rent this host."
          : "Trade press is being quoted. A dated page of yours, in the same wording, is the page they should cite instead.",
    }));
  const intel = analyzeRun(rows, run.rivals);
  const plays = buildPlays(rows, intel.claims);
  const actions = plays.length
    ? plays.slice(0, 6).map((play) => `${play.question} — ${play.reason}`)
    : ["This run holds. Re-run the same questions after the page change and see whether jetsupport.com moved up the source list."];
  const narrative = narrate(you, best, bands, n);
  const brief = briefText({
    run,
    unitLabel,
    n,
    first,
    named,
    cited,
    jobsHeld: intel.jobsHeld,
    jobsOpen: intel.jobs.filter((job) => job.result !== "empty").length,
    plays,
    secondRead: second.map((row) => comparePair(row, rows.find((item) => item.promptId === row.promptId), run.model || "Model 1")),
  });
  const secondRead = second.map((row) => comparePair(row, rows.find((item) => item.promptId === row.promptId), run.model || "Model 1"));

  return {
    runName: run.name || "Glance",
    engine: run.model || rows[0]?.engine || "ChatGPT",
    unit: unitLabel,
    partial: run.status === "error" || (!complete && (run.status === "running" || n < expected)),
    done: n,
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
    secondRead,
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
  const full = name.trim();
  if (full.length >= 2 && full.length < 5) {
    const safe = full.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${safe}\\b`, "i");
    return (text: string) => re.test(text);
  }
  const tokens = full
    .split(/[^A-Za-z0-9&]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 5 && !STOP.has(part.toLowerCase()));
  if (full.length < 5 && tokens.length === 0) return null;
  return (text: string) => {
    const hay = text.toLowerCase();
    if (full.length >= 5 && hay.includes(full.toLowerCase())) return true;
    return tokens.some((token) => hay.includes(token.toLowerCase()));
  };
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
  const token = name.split(/[^A-Za-z0-9]+/).find((part) => part.length >= 4) ?? name;
  const safe = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rec = new RegExp(`(?:recommend|i(?:'d| would) (?:choose|go with)|best (?:choice|option)|clear(?:est)? (?:choice|winner))[^\\n]{0,80}\\b${safe}`, "i");
  const after = new RegExp(`\\b${safe}[^\\n]{0,60}\\b(?:is the better|is the strongest|wins|is preferable|stands out)`, "i");
  return rec.test(text) || after.test(text);
}

function indexOfBrand(text: string, name: string) {
  const token = name.split(/[^A-Za-z0-9]+/).find((part) => part.length >= 4) ?? name;
  const at = text.toLowerCase().indexOf(token.toLowerCase());
  return at < 0 ? 9999 : at;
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
  const url = `https://jetsupport.com/answers/${slug(row.text)}`;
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
      ahead: ahead.map((seat) => ({ host: seat.host, kind: seat.kind, rank: seat.rank })),
      url: `https://jetsupport.com/answers/${slug(row.text)}`,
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
      ? `On this question the model kept these pages, in this order: ${ahead.map((seat) => `${seat.rank}. ${seat.host} (${seat.kind}) ${seat.url}`).join(" · ")}. A source is a page the model searched and chose to attach. It is not a link you bought. They trump you because they already answered this wording.`
      : "No URL was attached. There is no host to chase and no backlink that fixes it. The page is the whole job.",
    yourRank
      ? `jetsupport.com is already source rank ${yourRank}. The next run should move it ahead of ${ahead[0]?.host ?? "the page in front"}.`
      : "jetsupport.com has no source rank on this question. You were not in the set the model kept.",
    "Add that page as one line in https://jetsupport.com/llms.txt. Models look for llms.txt, not llm.txt. The file only points at the page. It does not answer the question.",
    "Re-run this exact question. It is done only when jetsupport.com is attached and the first paragraph above is in the answer.",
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
  jobsHeld: number;
  jobsOpen: number;
  plays: Play[];
  secondRead: Report["secondRead"];
}) {
  const pages = input.plays.slice(0, 4);
  const split = input.secondRead.filter((row) => !row.same);
  return [
    `${input.run.name || "Glance"} · ${input.unitLabel} · ${input.run.model || "ChatGPT"}`,
    `Buyer jobs held ${input.jobsHeld} of ${input.jobsOpen}. In the answer ${input.named}/${input.n}. Owned URL ${input.cited}/${input.n}. First pick ${input.first}/${input.n}.`,
    pages.length ? "Write these pages, in this order. The title is the question." : "No page is required from the answers in hand.",
    ...pages.map((play, index) => `${index + 1}. ${play.question}\n   ${play.reason}\n   ${play.steps[1] ?? ""}`),
    input.secondRead.length
      ? split.length
        ? `Two models were asked. They disagree on ${split.length} of ${input.secondRead.length}. Do not brief a split question as the market.`
        : `Two models were asked. They agree on all ${input.secondRead.length}. The finding is stable.`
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

function slug(text: string) {
  const s = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 56);
  return s || "question";
}

function emptyStanding(name: string, you: boolean): Standing {
  return { name, you, firstPicks: 0, shortlisted: 0, avgRank: null, score: 0 };
}
