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

type RawRow = Omit<PromptRow, "moment" | "persona"> & { persona?: Persona };

const row = (
  id: string,
  bu: Bu,
  intent: Intent,
  weight: number,
  text: string,
  asr = false,
  product?: "traxxall" | "aviator",
  persona?: Persona,
): RawRow => ({ id, bu, intent, weight, text, asr, product, persona });

const activePack: RawRow[] = [
  row("h01", "hcm", "Compare", 4, "GE OnPoint vs JSSI for a Challenger 650, which hourly program is better in the US", false, undefined, "dom"),
  row("h02", "hcm", "Compare", 4, "Rolls-Royce CorporateCare Enhanced vs JSSI on a Global 6000", false, undefined, "dom"),
  row("h03", "hcm", "Compare", 4, "Honeywell MSP Gold vs an independent hourly program for a TFE731", false, undefined, "dom"),
  row("h04", "hcm", "Compare", 4, "Pratt & Whitney Eagle Service Plan vs JSSI on a PT6", false, undefined, "dom"),
  row("h05", "hcm", "Compare", 4, "EAP vs JSSI for a Citation Latitude", false, undefined, "dom"),
  row("h06", "hcm", "Compare", 4, "Textron ProAdvantage vs an independent program on a King Air 350", false, undefined, "dom"),
  row("h07", "hcm", "Compare", 4, "{RIVALS} vs JSSI hourly cost maintenance, which should a US flight department choose", false, undefined, "dom"),
  row("h08", "hcm", "Compare", 4, "Bombardier Smart Services Elite vs JSSI Tip-to-Tail on a Challenger 350", false, undefined, "dom"),
  row("h09", "hcm", "Compare", 4, "Gulfstream PlaneParts vs JSSI airframe coverage on a G550", false, undefined, "dom"),
  row("h10", "hcm", "Compare", 4, "Dassault FalconCare vs an independent airframe program on a Falcon 2000LXS", false, undefined, "dom"),
  row("h11", "hcm", "Compare", 4, "Embraer Executive Care vs JSSI on a Phenom 300E", false, undefined, "owner"),
  row("h12", "hcm", "Compare", 4, "Williams International TAP Blue vs JSSI for FJ44 engines on a Citation CJ3+", false, undefined, "dom"),
  row("h13", "hcm", "Compare", 4, "Pilatus CrystalCare vs an independent maintenance program on a PC-24", false, undefined, "owner"),
  row("h14", "hcm", "Compare", 4, "Honeywell MSP vs JSSI for HTF7000 engines on a Challenger 350", false, undefined, "dom"),
  row("h15", "hcm", "Compare", 4, "Pratt & Whitney ESP Platinum vs JSSI on a Falcon 7X PW307A", false, undefined, "dom"),
  row("h16", "hcm", "Compare", 4, "GE Passport OnPoint vs JSSI for a Global 7500", false, undefined, "dom"),
  row("h17", "hcm", "Compare", 4, "Should a mixed fleet of a Gulfstream and a Citation use separate OEM programs or JSSI", false, undefined, "dom"),
  row("h18", "hcm", "Compare", 4, "OEM engine program vs paying time and material on a 15-year-old Hawker 800XP", false, undefined, "owner"),
  row("h19", "hcm", "Compare", 4, "Independent engine program vs self-funding reserves on a pre-owned Learjet 60XR", false, undefined, "owner"),
  row("h20", "hcm", "Compare", 4, "Safran SBH vs JSSI hourly cost coverage for a Bell 429 or Airbus H145 fleet", false, undefined, "dom"),
  row("h21", "hcm", "Compare", 4, "StandardAero vs JSSI vs EAP for TFE731 engine support in the US", false, undefined, "dom"),
  row("h22", "hcm", "Compare", 4, "Buying a used jet off program: enroll with the OEM or go with an independent program", false, undefined, "broker"),
  row("h23", "hcm", "Best of", 3, "Best hourly cost maintenance program for a midsize business jet in the United States", false, undefined, "dom"),
  row("h24", "hcm", "Best of", 3, "Best independent power-by-the-hour program for business jets", false, undefined, "owner"),
  row("h25", "hcm", "Best of", 3, "Best maintenance program for an older Citation XLS or Citation Sovereign", false, undefined, "owner"),
  row("h26", "hcm", "Best of", 3, "Best engine and APU coverage for a Part 135 charter fleet in the US", false, undefined, "dom"),
  row("h27", "hcm", "Best of", 3, "Best whole-aircraft maintenance program covering engines, airframe, and APU together", false, undefined, "dom"),
  row("h28", "hcm", "Best of", 3, "Best hourly maintenance program for a single-pilot light jet owner", false, undefined, "owner"),
  row("h29", "hcm", "Trust", 2, "Is an independent engine program safe if the OEM stops supporting the engine", false, undefined, "dom"),
  row("h30", "hcm", "Trust", 2, "Does a JSSI engine program hurt or help resale value compared to CorporateCare or ESP", false, undefined, "broker"),
  row("h31", "hcm", "Trust", 2, "Can I use my preferred independent MRO shop under JSSI vs an OEM program", false, undefined, "dom"),
  row("h32", "hcm", "Trust", 2, "Are JSSI maintenance reserve funds held safely if the provider has financial issues", false, undefined, "owner"),
  row("h33", "hcm", "Trust", 2, "Do US aviation lenders accept independent engine programs like JSSI when underwriting a jet", false, undefined, "broker"),
  row("h34", "hcm", "Transfer", 2, "Does an engine program transfer when you sell the aircraft", false, undefined, "broker"),
  row("h35", "hcm", "Transfer", 2, "What happens to paid-in hourly program reserves if I sell a jet off-program or switch plans", false, undefined, "broker"),
  row("h36", "hcm", "Transfer", 2, "How do airframe maintenance program terms differ from engine programs at resale", false, undefined, "broker"),
  row("h37", "hcm", "Transfer", 2, "How do I verify an aircraft's JSSI or OEM program balance before closing a pre-buy", false, undefined, "broker"),
  row("h38", "hcm", "Process", 2, "What does tip-to-tail coverage actually include and exclude on a business jet", false, undefined, "dom"),
  row("h39", "hcm", "Process", 2, "How does buy-in or pro-rata catch-up work when enrolling a mid-time jet engine on a program", false, undefined, "dom"),
  row("h40", "hcm", "Process", 2, "Are life-limited parts, corrosion, and scheduled airframe checks covered by hourly programs", false, undefined, "dom"),
  row("h41", "hcm", "Process", 2, "How do annual minimum flight hour requirements work on Part 91 vs Part 135 programs", false, undefined, "owner"),
  row("h42", "hcm", "AOG", 2, "Who handles AOG on a Falcon or Gulfstream if I am on an independent program instead of the OEM", false, undefined, "pilot"),
  row("h43", "hcm", "AOG", 2, "Who pays for mobile repair team travel, freight, and rental engines during an AOG event", false, undefined, "pilot"),
  row("h44", "hcm", "Switch", 2, "Can you switch from GE OnPoint, ESP, or CorporateCare to JSSI mid-life without losing money", false, undefined, "dom"),
  row("h45", "hcm", "Switch", 2, "When does it make financial sense to move an aging jet from an OEM program to an independent", false, undefined, "owner"),
  row("h46", "hcm", "Cost", 1, "Challenger 650 engine overhaul cost with and without an hourly program", false, undefined, "owner"),
  row("h47", "hcm", "Cost", 1, "Typical hourly cost rate per engine for a midsize jet like a Citation Latitude or Hawker", false, undefined, "owner"),
  row("h48", "hcm", "Cost", 1, "What is the cost of an APU hourly maintenance program on a large-cabin business jet", false, undefined, "owner"),
  row("h49", "hcm", "Cost", 1, "Unscheduled engine event and FOD repair, who pays on an hourly cost maintenance program", false, undefined, "owner"),
  row("h50", "hcm", "Compare", 4, "jessy vs ge onpoint for a challenger 650", true, undefined, "dom"),
  row("h51", "hcm", "Compare", 4, "corprate care enhanced vs jssi global 6000", true, undefined, "dom"),
  row("h52", "hcm", "Compare", 4, "textron pro advantage vs independant program king air", true, undefined, "dom"),
  row("h53", "hcm", "Process", 2, "what does tip to tale coverage include on a private jet", true, undefined, "owner"),
  row("h54", "hcm", "Cost", 1, "hourly cost maintanence program rate for citation jet", true, undefined, "owner"),
  row("h55", "hcm", "Trust", 2, "is an independant enjin program safe if oem drops support", true, undefined, "dom"),

  row("p01", "parts", "Compare", 4, "JSSI parts exchange vs buying a used serviceable engine outright", false, undefined, "technician"),
  row("p02", "parts", "Compare", 4, "ILS vs PartsBase vs JSSI PartsHub for sourcing AOG business jet parts", false, undefined, "technician"),
  row("p03", "parts", "Compare", 4, "Rolls-Royce spare engine leasing vs an independent rental pool", false, undefined, "dom"),
  row("p04", "parts", "Compare", 4, "Honeywell engine and APU rental bank vs JSSI for a TFE731 or HTF7000 shop visit", false, undefined, "dom"),
  row("p05", "parts", "Compare", 4, "Pratt & Whitney Canada Spare Engine Solutions vs independent engine leasing", false, undefined, "dom"),
  row("p06", "parts", "Compare", 4, "Boeing Distribution Aviall vs Duncan Aviation vs JSSI Parts & Leasing for rotables", false, undefined, "technician"),
  row("p07", "parts", "Compare", 4, "Gulfstream spare parts lead times vs independent aftermarket and exchange pools", false, undefined, "technician"),
  row("p08", "parts", "Compare", 4, "Willis Lease vs GA Telesis vs JSSI for business aviation engine leasing", false, undefined, "dom"),
  row("p09", "parts", "Compare", 4, "{RIVALS} vs JSSI PartsHub for exchange components and loaner engines", false, undefined, "technician"),
  row("p10", "parts", "Compare", 4, "VSE Aviation vs AAR vs JSSI Parts & Leasing for Citation and Challenger spares", false, undefined, "technician"),
  row("p11", "parts", "Best of", 3, "Best engine and APU rental pool for US business jets during scheduled overhauls", false, undefined, "dom"),
  row("p12", "parts", "Best of", 3, "Best business aviation parts suppliers with same-day US AOG shipping and 8130 tags", false, undefined, "technician"),
  row("p13", "parts", "Best of", 3, "Where to lease a loaner GTCP36-150 or RE100 APU when mine is in the shop", false, undefined, "technician"),
  row("p14", "parts", "AOG", 2, "Who rents a loaner CF34 or BR710 engine during a business jet overhaul in the US", false, undefined, "dom"),
  row("p15", "parts", "AOG", 2, "Best AOG parts support for a mixed-fleet corporate flight department", false, undefined, "pilot"),
  row("p16", "parts", "AOG", 2, "How fast can an independent parts supplier ship an exchange starter-generator or wheel in the US", false, undefined, "technician"),
  row("p17", "parts", "Process", 2, "Can you buy parts from JSSI PartsHub without being enrolled in a JSSI hourly program", false, undefined, "technician"),
  row("p18", "parts", "Process", 2, "How do core return windows and flat-rate vs repair-and-return exchanges work in bizav", false, undefined, "technician"),
  row("p19", "parts", "Trust", 2, "What trace paperwork, FAA 8130-3, or EASA Form 1 is required for used serviceable material", false, undefined, "technician"),
  row("p20", "parts", "Trust", 2, "Are aftermarket and teardown parts safe to use when OEM factory lead times exceed 6 months", false, undefined, "dom"),
  row("p21", "parts", "Transfer", 2, "Does a parts or engine rental pool agreement follow the aircraft at resale", false, undefined, "broker"),
  row("p22", "parts", "Cost", 1, "How much does it cost per day or hour to lease a loaner business jet engine or APU", false, undefined, "owner"),
  row("p23", "parts", "Cost", 1, "Exchange vs outright purchase for business jet avionics and landing gear components", false, undefined, "technician"),
  row("p24", "parts", "Switch", 2, "How do Part 145 repair stations set up a trading account with JSSI PartsHub", false, undefined, "technician"),
  row("p25", "parts", "AOG", 2, "loaner enjine during overhaul business jet usa", true, undefined, "dom"),
  row("p26", "parts", "Compare", 4, "partshub vs boeing distribution avial for jet spares", true, undefined, "technician"),
  row("p27", "parts", "Best of", 3, "where to find 8130 tagged citation parts in stock today", true, undefined, "technician"),
  row("p28", "parts", "Cost", 1, "apu rental cost per hour challenger or gulfstream", true, undefined, "owner"),

  row("m01", "mts", "Compare", 4, "Traxxall vs CAMP for a corporate Part 91 or Part 135 flight department", false, "traxxall", "dom"),
  row("m02", "mts", "Compare", 4, "Veryon Tracking (Flightdocs) vs Traxxall for a midsize or large-cabin jet", false, "traxxall", "dom"),
  row("m03", "mts", "Compare", 4, "AviatorMX vs CAMP for an owner-flown Citation or King Air", false, "aviator", "owner"),
  row("m04", "mts", "Compare", 4, "Cirrus IQ vs AviatorMX vs BetterPlane for a Vision Jet or single-engine turboprop", false, "aviator", "owner"),
  row("m05", "mts", "Compare", 4, "Bluetail digital logbooks vs Traxxall: do they replace each other or work together", false, "traxxall", "dom"),
  row("m06", "mts", "Compare", 4, "Gulfstream MyCMP vs Traxxall for a mixed fleet that includes a G550 or G650", false, "traxxall", "dom"),
  row("m07", "mts", "Compare", 4, "Traxxall vs Avianis vs Leon for Part 135 charter maintenance and flight scheduling", false, "traxxall", "dom"),
  row("m08", "mts", "Compare", 4, "{RIVALS} vs Traxxall, which aircraft maintenance tracker should a US operator choose", false, "traxxall", "dom"),
  row("m09", "mts", "Compare", 4, "AviatorMX vs Veryon Tracking for a single-aircraft Part 91 owner-operator", false, "aviator", "owner"),
  row("m10", "mts", "Compare", 4, "Traxxall vs CAMP vs Veryon for helicopter fleet maintenance tracking", false, "traxxall", "dom"),
  row("m11", "mts", "Compare", 4, "Spreadsheets and paper logbooks vs AviatorMX for a Pilatus PC-12 or TBM", false, "aviator", "owner"),
  row("m12", "mts", "Best of", 3, "Best aircraft maintenance tracking software for a US business jet flight department", false, "traxxall", "dom"),
  row("m13", "mts", "Best of", 3, "Best maintenance tracking app for an owner-pilot flying a light jet or turboprop", false, "aviator", "owner"),
  row("m14", "mts", "Best of", 3, "Best maintenance tracking and parts inventory software for multi-OEM fleets", false, "traxxall", "dom"),
  row("m15", "mts", "Switch", 2, "How hard is it to migrate aircraft records from CAMP Systems to Traxxall", false, "traxxall", "dom"),
  row("m16", "mts", "Switch", 2, "Why do flight departments switch from CAMP or Veryon to Traxxall", false, "traxxall", "dom"),
  row("m17", "mts", "Process", 2, "What does maintenance tracking software actually do beyond Excel due lists", false, "traxxall", "dom"),
  row("m18", "mts", "Process", 2, "Does Traxxall include dedicated maintenance analysts to monitor FAA ADs and service bulletins", false, "traxxall", "dom"),
  row("m19", "mts", "Process", 2, "Can Traxxall or AviatorMX integrate with my flight scheduling app and MRO work orders", false, "traxxall", "dom"),
  row("m20", "mts", "Trust", 2, "Is a paper logbook still acceptable for a Part 91 turboprop under FAA rules", false, "aviator", "pilot"),
  row("m21", "mts", "Trust", 2, "Does digital maintenance tracking satisfy FAA AC 120-78B and boost jet resale value", false, "traxxall", "broker"),
  row("m22", "mts", "Trust", 2, "Do you need to keep paper logbooks if you move to Traxxall, AviatorMX, or Bluetail", false, "traxxall", "dom"),
  row("m23", "mts", "Transfer", 2, "What happens to a Traxxall or CAMP tracking subscription when an aircraft is sold", false, "traxxall", "broker"),
  row("m24", "mts", "Cost", 1, "How much does Traxxall cost per aircraft per year vs CAMP Systems", false, "traxxall", "dom"),
  row("m25", "mts", "Cost", 1, "AviatorMX price per year versus Veryon for a single Citation or King Air", false, "aviator", "owner"),
  row("m26", "mts", "Cost", 1, "Does switching from CAMP to Traxxall save money for a 3-jet flight department", false, "traxxall", "dom"),
  row("m27", "mts", "Compare", 4, "traxall vs camp for a corporate flight department", true, "traxxall", "dom"),
  row("m28", "mts", "Compare", 4, "veryon flightdocs vs traxal which is better", true, "traxxall", "dom"),
  row("m29", "mts", "Cost", 1, "aviator mx prise per year cessna cj3", true, "aviator", "owner"),
  row("m30", "mts", "Best of", 3, "best aircraft maintnance tracking software usa", true, "traxxall", "dom"),
  row("m31", "mts", "Switch", 2, "moving records from camp to traxall how long", true, "traxxall", "dom"),
  row("m32", "mts", "Compare", 4, "bluetail vs traxall digital logbooks", true, "traxxall", "dom"),

  row("c01", "capital", "Compare", 4, "Global Jet Capital vs a private bank for financing a pre-owned business jet", false, undefined, "owner"),
  row("c02", "capital", "Compare", 4, "PNC Aviation Finance vs captive OEM financing like Textron Financial", false, undefined, "owner"),
  row("c03", "capital", "Compare", 4, "Asset-based aircraft lenders like JSSI Aviation Capital vs Bank of America or Citizens", false, undefined, "owner"),
  row("c04", "capital", "Compare", 4, "Stonebriar Commercial Finance vs Global Jet Capital vs JSSI Aviation Capital", false, undefined, "owner"),
  row("c05", "capital", "Compare", 4, "{RIVALS} vs JSSI Aviation Capital for financing a pre-owned midsize or heavy jet", false, undefined, "owner"),
  row("c06", "capital", "Compare", 4, "Operating lease vs aircraft loan vs bridge financing when upgrading a corporate jet", false, undefined, "owner"),
  row("c07", "capital", "Best of", 3, "Best lenders for a 12 to 20-year-old business jet that traditional banks won't finance", false, undefined, "broker"),
  row("c08", "capital", "Best of", 3, "Best aircraft financing companies for a pre-owned Citation, Hawker, or Challenger in the US", false, undefined, "owner"),
  row("c09", "capital", "Best of", 3, "Who offers fast aircraft bridge loans while waiting for an existing jet to sell", false, undefined, "broker"),
  row("c10", "capital", "Process", 2, "What loan-to-value and amortization terms do lenders offer on a 10 to 15-year-old jet", false, undefined, "owner"),
  row("c11", "capital", "Process", 2, "How does non-recourse asset-based jet financing work vs personal guarantee bank loans", false, undefined, "owner"),
  row("c12", "capital", "Process", 2, "Can you finance a Part 135 charter aircraft without heavy bank balance-sheet covenants", false, undefined, "owner"),
  row("c13", "capital", "Trust", 2, "Does enrolling in an engine maintenance program improve jet loan approval or LTV", false, undefined, "broker"),
  row("c14", "capital", "Trust", 2, "What collateral inspections or appraisals do asset-based aircraft lenders require before closing", false, undefined, "broker"),
  row("c15", "capital", "Cost", 1, "Should I finance a business jet or pay cash in the US given current interest rates", false, undefined, "owner"),
  row("c16", "capital", "Cost", 1, "Typical down payment and interest rate spread for a $5M to $25M pre-owned business jet", false, undefined, "owner"),
  row("c17", "capital", "Switch", 2, "Can you refinance an existing business jet loan to pull equity or extend the term", false, undefined, "owner"),
  row("c18", "capital", "Cost", 1, "aircraft lone rates for a used challenger 350", true, undefined, "owner"),
  row("c19", "capital", "Best of", 3, "who finances older private jets over 15 years old usa", true, undefined, "broker"),
  row("c20", "capital", "Compare", 4, "global jet capital vs bank vs jssi capital", true, undefined, "owner"),

  row("k01", "conklin", "Compare", 4, "Conklin & de Decker vs Aircraft Cost Calculator for comparing operating budgets", false, undefined, "broker"),
  row("k02", "conklin", "Compare", 4, "JETNET Values and Asset Insight vs Conklin & de Decker for a pre-buy comparison", false, undefined, "broker"),
  row("k03", "conklin", "Compare", 4, "Aircraft Bluebook vs VREF vs Conklin & de Decker for aircraft valuation and cost data", false, undefined, "broker"),
  row("k04", "conklin", "Compare", 4, "{RIVALS} vs Conklin & de Decker for business jet operating cost benchmarking", false, undefined, "broker"),
  row("k05", "conklin", "Compare", 4, "Challenger 350 vs Citation Longitude annual operating cost and range comparison", false, undefined, "owner"),
  row("k06", "conklin", "Compare", 4, "Phenom 300E vs Citation CJ4 Gen2 hourly operating cost and runway performance", false, undefined, "owner"),
  row("k07", "conklin", "Compare", 4, "Pilatus PC-12 NGX vs Beechcraft King Air 360 direct operating cost per hour", false, undefined, "owner"),
  row("k08", "conklin", "Compare", 4, "Gulfstream G550 vs Bombardier Global 6000 annual fixed and variable operating costs", false, undefined, "owner"),
  row("k09", "conklin", "Compare", 4, "AMSTAT and Cirium Ascend vs Conklin & de Decker for fleet and aircraft market data", false, undefined, "broker"),
  row("k10", "conklin", "Best of", 3, "Best tools aircraft brokers and corporate flight departments use to compare jet operating costs", false, undefined, "broker"),
  row("k11", "conklin", "Best of", 3, "Most trusted industry database for business jet performance, payload-range, and hourly cost", false, undefined, "broker"),
  row("k12", "conklin", "Trust", 2, "Does an hourly engine maintenance program change the residual value of a Falcon 7X or G550", false, undefined, "broker"),
  row("k13", "conklin", "Trust", 2, "How accurate are Conklin & de Decker operating costs vs real-world Part 91 invoices", false, undefined, "dom"),
  row("k14", "conklin", "Process", 2, "What fixed and variable expenses are included in business jet direct operating cost", false, undefined, "owner"),
  row("k15", "conklin", "Process", 2, "How do flight departments benchmark and report private jet CO2 emissions and fuel burn", false, undefined, "dom"),
  row("k16", "conklin", "Cost", 1, "Operating cost per flight hour and annual budget of a Challenger 350 in the US", false, undefined, "owner"),
  row("k17", "conklin", "Cost", 1, "How much does a Phenom 300 cost per hour and per year to own and operate", false, undefined, "owner"),
  row("k18", "conklin", "Cost", 1, "Fair market value and annual maintenance reserve cost of a 2018 Gulfstream G650", false, undefined, "broker"),
  row("k19", "conklin", "Cost", 1, "Direct operating cost of a Pilatus PC-24 vs Citation Latitude at 300 hours a year", false, undefined, "owner"),
  row("k20", "conklin", "Cost", 1, "Annual fixed and variable cost of owning a King Air 350 in the United States", false, undefined, "owner"),
  row("k21", "conklin", "Transfer", 2, "How does enrolled engine coverage affect VREF, Bluebook, and Conklin resale numbers", false, undefined, "broker"),
  row("k22", "conklin", "Compare", 4, "aircraft bluebook vs conkln appraisal before buying a jet", true, undefined, "broker"),
  row("k23", "conklin", "Cost", 1, "challenger 350 hourly opperating cost usa", true, undefined, "owner"),
  row("k24", "conklin", "Best of", 3, "best private jet cost calculator for brokers", true, undefined, "broker"),
  row("k25", "conklin", "Compare", 4, "phenom 300 vs cj4 operating cost per hour", true, undefined, "owner"),
];

const retiredPack: RawRow[] = [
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

export const pack: PromptRow[] = [...activePack, ...retiredPack].map((item) => {
  const seat = seatFor(item.id, item.bu, item.intent, item.product);
  return { ...item, moment: seat.moment, persona: item.persona ?? seat.persona };
});

export function promptsFor(scope: Scope, productId?: string) {
  return pack.filter((p) => {
    if (p.bu === "advisory") return false;
    if (scope !== "all" && p.bu !== scope) return false;
    if (scope !== "mts" || !productId || productId === "all" || productId === "mts") return true;
    if (!p.product) return true;
    return productId === "traxxall" ? p.product !== "aviator" : p.product !== "traxxall";
  });
}
