import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { engineStatus, unlockDesk } from "@/lib/desk.functions";
import { engines, modelById, openaiModels, type EngineStatus } from "@/lib/engines";
import { DESK_ADMIN, useApp } from "@/lib/store";
import { GuideButton } from "@/components/guide";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const deskEmail = useApp((s) => s.deskEmail);
  const setDesk = useApp((s) => s.setDesk);
  const clearDesk = useApp((s) => s.clearDesk);
  const model = useApp((s) => s.model);
  const setModel = useApp((s) => s.setModel);
  const people = useApp((s) => s.people);
  const audit = useApp((s) => s.audit);
  const record = useApp((s) => s.record);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [keys, setKeys] = useState<EngineStatus | null>(null);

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
          <h2 className="flex items-center gap-2 font-serif text-2xl">
            Desk lock
            <GuideButton topic="desk" label="What the desk lock does" />
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Anyone can read the library. Only an allowed account can start a live Glance. The check happens on the server.
          </p>
          {deskEmail ? (
            <div className="mt-4">
              <p className="text-sm font-semibold text-navy">Unlocked as {deskEmail}</p>
              <button
                onClick={() => {
                  if (deskEmail) record(deskEmail, "lock", "Locked the desk");
                  clearDesk();
                }}
                className="mt-3 border border-line px-3 py-2 text-sm font-semibold"
              >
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
                  record(res.email, "unlock", "Unlocked the desk");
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
          <h2 className="flex items-center gap-2 font-serif text-2xl">
            Glance model
            <GuideButton topic="model" label="What the model choice does" />
          </h2>
          <p className="mt-2 text-sm text-muted">
            ChatGPT is the only live engine. The default is GPT-6 Luna, the free-plan model in the United States. The list is the current API set: Luna, Terra, Sol, and Astra. GPT-4.1 and GPT-4o are leaving the API and are not offered. A run can override this default, including a second model. The API still meters every call.
          </p>
          {deskEmail ? (
            <label className="mt-4 block max-w-sm text-sm">
              Default model
              <select
                value={modelById(model).id}
                onChange={(e) => {
                  const next = modelById(e.target.value);
                  setModel(next.id);
                  record(deskEmail, "model", `Default model set to ${next.label}`);
                }}
                className="mt-1 w-full border border-line bg-paper px-3 py-2"
              >
                {openaiModels.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="mt-3 text-sm font-semibold text-navy">{modelById(model).label}. Unlock the desk to change it.</p>
          )}
        </article>

        <article className="border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">Engines</h2>
          <p className="mt-2 text-sm text-muted">Glance is ChatGPT. Pulse is ChatGPT and Gemini. Dossier adds Perplexity and Claude. A key on this list is configured. It is not yet a second live call.</p>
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
          <h2 className="flex items-center gap-2 font-serif text-2xl">
            Desk log
            <GuideButton topic="log" label="What the desk log records" />
          </h2>
          {deskEmail === DESK_ADMIN ? (
            <>
              <p className="mt-2 text-sm text-muted">
                {people.length} {people.length === 1 ? "person" : "people"} on the desk. Adding another login is not open yet. When it is, it will show up here and in the log.
              </p>
              <ul className="mt-3 text-sm">
                {people.map((person) => (
                  <li key={person.email}>
                    {person.email} · {person.role} · added {person.addedAt}
                  </li>
                ))}
              </ul>
              <h3 className="mt-5 text-sm font-semibold text-navy">Changes</h3>
              {audit.length === 0 ? (
                <p className="mt-2 text-sm text-muted">Nothing recorded on this browser yet. Unlocks, model changes, new runs, and deletes land here.</p>
              ) : (
                <ul className="mt-2 divide-y divide-line text-sm">
                  {audit.map((event) => (
                    <li key={event.id} className="py-2">
                      <span className="text-muted">
                        {new Date(event.at).toLocaleString("en-US", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <span className="ml-2 font-semibold text-navy">{event.action}</span>
                      <span className="mt-0.5 block text-muted">{event.detail}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">The change log is visible to the desk admin after unlock.</p>
          )}
        </article>
      </div>
    </div>
  );
}
