import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { engineStatus, unlockDesk } from "@/lib/desk.functions";
import { engines, type EngineId } from "@/lib/engines";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const runs = useApp((s) => s.runs);
  const clearRuns = useApp((s) => s.clearRuns);
  const deskEmail = useApp((s) => s.deskEmail);
  const setDesk = useApp((s) => s.setDesk);
  const clearDesk = useApp((s) => s.clearDesk);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [keys, setKeys] = useState<Record<EngineId, boolean> | null>(null);

  useEffect(() => {
    engineStatus().then(setKeys);
  }, []);

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">SETTINGS</p>
      <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight">Settings</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Keys stay on the server. This page only says configured or missing. It never shows the key.
      </p>

      <div className="mt-6 grid gap-4">
        <article className="border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">Desk lock</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Anyone can read the library. Only an allowed account can start a live Glance. The check happens on the server.
          </p>
          {deskEmail ? (
            <div className="mt-4">
              <p className="text-sm font-semibold text-navy">Unlocked as {deskEmail}</p>
              <button onClick={clearDesk} className="mt-3 border border-line px-3 py-2 text-sm font-semibold">
                Lock the desk
              </button>
            </div>
          ) : (
            <form
              className="mt-4 max-w-md space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                try {
                  const res = await unlockDesk({ data: { email, password } });
                  if (!res.ok) {
                    setError(res.error);
                    return;
                  }
                  setDesk(res.email, res.token);
                  setPassword("");
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Could not unlock.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="block text-sm">
                Email
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required className="mt-1 w-full border border-line bg-paper px-3 py-2" />
              </label>
              <label className="block text-sm">
                Password
                <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required className="mt-1 w-full border border-line bg-paper px-3 py-2" />
              </label>
              {error && <p className="text-sm text-danger">{error}</p>}
              <button disabled={busy} className="bg-cta px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60">
                {busy ? "Checking…" : "Unlock live Glance"}
              </button>
            </form>
          )}
        </article>

        <article className="border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">Engines</h2>
          <p className="mt-2 text-sm text-muted">Glance is OpenAI only. Pulse is OpenAI, Gemini and Grok. Dossier is Pulse plus Perplexity and Claude.</p>
          <ul className="mt-4 divide-y divide-line">
            {engines.map((engine) => {
              const on = Boolean(keys?.[engine.id]);
              return (
                <li key={engine.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-semibold text-navy">{engine.name}</div>
                    <div className="text-xs text-muted">
                      {engine.model} · {engine.vendor} · {on ? "Configured" : "Missing key"} · {engine.plans.join(", ")}
                    </div>
                  </div>
                  <label className="text-sm text-muted">
                    <input type="checkbox" checked={on && engine.id === "openai"} disabled className="mr-2" />
                    Include in runs
                  </label>
                </li>
              );
            })}
          </ul>
        </article>

        <article className="border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">Market</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Every live call tells the model the user is in the United States. FAA context, US dollars, US fleet. This is locked.
          </p>
          <p className="mt-3 inline-flex bg-pine px-3 py-1 text-sm font-semibold text-pine-ink">United States</p>
        </article>

        <article className="border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">Saved runs</h2>
          <p className="mt-2 text-sm text-muted">{runs.length} stored in this browser. Custom questions stay when you clear runs.</p>
          <button onClick={clearRuns} className="mt-3 border border-line px-3 py-2 text-sm font-semibold">
            Clear saved runs
          </button>
        </article>
      </div>
    </div>
  );
}
