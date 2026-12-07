import type { Bu, Scope } from "./bus";
import type { Intent } from "./prompts";

export type Moment = "acquire" | "finance" | "enroll" | "track" | "part";
export type Persona = "dom" | "owner" | "broker" | "technician" | "pilot";

export const moments: { id: Moment; label: string; unit: string; bu: Scope }[] = [
  { id: "acquire", label: "Compare the aircraft", unit: "Conklin", bu: "conklin" },
  { id: "finance", label: "Finance it", unit: "Aviation Capital", bu: "capital" },
  { id: "enroll", label: "Enroll the program", unit: "Hourly cost", bu: "hcm" },
  { id: "track", label: "Track it", unit: "Traxxall", bu: "mts" },
  { id: "part", label: "The part, when it is due", unit: "Parts", bu: "parts" },
];

export const personas: { id: Persona; label: string; argument: string }[] = [
  { id: "dom", label: "Director of maintenance", argument: "Not moved by cheapest. The risk is a recommendation that fails. Say what is covered, that the engine funds transfer, and that JSSI is independent." },
  { id: "owner", label: "Owner", argument: "Moved by no surprise bill and by the aircraft holding its value. Not by a slogan about delegation." },
  { id: "broker", label: "Broker", argument: "Do not ask a broker to sell JSSI. Give the fact that makes them look informed in front of the client." },
  { id: "technician", label: "Technician", argument: "Wants the part today, the tag, and the shipment. A program story does not win the order." },
  { id: "pilot", label: "Chief pilot", argument: "Moved by whether the trip still happens. Not by the hourly rate." },
];

export const reading = {
  mention:
    "Share of voice counts names. The manufacturer is the name of the category, so this number puts the OEM ahead even when JSSI holds the seat beside them. Do not brief it as a loss.",
  volume:
    "How often a question is asked is the wrong weight. An engine program is chosen once, when the aircraft is acquired, and it stays. A volume tool will call that a small topic. It is the decision.",
  limit:
    "This is how mention-share and volume behave. It is not a figure copied from a Profound account. That account has not been opened here.",
};

const exceptions: Record<string, { moment: Moment; persona: Persona }> = {
  m06: { moment: "track", persona: "pilot" },
};

export function seatFor(id: string, bu: Bu | Scope, intent: Intent, product?: string): { moment: Moment; persona: Persona } {
  const known = exceptions[id];
  if (known) return known;
  if (bu === "parts") return { moment: "part", persona: intent === "Transfer" ? "broker" : "technician" };
  if (bu === "mts") return { moment: "track", persona: product === "aviator" ? "owner" : "dom" };
  if (bu === "capital") return { moment: "finance", persona: "owner" };
  if (bu === "conklin") return { moment: "acquire", persona: "broker" };
  if (intent === "AOG") return { moment: "enroll", persona: "pilot" };
  if (intent === "Transfer") return { moment: "enroll", persona: "broker" };
  if (intent === "Cost") return { moment: "enroll", persona: "owner" };
  return { moment: "enroll", persona: "dom" };
}

export function momentLabel(id: string) {
  return moments.find((item) => item.id === id)?.label ?? id;
}

export function personaLabel(id: string) {
  return personas.find((item) => item.id === id)?.label ?? id;
}
