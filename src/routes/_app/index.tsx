import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { peersInScope, peers } from "@/data/peers";
import { activeUnits } from "@/data/bus";
import { GuideButton } from "@/components/guide";
import { engineStatus } from "@/lib/desk.functions";
import { engineLine, type EngineStatus } from "@/lib/engines";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/_app/")({
  component: Home,
});

function Home() {
  const [keys, setKeys] = useState<EngineStatus | null>(null);
  const hasRuns = useApp((s) => s.runs.length > 0);
  useEffect(() => {
    engineStatus().then(setKeys);
  }, []);
  const activePeers = peersInScope("all").length;
  const retired = peers.length - activePeers;
  return (
    <div>
      <p className="font-serif text-2xl">JSSI</p>
      <h1 className="mt-3 flex items-center gap-2 font-serif text-5xl leading-tight font-medium tracking-tight md:text-6xl">
        See how AI sees JSSI.
        <GuideButton topic="home" label="About this desk" />
      </h1>
      <p className="mt-5 text-xs font-semibold tracking-[0.18em] text-muted">
        ANSWER ENGINE OPTIMIZATION FOR JETSUPPORT.COM
      </p>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed">
        When a director of maintenance, owner, broker or lender asks which program, tracker or pool to trust — is JSSI in the answer?
      </p>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed">
        This measures <span className="font-semibold text-navy">AEO</span>: cited with a URL, named on a shortlist, the first pick, or missing. Business unit set to All reviews JSSI as a whole. One business unit reviews that line. Advisory is retired.
      </p>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
        One picture of what the models think, and a brief you can act on. The picture sits in front of the buy.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/runs" className="bg-cta px-4 py-2.5 text-sm font-semibold text-navy">
          {hasRuns ? "Start a new Glance" : "Run your first analysis"}
        </Link>
        {hasRuns && (
          <Link to="/results" className="glass-pill px-4 py-2.5 text-sm font-semibold text-navy">
            View latest results
          </Link>
        )}
        <Link to="/dashboard" className="glass-pill px-4 py-2.5 text-sm font-semibold text-navy">
          Open dashboard
        </Link>
        <Link to="/companies" className="glass-pill px-4 py-2.5 text-sm font-semibold text-navy">
          Open the peer map
        </Link>
      </div>
      <p className="mt-4 text-sm text-muted">
        United States market · jetsupport.com · {activePeers} active peers · {retired} retired Advisory · {activeUnits.length} active units
      </p>

      <section className="mt-16">
        <h2 className="flex items-center gap-2 font-serif text-3xl font-medium">
          AEO, and where GEO starts
          <GuideButton topic="aeo" label="What AEO and GEO mean" />
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <article className="glass-panel p-5">
            <h3 className="font-serif text-xl">What this app is</h3>
            <p className="mt-2 text-sm leading-relaxed">
              AEO. It asks the questions buyers already ask and scores the answer: cited, named, first pick, or missing. That is visibility inside the model.
            </p>
          </article>
          <article className="glass-panel p-5">
            <h3 className="font-serif text-xl">What GEO adds</h3>
            <p className="mt-2 text-sm leading-relaxed">
              GEO is the page on jetsupport.com that the answer should have cited. The Results brief turns each gap into that page: the question, the rival, and a URL. Publish it, then run the same Glance. A citation that lands on your URL is the two connected.
            </p>
          </article>
        </div>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
          {!keys && "Checking which engines are connected on this server."}
          {keys && `${engineLine(keys)} Google AI Overviews still need a search vendor, not another model key.`}
        </p>
      </section>

      <section className="mt-16">
        <h2 className="font-serif text-3xl font-medium">How a Glance is read</h2>
        <p className="mt-2 max-w-2xl text-muted">
          Pick a business unit, run the questions buyers ask, then read Results the same way every time: ranking, compare intent, and the brief.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["1. Ranking", "Cited with a URL, named on the shortlist, first pick, or missing. Share of voice is any of the first three."],
            ["2. Compare intent", "Head-to-head questions count more than cost lookups. ASR typos sit in the same pack, because that is how people speak to a phone."],
            ["3. The brief", "Gaps are the questions where JSSI never appears. The next step is a page an engine can quote."],
          ].map(([title, body]) => (
            <article key={title} className="glass-sub p-5">
              <h3 className="font-serif text-xl">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-4 md:grid-cols-3">
        {[
          ["Build the pack", "Questions are grouped by HCM, Parts, MTS, Capital and Conklin. Advisory is retired.", "/prompts"],
          ["Map the peers", `${activePeers} active peers, ${retired} retired Advisory. Who also competes in a second unit is on the card.`, "/companies"],
          ["Read the result", "Matrix, answers, sources and a short brief.", "/results"],
        ].map(([title, body, to]) => (
          <Link key={title} to={to} className="glass-sub p-5">
            <h3 className="font-serif text-xl">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
