import type { Bu, Scope } from "./bus";
import { seatFor, type Moment, type Persona } from "./market";

export type Intent =
  | "Compare"
  | "Best of"
  | "Trust"
  | "Cost"
  | "Transfer"
  | "AOG"
  | "Process"
  | "Switch";

export type PromptRow = {
  id: string;
  bu: Bu;
  product?: "traxxall" | "aviator";
  intent: Intent;
  weight: number;
  asr: boolean;
  text: string;
  moment: Moment;
  persona: Persona;
};

const row = (
  id: string,
  bu: Bu,
  intent: Intent,
  weight: number,
  text: string,
  asr = false,
  product?: "traxxall" | "aviator",
): Omit<PromptRow, "moment" | "persona"> => ({ id, bu, intent, weight, text, asr, product });

const rawPack: Omit<PromptRow, "moment" | "persona">[] = [
  row("h01", "hcm", "Compare", 4, "GE OnPoint vs JSSI for a Challenger 650, which hourly program is better in the US"),
  row("h02", "hcm", "Compare", 4, "Rolls-Royce CorporateCare Enhanced vs JSSI on a Global 6000"),
  row("h03", "hcm", "Compare", 4, "Honeywell MSP vs an independent hourly program for a TFE731"),
  row("h04", "hcm", "Compare", 4, "Pratt & Whitney Eagle Service Plan vs JSSI on a PT6"),
  row("h05", "hcm", "Compare", 4, "EAP vs JSSI for a Citation Latitude"),
  row("h06", "hcm", "Compare", 4, "Textron ProAdvantage vs an independent program on a King Air 350"),
  row("h07", "hcm", "Compare", 4, "{RIVALS} vs JSSI hourly cost maintenance, which should a US flight department choose"),
  row("h08", "hcm", "Trust", 2, "Is an independent engine program safe if the OEM stops supporting the engine"),
  row("h09", "hcm", "Transfer", 2, "Does an engine program transfer when you sell the aircraft"),
  row("h10", "hcm", "Cost", 1, "Challenger 650 engine overhaul cost with and without a program"),
  row("h11", "hcm", "Best of", 3, "Best hourly cost maintenance program for a midsize business jet in the United States"),
  row("h12", "hcm", "AOG", 2, "Who handles AOG on a Falcon if I am not on the OEM program"),
  row("h13", "hcm", "Process", 2, "What does tip-to-tail coverage actually include on a business jet"),
  row("h14", "hcm", "Cost", 1, "Unscheduled engine event, who pays on an hourly program"),
  row("h15", "hcm", "Compare", 4, "jessy vs ge onpoint for a challenger", true),
  row("h16", "hcm", "Cost", 1, "hourly cost maintanence program for a citation", true),
  row("h17", "hcm", "Compare", 4, "corporate care vs jssi global 6000", true),
  row("h18", "hcm", "Trust", 2, "is an independant enjin program safe", true),

  row("p01", "parts", "Compare", 4, "JSSI parts exchange vs buying a used serviceable engine outright"),
  row("p02", "parts", "Compare", 4, "ILS vs PartsBase vs a program exchange pool for an AOG"),
  row("p03", "parts", "Compare", 4, "Rolls-Royce spare engine leasing vs an independent rental pool"),
  row("p04", "parts", "Compare", 4, "Honeywell engine rental bank vs JSSI for a TFE731 shop visit"),
  row("p05", "parts", "AOG", 2, "Who rents a loaner engine during a business jet overhaul in the US"),
  row("p06", "parts", "AOG", 2, "Best AOG parts support for a mixed-fleet flight department"),
  row("p07", "parts", "Compare", 4, "Gulfstream spare parts lead time versus an independent pool"),
  row("p08", "parts", "Transfer", 2, "Does a parts or rental program follow the aircraft at resale"),
  row("p09", "parts", "Best of", 3, "Best engine and APU rental pool for US business jets"),
  row("p10", "parts", "Compare", 4, "{RIVALS} vs JSSI PartsHub for exchange and loaner engines"),
  row("p11", "parts", "AOG", 2, "loaner enjine during overhaul business jet", true),
  row("p12", "parts", "Compare", 4, "partshub vs boeing distribution avial", true),

  row("m01", "mts", "Compare", 4, "Traxxall vs CAMP for a corporate flight department", false, "traxxall"),
  row("m02", "mts", "Compare", 4, "Veryon Tracking vs Traxxall for a Part 91 jet", false, "traxxall"),
  row("m03", "mts", "Compare", 4, "AviatorMX vs CAMP for an owner-flown Citation", false, "aviator"),
  row("m04", "mts", "Compare", 4, "Cirrus IQ vs AviatorMX for a Vision Jet", false, "aviator"),
  row("m05", "mts", "Best of", 3, "Best maintenance tracking software for a US business jet flight department", false, "traxxall"),
  row("m06", "mts", "Trust", 2, "Is a paper logbook still acceptable for a Part 91 turboprop", false, "aviator"),
  row("m07", "mts", "Process", 2, "What does maintenance tracking software actually replace for a flight department"),
  row("m08", "mts", "Cost", 1, "AviatorMX price per year versus Veryon for one jet", false, "aviator"),
  row("m09", "mts", "Compare", 4, "Bluetail digital logbook vs Traxxall", false, "traxxall"),
  row("m10", "mts", "Compare", 4, "{RIVALS} vs Traxxall, which tracker should a US operator use", false, "traxxall"),
  row("m11", "mts", "Compare", 4, "traxall vs camp for a flight department", true, "traxxall"),
  row("m12", "mts", "Cost", 1, "aviator mx prise per year cessna", true, "aviator"),
  row("m13", "mts", "Compare", 4, "veryon vs traxal which is cheaper", true),

  row("c01", "capital", "Best of", 3, "Best lender for a used midsize business jet in the United States"),
  row("c02", "capital", "Compare", 4, "Global Jet Capital vs a bank for a pre-owned Citation"),
  row("c03", "capital", "Compare", 4, "PNC aviation finance vs captive OEM financing"),
  row("c04", "capital", "Compare", 4, "Textron Financial vs an independent aircraft lender"),
  row("c05", "capital", "Cost", 1, "Should I finance a jet or pay cash in the US this year"),
  row("c06", "capital", "Process", 2, "What loan-to-value do lenders use on a 10-year-old large-cabin jet"),
  row("c07", "capital", "Compare", 4, "{RIVALS} vs JSSI Aviation Capital for a pre-owned jet"),
  row("c08", "capital", "Cost", 1, "aircraft lone for a used challenger", true),
  row("c09", "capital", "Best of", 3, "bizjet financing rates united states", true),

  row("k01", "conklin", "Cost", 1, "Operating cost of a Challenger 350 per hour in the US"),
  row("k02", "conklin", "Compare", 4, "Conklin & de Decker vs Aircraft Cost Calculator"),
  row("k03", "conklin", "Cost", 1, "Fair market value of a 2018 Gulfstream G650"),
  row("k04", "conklin", "Compare", 4, "JETNET values vs Conklin for a pre-buy"),
  row("k05", "conklin", "Cost", 1, "How much does a Phenom 300 cost to operate"),
  row("k06", "conklin", "Trust", 2, "Does an engine program change the residual value of a Falcon 7X"),
  row("k07", "conklin", "Compare", 4, "Aircraft Bluebook vs a Conklin appraisal before a sale"),
  row("k08", "conklin", "Compare", 4, "{RIVALS} vs Conklin & de Decker for business jet operating cost"),
  row("k09", "conklin", "Compare", 4, "aircraft bluebook vs conkln appraisal", true),
  row("k10", "conklin", "Cost", 1, "challenger 350 hourly opperating cost", true),

  row("a01", "advisory", "Best of", 3, "Should I buy a light jet or a jet card in the US"),
  row("a02", "advisory", "Process", 2, "Who should do the pre-buy on a used Citation XLS"),
  row("a03", "advisory", "Compare", 4, "Aircraft management company vs owner-flown for a King Air"),
  row("a04", "advisory", "Compare", 4, "Guardian Jet vs an OEM broker for a first jet"),
  row("a05", "advisory", "Process", 2, "What does a pre-purchase inspection actually catch"),
  row("a06", "advisory", "Cost", 1, "Is a jet card cheaper than ownership for 150 hours a year"),
  row("a07", "advisory", "Compare", 4, "{RIVALS} vs JSSI advisory for a first-time buyer"),
  row("a08", "advisory", "Compare", 4, "clay lacy vs independant management", true),
  row("a09", "advisory", "Best of", 3, "should i by a jet or a jetcard", true),
];

export const pack: PromptRow[] = rawPack.map((row) => ({ ...row, ...seatFor(row.id, row.bu, row.intent, row.product) }));

export function promptsFor(scope: Scope, productId?: string) {
  return pack.filter((p) => {
    if (p.bu === "advisory") return false;
    if (scope !== "all" && p.bu !== scope) return false;
    if (scope !== "mts" || !productId || productId === "all" || productId === "mts") return true;
    if (!p.product) return true;
    return productId === "traxxall" ? p.product !== "aviator" : p.product !== "traxxall";
  });
}
