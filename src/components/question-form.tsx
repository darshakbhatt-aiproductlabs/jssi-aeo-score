import { useId, useState } from "react";
import { activeUnits, type Bu, type Scope } from "@/data/bus";
import type { Intent, PromptRow } from "@/data/prompts";
import { momentLabel, moments, personaLabel, personas, type Moment, type Persona } from "@/data/market";
import { weightGuide } from "@/data/guide";
import { GuideButton } from "@/components/guide";

import { useApp } from "@/lib/store";

export const questionIntents: Intent[] = ["Compare", "Best of", "Trust", "Cost", "Transfer", "AOG", "Process", "Switch"];

const weights = weightGuide.map((item) => [String(item.n), `${item.n}× ${item.name}`] as const);

export function QuestionForm({ bu, onAdded }: { bu: Scope; onAdded?: (row: PromptRow) => void }) {
  const addCustom = useApp((s) => s.addCustom);
  const [text, setText] = useState("");
  const [intent, setIntent] = useState("");
  const [weight, setWeight] = useState("");
  const [spoken, setSpoken] = useState("");
  const [unitPick, setUnitPick] = useState("");
  const [moment, setMoment] = useState("");
  const [persona, setPersona] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const spokenName = useId();

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const problems: string[] = [];
        const unit = bu === "all" ? unitPick : bu;
        if (text.trim().length < 8) problems.push("Write the question in full.");
        if (!questionIntents.includes(intent as Intent)) problems.push("Choose an intent.");
        if (!weights.some(([value]) => value === weight)) problems.push("Choose a weight.");
        if (spoken !== "yes" && spoken !== "no") problems.push("Say whether this is a spoken typo.");
        if (!moments.some((item) => item.id === moment)) problems.push("Choose the moment in the acquisition.");
        if (!personas.some((item) => item.id === persona)) problems.push("Choose who is asking.");
        if (!unit || unit === "advisory" || !activeUnits.some((item) => item.id === unit)) problems.push("Choose a live business unit.");
        if (problems.length) {
          setDone("");
          setError(problems.join(" "));
          return;
        }
        const row: PromptRow = {
          id: `c-${Date.now()}`,
          bu: unit as Bu,
          intent: intent as Intent,
          weight: Number(weight),
          asr: spoken === "yes",
          text: text.trim(),
          moment: moment as Moment,
          persona: persona as Persona,
        };
        addCustom(row);
        onAdded?.(row);
        setText("");
        setIntent("");
        setWeight("");
        setSpoken("");
        setMoment("");
        setPersona("");
        setError("");
        setDone("Added to the library and available in every tab.");
      }}
    >
      <label className="block text-sm">
        Question
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          required
          placeholder="Ask it the way a US buyer would. Use {RIVALS} where peer names should go."
          className="mt-1 w-full border border-line bg-paper px-3 py-2"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Intent
          <select value={intent} onChange={(e) => setIntent(e.target.value)} required className="mt-1 w-full border border-line bg-paper px-3 py-2">
            <option value="">Choose intent</option>
            {questionIntents.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="inline-flex items-center gap-1">
            Weight
            <GuideButton topic="weight" label="What weight means" />
          </span>
          <select value={weight} onChange={(e) => setWeight(e.target.value)} required className="mt-1 w-full border border-line bg-paper px-3 py-2">
            <option value="">Choose weight</option>
            {weights.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Moment
          <select value={moment} onChange={(e) => setMoment(e.target.value)} required className="mt-1 w-full border border-line bg-paper px-3 py-2">
            <option value="">Where this sits in the acquisition</option>
            {moments.map((item) => (
              <option key={item.id} value={item.id}>
                {momentLabel(item.id)} · {item.unit}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Who is asking
          <select value={persona} onChange={(e) => setPersona(e.target.value)} required className="mt-1 w-full border border-line bg-paper px-3 py-2">
            <option value="">Choose the person</option>
            {personas.map((item) => (
              <option key={item.id} value={item.id}>
                {personaLabel(item.id)}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="text-sm">
          <legend>Spoken typo</legend>
          <label className="mr-4 mt-1 inline-flex items-center gap-2">
            <input type="radio" name={spokenName} checked={spoken === "no"} onChange={() => setSpoken("no")} />
            Clean wording
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="radio" name={spokenName} checked={spoken === "yes"} onChange={() => setSpoken("yes")} />
            ASR typo
          </label>
        </fieldset>
        {bu === "all" ? (
          <label className="block text-sm">
            Business unit
            <select value={unitPick} onChange={(e) => setUnitPick(e.target.value)} required className="mt-1 w-full border border-line bg-paper px-3 py-2">
              <option value="">Choose unit</option>
              {activeUnits.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="self-end text-sm text-muted">Unit: {bu.toUpperCase()}</p>
        )}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {done && <p className="text-sm text-pine-ink">{done}</p>}
      <button className="w-fit bg-cta px-4 py-2 text-sm font-semibold text-navy">Add question</button>
    </form>
  );
}
