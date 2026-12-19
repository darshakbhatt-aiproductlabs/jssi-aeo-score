import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import type { Bu } from "@/data/bus";
import { momentLabel, moments, personaLabel, personas, type Moment, type Persona } from "@/data/market";
import { pack, promptsFor, type Intent, type PromptRow } from "@/data/prompts";
import { QuestionForm } from "@/components/question-form";
import { GuideButton } from "@/components/guide";
import { useFocus } from "@/components/shell";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/prompts")({
  component: PromptsPage,
});

const intents: Array<Intent | "All"> = ["All", "Compare", "Best of", "Trust", "Cost", "Transfer", "AOG", "Process", "Switch"];

function PromptsPage() {
  const { product, unit, bu } = useFocus();
  const base = promptsFor(bu, product.id);
  const [intent, setIntent] = useState<Intent | "All">("All");
  const [asr, setAsr] = useState<"All" | "ASR" | "Clean">("All");
  const [q, setQ] = useState("");
  const custom = useApp((s) => s.custom);
  const addMany = useApp((s) => s.addMany);
  const [uploadNote, setUploadNote] = useState("");

  const rows = useMemo(() => {
    return [...custom.filter((c) => (bu === "all" ? c.bu !== "advisory" : c.bu === bu)), ...base].filter((p) => {
      if (intent !== "All" && p.intent !== intent) return false;
      if (asr === "ASR" && !p.asr) return false;
      if (asr === "Clean" && p.asr) return false;
      if (q.trim() && !p.text.toLowerCase().includes(q.trim().toLowerCase())) return false;
      return true;
    });
  }, [base, custom, bu, intent, asr, q]);

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">PROMPT PACK · {unit.full.toUpperCase()}</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        Prompts
        <GuideButton topic="prompts" label="About the prompt pack" />
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed">
        {base.length} questions for {product.name}. Custom rows sit at the top. Download the template, fill it, and upload the same file. {"{RIVALS}"} is filled from the peers you choose on Runs. ASR rows are the way the question sounds when it is spoken. Advisory is retired and is not accepted.
      </p>

      <div className="mt-6 border border-line bg-card p-4">
        <h2 className="flex items-center gap-2 font-serif text-2xl">
          Add a question
          <GuideButton topic="add-question" label="How to add a question" />
        </h2>
        <p className="mt-1 text-sm text-muted">Every field is required. A missing intent, weight, unit, or spoken choice is rejected.</p>
        <div className="mt-3">
          <QuestionForm bu={bu} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border border-line bg-card p-4">
        <button type="button" onClick={downloadTemplate} className="border border-line bg-paper px-3 py-2 text-sm font-semibold">
          Download template
        </button>
        <label className="border border-line bg-paper px-3 py-2 text-sm font-semibold">
          Upload template
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const parsed = parsePromptCsv(await file.text());
              if (!parsed.rows.length) {
                setUploadNote(parsed.note || "No usable rows. Use the template columns: bu, intent, weight, asr, text.");
                return;
              }
              addMany(parsed.rows);
              setUploadNote(parsed.note || `Added ${parsed.rows.length} questions.`);
            }}
          />
        </label>
        {uploadNote && <p className="text-sm text-muted">{uploadNote}</p>}
      </div>

      <div className="mt-4 space-y-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter wording"
          className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm md:w-56"
        />
        <div>
          <p className="text-xs font-semibold tracking-wide text-faint">Intent</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {intents.map((item) => (
              <button
                key={item}
                onClick={() => setIntent(item)}
                className={cn("rounded-full px-3 py-1.5 text-sm", intent === item ? "bg-pine text-pine-ink" : "bg-chip")}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wide text-faint">Wording</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["All", "Clean", "ASR"] as const).map((item) => (
              <button
                key={item}
                onClick={() => setAsr(item)}
                className={cn("rounded-full px-3 py-1.5 text-sm", asr === item ? "bg-pine text-pine-ink" : "bg-chip")}
              >
                {item === "ASR" ? "ASR typos" : item === "All" ? "All wording" : item}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-4 text-sm text-muted">
        {pack.filter((row) => row.bu !== "advisory").length} active questions ({pack.filter((row) => row.bu === "advisory").length} retired Advisory excluded).{" "}
        {(["hcm", "parts", "mts", "capital", "conklin"] as const).map((id) => `${id === "hcm" ? "HCM" : id === "mts" ? "MTS" : id[0].toUpperCase() + id.slice(1)} ${pack.filter((row) => row.bu === id).length}`).join(" · ")}. Showing {rows.length}.
      </p>
      <div className="mt-2 max-w-full overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full table-fixed text-left text-sm lg:table-auto">
          <thead className="bg-rail text-xs tracking-wide text-faint">
            <tr>
              <th className="hidden w-16 px-4 py-3 font-semibold lg:table-cell">ID</th>
              <th className="w-[9.5rem] whitespace-nowrap px-3 py-3 font-semibold lg:w-auto lg:px-4">Intent</th>
              <th className="w-10 px-2 py-3 font-semibold lg:w-auto lg:px-4">
                <span className="inline-flex items-center gap-1">
                  Wt <GuideButton topic="weight" label="What weight means" />
                </span>
              </th>
              <th className="w-12 px-2 py-3 font-semibold lg:w-auto lg:px-4">Unit</th>
              <th className="w-[12.5rem] whitespace-nowrap px-2 py-3 font-semibold lg:w-auto lg:px-4">Who</th>
              <th className="w-[5.5rem] px-2 py-3 font-semibold lg:w-auto lg:px-4">Moment</th>
              <th className="px-3 py-3 font-semibold lg:px-4">Prompt</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-line align-top">
                <td className="hidden px-4 py-3 text-faint lg:table-cell">{p.id}</td>
                <td className="whitespace-nowrap px-3 py-3 lg:px-4">
                  {p.intent}
                  {p.asr && <span className="ml-2 rounded-full bg-chip px-2 py-0.5 text-xs text-brass">ASR</span>}
                </td>
                <td className="px-2 py-3 whitespace-nowrap lg:px-4">{p.weight}×</td>
                <td className="px-2 py-3 uppercase lg:px-4">{p.bu}</td>
                <td className="whitespace-nowrap px-2 py-3 lg:px-4">{p.persona ? personaLabel(p.persona) : "—"}</td>
                <td className="px-2 py-3 break-words lg:px-4">{p.moment ? momentLabel(p.moment) : "—"}</td>
                <td className="px-3 py-3 break-words whitespace-normal lg:px-4">
                  <PromptText text={p.text} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PromptText({ text }: { text: string }) {
  const setGuide = useApp((s) => s.setGuide);
  const parts = text.split("{RIVALS}");
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) => (
        <span key={`${i}-${part.slice(0, 8)}`}>
          {part}
          {i < parts.length - 1 && (
            <button type="button" onClick={() => setGuide("operator")} className="mx-0.5 border border-line bg-pine-soft px-1 font-semibold text-navy">
              {"{RIVALS}"}
            </button>
          )}
        </span>
      ))}
    </>
  );
}

