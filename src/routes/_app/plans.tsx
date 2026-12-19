import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideButton } from "@/components/guide";
import { engineStatus } from "@/lib/desk.functions";
import { engineLine, planBadge, type EngineStatus } from "@/lib/engines";

export const Route = createFileRoute("/_app/plans")({
  component: PlansPage,
});

function PlansPage() {
  const [keys, setKeys] = useState<EngineStatus | null>(null);
  useEffect(() => {
    engineStatus().then(setKeys);
  }, []);
  const glance = planBadge("glance", keys);
  const pulse = planBadge("pulse", keys);
  const dossier = planBadge("dossier", keys);
  const plans = [
    {
      name: "Glance",
      state: glance,
      points: ["ChatGPT only, model chosen in Settings", "Every selected question, four at a time", "United States context", "Web search. A failed search is an error, not a score", "Executive and detailed report"],
    },
    {
      name: "Pulse",
      state: pulse,
      points: ["ChatGPT and Gemini", "Same questions, two engines", "Turns on when the Gemini key is on the server"],
    },
    {
      name: "Dossier",
      state: dossier,
      points: ["ChatGPT, Gemini, Perplexity, and Claude", "Four-engine share of voice", "Turns on when those keys are added"],
    },
  ];
  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">PLANS</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        How deep to look
        <GuideButton topic="plans" label="What the plans mean" />
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed">
        {!keys
          ? "Checking which keys are on this server."
          : keys
            ? engineLine(keys)
            : "Checking which keys are on this server."}
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.name} className="min-w-0 border border-line bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-2xl">{plan.name}</h2>
              <span className="shrink-0 whitespace-nowrap bg-chip px-2 py-0.5 text-xs font-semibold">{plan.state}</span>
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {plan.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <Link to="/runs" className="mt-6 inline-block bg-cta px-4 py-2.5 text-sm font-semibold text-navy">
        Open Runs
      </Link>
    </div>
  );
}