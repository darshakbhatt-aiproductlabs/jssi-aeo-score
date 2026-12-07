import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideButton } from "@/components/guide";

export const Route = createFileRoute("/_app/plans")({
  component: PlansPage,
});

const plans = [
  {
    name: "Glance",
    state: "OpenAI key",
    points: ["ChatGPT only, model chosen in Settings", "Every selected question, four at a time", "United States context", "Web search when OpenAI allows it", "Executive and detailed report"],
  },
  {
    name: "Pulse",
    state: "Two keys missing",
    points: ["OpenAI, Gemini and Grok", "Same questions, three answers", "Turns on when Gemini and Grok keys are on the server"],
  },
  {
    name: "Dossier",
    state: "Not connected",
    points: ["Pulse, plus Perplexity and Claude", "Five-engine share of voice", "Turns on when those two keys are added"],
  },
];

function PlansPage() {
  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">PLANS</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        How deep to look
        <GuideButton topic="plans" label="What the plans mean" />
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed">
        Glance is the only plan that can run today, because the only key on the server is OpenAI. Pulse and Dossier are the same workbench, waiting on the other keys.
      </p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.name} className="border border-line bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-2xl">{plan.name}</h2>
              <span className="bg-chip px-2 py-0.5 text-xs font-semibold">{plan.state}</span>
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
