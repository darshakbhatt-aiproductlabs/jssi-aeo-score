import { createFileRoute, Link } from "@tanstack/react-router";
import { promptsFor } from "@/data/prompts";
import { VoiceChart } from "@/components/voice-chart";
import { GuideButton } from "@/components/guide";
import { useFocus } from "@/components/shell";
import { sampleVoice, sampleWhen } from "@/lib/sample";
import { voiceShare } from "@/lib/score";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { product, unit, bu } = useFocus();
  const runs = useApp((s) => s.runs);
  const prompts = promptsFor(bu, product.id);
  const latest = runs.find((r) => r.bu === bu);
  const liveVoice = latest
    ? [{ engine: latest.live ? "Grok" : "Sample", share: voiceShare(latest.rows) }]
    : null;

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">AEO FOR JSSI · JETSUPPORT.COM</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="flex items-center gap-2 font-serif text-4xl font-medium tracking-tight md:text-5xl">
            {product.name}
            <GuideButton topic="dashboard" label="About the dashboard" />
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink">
            Measure whether JSSI is cited, named, or the first pick inside grounded answers for {unit.ask} in the United States — then see which domains the engines trusted.
          </p>
        </div>
        <Link to="/runs" className="bg-cta px-4 py-2.5 text-sm font-semibold text-navy">
          Start a Glance
        </Link>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">PROMPTS IN TYPE</p>
          <p className="mt-3 font-serif text-4xl">{prompts.length}</p>
          <p className="mt-2 text-sm text-muted">
            {prompts.filter((p) => !p.asr).length} clean · {prompts.filter((p) => p.asr).length} ASR
          </p>
          <Link to="/prompts" className="mt-3 inline-block text-sm font-semibold text-link">
            Add more
          </Link>
        </article>
        <article className="rounded-2xl border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">LAST RUN</p>
          <p className="mt-3 font-serif text-3xl leading-tight">
            {latest
              ? new Date(latest.createdAt).toLocaleString("en-US", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : sampleWhen}
          </p>
          <p className="mt-2 text-sm text-muted">{latest ? (latest.live ? "Live Glance" : "Saved run") : "Sample picture"}</p>
        </article>
        <article className="rounded-2xl border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">ANSWERS CAPTURED</p>
          <p className="mt-3 font-serif text-4xl">{latest ? latest.rows.length : prompts.length}</p>
          <p className="mt-2 text-sm text-muted">{latest ? latest.mode : "Sample, not a live call"}</p>
        </article>
      </div>

      <section className="mt-4 rounded-2xl border border-line bg-card p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-2xl">
              Share of voice
              <GuideButton topic="voice" label="What share of voice means" />
            </h2>
            <p className="mt-1 text-sm text-muted">Named, cited or recommended — as a share of answers for this run.</p>
          </div>
          <Link to="/results" className="text-sm font-semibold text-link">
            Open result
          </Link>
        </div>
        <div className="mt-4">
          <VoiceChart data={liveVoice ?? sampleVoice[bu]} />
        </div>
        {!latest && (
          <p className="text-sm text-muted">
            Sample across five engines for {unit.full}. A live Glance replaces the Grok bar with what the model actually said. Other engines stay sample until they are connected.
          </p>
        )}
      </section>
    </div>
  );
}
