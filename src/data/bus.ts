export const buIds = ["hcm", "parts", "mts", "capital", "conklin", "advisory"] as const;
export type Bu = (typeof buIds)[number];
export type Scope = Bu | "all";

export type Strength = "main" | "strong" | "partial" | "weak" | "claim";
export type Threat = "High" | "Medium" | "Low";

export type BusinessUnit = {
  id: Bu;
  label: string;
  full: string;
  ask: string;
  retired?: boolean;
};

export const units: BusinessUnit[] = [
  { id: "hcm", label: "HCM", full: "Hourly cost maintenance", ask: "hourly maintenance programs" },
  { id: "parts", label: "Parts", full: "Parts & leasing", ask: "engine rental, exchange and parts" },
  { id: "mts", label: "MTS", full: "Maintenance tracking", ask: "maintenance tracking software" },
  { id: "capital", label: "Capital", full: "Aviation capital", ask: "business-jet financing" },
  { id: "conklin", label: "Conklin", full: "Cost and value", ask: "operating cost and appraisals" },
  { id: "advisory", label: "Advisory", full: "Advisory", ask: "ownership and pre-buy advice", retired: true },
];

export const activeUnits = units.filter((u) => !u.retired);

export type Product = {
  id: string;
  name: string;
  bu: Scope;
  line: string;
  retired?: boolean;
};

export const products: Product[] = [
  { id: "all", name: "JSSI — All", bu: "all", line: "The company, not one unit" },
  { id: "hcm", name: "JSSI Hourly Cost", bu: "hcm", line: "Tip-to-Tail and engine programs" },
  { id: "parts", name: "JSSI Parts & Leasing", bu: "parts", line: "PartsHub, exchange and rental" },
  { id: "mts", name: "Maintenance tracking", bu: "mts", line: "Traxxall and AviatorMX" },
  { id: "traxxall", name: "Traxxall", bu: "mts", line: "Flight-department tracking" },
  { id: "aviator", name: "AviatorMX", bu: "mts", line: "Owner-operator tracking" },
  { id: "capital", name: "JSSI Aviation Capital", bu: "capital", line: "Aircraft lending" },
  { id: "conklin", name: "Conklin & de Decker", bu: "conklin", line: "Cost data and appraisals" },
  { id: "advisory", name: "JSSI Advisory — retired", bu: "advisory", line: "Retired. Not scored.", retired: true },
];

export function unitById(id: Bu) {
  return units.find((u) => u.id === id) ?? units[0];
}

export function scopeOf(id: Scope) {
  if (id === "all") {
    return { label: "All", full: "JSSI, all active units", ask: "JSSI as a company, across every active unit" };
  }
  return unitById(id);
}

export function productById(id: string) {
  return products.find((p) => p.id === id) ?? products[0];
}

export const strengthLabel: Record<Strength, string> = {
  main: "Main",
  strong: "Strong",
  partial: "Partial",
  weak: "Weak",
  claim: "Claim only",
};