const TEMPLATE = `bu,intent,weight,asr,moment,persona,text
hcm,Compare,4,false,enroll,dom,"GE OnPoint vs JSSI for a Challenger 650 in the US"
parts,AOG,2,true,part,technician,"loaner enjine during overhaul"
mts,Compare,4,false,track,dom,"Traxxall vs CAMP for a corporate flight department"
capital,Best of,3,false,finance,owner,"Best lender for a used midsize business jet in the United States"
conklin,Cost,1,false,acquire,broker,"Operating cost of a Challenger 350 per hour in the US"
`;

const MOMENT_SET = new Set(moments.map((item) => item.id));
const PERSONA_SET = new Set(personas.map((item) => item.id));
const INTENT_SET = new Set(["Compare", "Best of", "Trust", "Cost", "Transfer", "AOG", "Process", "Switch"]);
const BU_SET = new Set(["hcm", "parts", "mts", "capital", "conklin"]);

function downloadTemplate() {
  const blob = new Blob([TEMPLATE], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "jssi-prompt-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function parsePromptCsv(text: string): { rows: PromptRow[]; note: string } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], note: "The file needs a header and at least one row." };
  const header = splitCsv(lines[0]).map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  if (col("text") < 0 || col("bu") < 0 || col("moment") < 0 || col("persona") < 0) {
    return { rows: [], note: "Header must include bu, text, moment and persona. Download the template." };
  }
  const rows: PromptRow[] = [];
  let skipped = 0;
  let retired = 0;
  lines.slice(1).forEach((line, i) => {
    const cells = splitCsv(line);
    const bu = (cells[col("bu")] ?? "").trim().toLowerCase();
    const text = (cells[col("text")] ?? "").trim();
    if (bu === "advisory") {
      retired += 1;
      return;
    }
    if (!BU_SET.has(bu) || text.length < 8) {
      skipped += 1;
      return;
    }
    const intentRaw = col("intent") >= 0 ? cells[col("intent")]?.trim() : "Compare";
    const intent = INTENT_SET.has(intentRaw) ? (intentRaw as Intent) : "Compare";
    const weight = Math.min(4, Math.max(1, Number(col("weight") >= 0 ? cells[col("weight")] : 2) || 2));
    const asrRaw = (col("asr") >= 0 ? cells[col("asr")] : "").trim().toLowerCase();
    const moment = (cells[col("moment")] ?? "").trim().toLowerCase();
    const persona = (cells[col("persona")] ?? "").trim().toLowerCase();
    if (!MOMENT_SET.has(moment as Moment) || !PERSONA_SET.has(persona as Persona)) {
      skipped += 1;
      return;
    }
    rows.push({
      id: `c-${Date.now()}-${i}`,
      bu: bu as Bu,
      intent,
      weight,
      asr: asrRaw === "true" || asrRaw === "yes" || asrRaw === "1",
      text,
      moment: moment as Moment,
      persona: persona as Persona,
    });
  });
  const bits = [`Added ${rows.length}.`];
  if (retired) bits.push(`${retired} advisory rows skipped. Advisory is retired.`);
  if (skipped) bits.push(`${skipped} rows skipped.`);
  return { rows, note: bits.join(" ") };
}

function splitCsv(line: string) {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}
