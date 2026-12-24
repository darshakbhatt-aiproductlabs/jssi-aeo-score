import type { Report } from "@/lib/report";

export async function downloadPdf(report: Report) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const lines = doc.splitTextToSize(plain(report), 500);
  let y = 48;
  doc.setFont("times", "normal");
  doc.setFontSize(11);
  for (const line of lines) {
    if (y > 740) {
      doc.addPage();
      y = 48;
    }
    doc.text(String(line), 48, y);
    y += 14;
  }
  doc.save(`${fileName(report)}.pdf`);
}

export async function downloadPpt(report: Report) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const ppt = new PptxGenJS();
  ppt.author = "JSSI AEO";
  ppt.title = report.runName;
  const cover = ppt.addSlide();
  cover.addText(report.runName, { x: 0.5, y: 0.4, w: 9, h: 0.6, fontSize: 28, color: "162852", fontFace: "Calibri" });
  cover.addText(`${report.unit} · ${report.engine}`, { x: 0.5, y: 1.1, w: 9, h: 0.3, fontSize: 14, color: "6B7785" });
  cover.addText(report.narrative, { x: 0.5, y: 1.6, w: 9, h: 1.2, fontSize: 16, color: "353D47" });
  cover.addText(
    [
      { text: `Mention rate  ${report.named}/${report.n}`, options: { breakLine: true } },
      { text: `Website citations  ${report.cited}/${report.n}`, options: { breakLine: true } },
      { text: `Recommended  ${report.first}/${report.n}`, options: { breakLine: true } },
      { text: `Flagged questions  ${report.flagged}`, options: { breakLine: true } },
    ],
    { x: 0.5, y: 3.1, w: 9, h: 2, fontSize: 18, color: "162852" },
  );

  const actions = ppt.addSlide();
  actions.addText("What to do next", { x: 0.5, y: 0.3, w: 9, h: 0.4, fontSize: 22, color: "162852" });
  actions.addText(report.actions.map((line, i) => `${i + 1}. ${line}`).join("\n\n") || "No action from this run.", {
    x: 0.5,
    y: 0.9,
    w: 9,
    h: 4,
    fontSize: 16,
    color: "353D47",
  });

  const rank = ppt.addSlide();
  rank.addText("Competitor leaderboard", { x: 0.5, y: 0.3, w: 9, h: 0.4, fontSize: 22, color: "162852" });
  rank.addText(
    report.standings
      .slice(0, 8)
      .map((s, i) => `${i + 1}. ${s.name}${s.you ? " (you)" : ""} — ${s.firstPicks} first pick · ${s.shortlisted} shortlisted · score ${s.score}`)
      .join("\n"),
    { x: 0.5, y: 0.9, w: 9, h: 4, fontSize: 16, color: "353D47" },
  );

  const lost = ppt.addSlide();
  lost.addText("Questions to optimize", { x: 0.5, y: 0.3, w: 9, h: 0.4, fontSize: 22, color: "162852" });
  lost.addText(
    report.losses
      .slice(0, 6)
      .map((loss) => `${loss.kind} · ${loss.weight}×\n${loss.text}\n${loss.reason}`)
      .join("\n\n") || "No losses in this run.",
    { x: 0.5, y: 0.9, w: 9, h: 4.4, fontSize: 14, color: "353D47" },
  );

  await ppt.writeFile({ fileName: `${fileName(report)}.pptx` });
}

export async function downloadShot(node: HTMLElement, report: Report, suffix?: string) {
  const { toPng } = await import("html-to-image");
  const dark = document.documentElement.dataset.theme === "dark" || document.documentElement.classList.contains("dark");
  node.classList.add("is-exporting");
  try {
    const data = await toPng(node, { backgroundColor: dark ? "#090e1a" : "#eef3f9", pixelRatio: 2 });
    const link = document.createElement("a");
    link.href = data;
    link.download = `${fileName(report)}${suffix ? `-${suffix}` : ""}.png`;
    link.click();
  } finally {
    node.classList.remove("is-exporting");
  }
}

function fileName(report: Report) {
  return report.runName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "jssi-report";
}

function plain(report: Report) {
  const fan = report.fan;
  return scrub([
    report.runName,
    `${report.unit} · ${report.engine}`,
    report.partial ? `Partial picture: ${report.done} of ${report.expected} answers.` : "",
    "",
    report.narrative,
    "",
    report.intel.method,
    "",
    "Buyer jobs",
    ...report.intel.jobs.filter((job) => job.result !== "empty").map((job) => `${job.label} · ${job.result} · ${job.why}`),
    "",
    "Claims",
    ...report.intel.claims.filter((claim) => claim.verdict !== "exclusive").map((claim) => `${claim.verdict}: ${claim.note}`),
    "",
    "Hosts the model trusted",
    ...report.intel.trusted.map((host) => `${host.host} · ${host.role} · ${host.count}. ${host.matters}`),
    "",
    `Share of voice ${report.share}%`,
    `First pick ${report.first}/${report.n}`,
    `In the answer ${report.named}/${report.n}`,
    `Owned URL ${report.cited}/${report.n}`,
    `Weighted score ${report.you.score}`,
    "",
    "How you ranked",
    ...report.standings.map((s, i) => `${i + 1}. ${s.name} — first ${s.firstPicks}, shortlisted ${s.shortlisted}, avg rank ${s.avgRank ?? "—"}, score ${s.score}`),
    "",
    "By question type",
    ...report.bands.map((b) => `${b.label}: ${b.firstPick}/${b.questions} first pick, ${b.shortlisted} shortlisted, ${b.cited} owned URL. ${b.what}`),
    "",
    "Search fan-out",
    fan
      ? `Never found (retrieval) ${fan.retrieval}. Opened and dropped (synthesis) ${fan.synthesis}. Named without a link (memory) ${fan.memory}. Cited ${fan.cited}.`
      : "Web search fan-out was not captured.",
    "",
    "What to do next",
    ...report.actions.map((line, i) => `${i + 1}. ${line}`),
    "",
    "Peers",
    ...report.peers.map((p) => p.line),
    "",
    "Domains",
    ...report.domains.slice(0, 8).map((d) => `${d.host} (${d.kind}) on ${d.count}`),
    "",
    "Owned URLs",
    ...(report.ownedUrls.length ? report.ownedUrls.map((u) => u.url) : ["None in this run."]),
    "",
    "Questions you can optimize",
    ...report.losses.map((l) => `${l.kind} · ${l.weight}× · ${l.text}\n${l.reason}\n${l.url}`),
    "",
    "Copy this brief",
    report.brief,
  ]
    .filter((line) => line !== "")
    .join("\n"));
}

function scrub(text: string) {
  return text.replace(/`+/g, "").replace(/([?&])utm_[^=\s&]+=[^&\s)]+/gi, "").replace(/[?&](\s|$)/g, "$1");
}
