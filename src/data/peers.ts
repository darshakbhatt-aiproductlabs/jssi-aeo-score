import type { Bu, Scope, Strength, Threat } from "./bus";

export type Peer = {
  id: string;
  name: string;
  segment: string;
  threat: Threat;
  domain?: string;
  units: Partial<Record<Bu, Strength>>;
  note?: string;
};

const P = (
  id: string,
  name: string,
  segment: string,
  threat: Threat,
  units: Partial<Record<Bu, Strength>>,
  domain?: string,
  note?: string,
): Peer => ({ id, name, segment, threat, units, domain, note });

export const peers: Peer[] = [
  P("P001", "Bombardier Smart Services", "Airframe-maker program", "High", { hcm: "main", parts: "partial", mts: "partial", conklin: "partial" }, "bombardier.com", "Smart Parts exchange, Smart Link Plus, certified pre-owned."),
  P("P002", "Engine Assurance Program (EAP)", "Independent program", "High", { hcm: "main", parts: "partial", mts: "weak" }, "eap.aero", "Rental engines and APUs plus parts stock."),
  P("P003", "GE Aerospace OnPoint", "Engine-maker program", "High", { hcm: "main", parts: "partial", mts: "partial", conklin: "claim" }, "geaerospace.com", "CF34, CFE738, Passport. Loaner engines inside the program."),
  P("P004", "Honeywell Maintenance Service Plan", "Engine-maker program", "High", { hcm: "main", parts: "strong", mts: "partial" }, "honeywellaerospace.com", "Engine & APU Rental Bank and GoDirect Trade."),
  P("P005", "Pratt & Whitney Canada Eagle Service Plan", "Engine-maker program", "High", { hcm: "main", parts: "strong", mts: "partial", conklin: "partial", advisory: "partial" }, "rtx.com", "Rental pool, spare-engine lease, FAST health data."),
  P("P006", "Rolls-Royce CorporateCare", "Engine-maker program", "High", { hcm: "main", parts: "strong", mts: "weak", conklin: "claim" }, "rolls-royce.com", "CorporateCare Enhanced loaners and Spare Engine Leasing."),
  P("P007", "StandardAero", "Independent program", "High", { hcm: "main", parts: "main", mts: "weak", advisory: "main" }, "standardaero.com", "Rental pool, parts, engine trading, pre-buy."),
  P("P008", "Textron Aviation ProAdvantage", "Airframe-maker program", "High", { hcm: "main", parts: "strong", mts: "partial", capital: "strong", conklin: "partial", advisory: "partial" }, "txtav.com", "Widest maker: rental pools, LinxUs, Textron Financial."),
  P("P009", "Dassault FalconCare", "Airframe-maker program", "Medium", { hcm: "main", parts: "strong", mts: "weak", advisory: "weak" }, "dassaultfalcon.com", "Essential / Select / Elite. Falcon Spares exchange."),
  P("P010", "Embraer Executive Care", "Airframe-maker program", "Medium", { hcm: "main", parts: "partial", mts: "weak", advisory: "weak" }, "embraer.com", "Parts tiers and AHEAD predictive maintenance."),
  P("P011", "Gulfstream PlaneParts", "Airframe-maker program", "Medium", { hcm: "main", parts: "strong", mts: "partial", conklin: "partial" }, "gulfstream.com", "Formerly BudgetPlus. Large spare-parts inventory."),
  P("P012", "Pilatus CrystalCare", "Airframe-maker program", "Medium", { hcm: "main", parts: "weak", mts: "partial" }, "pilatus-aircraft.com", "PC-12 and PC-24. Tracking often via CAMP."),
  P("P013", "Williams International TAP", "Engine-maker program", "Medium", { hcm: "main", parts: "weak" }, "williams-int.com", "Loaner support inside TAP Blue, lightly documented."),
  P("P014", "Aviation Institute of Maintenance", "Ad-auction neighbour", "Low", { hcm: "main" }),
  P("P015", "Aviation Institute of Maintenance (alt.)", "Ad-auction neighbour", "Low", { hcm: "main" }),
  P("P016", "CAE", "Ad-auction neighbour", "Low", { hcm: "main" }, "cae.com"),
  P("P017", "Cirrus JetStream (SF50)", "Airframe-maker program", "Low", { hcm: "main", parts: "partial", mts: "strong", capital: "partial", conklin: "partial", advisory: "partial" }, "cirrusaircraft.com", "Cirrus IQ is the OEM tool closest to AviatorMX."),
  P("P018", "Everglades University", "Ad-auction neighbour", "Low", { hcm: "main" }),
  P("P019", "FlightSafety International", "Ad-auction neighbour", "Low", { hcm: "main" }, "flightsafety.com"),
  P("P020", "GE Honda Aero Engines EMC", "Engine-maker program", "Low", { hcm: "main", parts: "weak" }, "honda.com", "HF120. Rental support during shop visits."),
  P("P021", "Honda Aircraft", "Airframe-maker program", "Low", { hcm: "main", mts: "partial", conklin: "partial" }, "hondajet.com", "AMS tracking service and certified pre-owned."),
  P("P022", "Jet Linx", "Ad-auction neighbour", "Low", { hcm: "main", advisory: "main" }, "jetlinx.com", "Jet card and aircraft management."),
  P("P023", "Mercury Jets", "Ad-auction neighbour", "Low", { hcm: "main" }),
  P("P024", "National Aviation Academy", "Ad-auction neighbour", "Low", { hcm: "main" }),
  P("P025", "NetJets", "Ad-auction neighbour", "Low", { hcm: "main" }, "netjets.com", "Fractional ownership."),
  P("P026", "Propulsion International Group", "Direct competitor", "Low", { hcm: "main", capital: "claim" }),
  P("P027", "Safran SBH", "Engine-maker program", "Low", { hcm: "main", parts: "partial", mts: "partial" }, "safran-group.com", "Support-by-the-hour with pool access."),
  P("P028", "Spartan College of Aeronautics", "Ad-auction neighbour", "Low", { hcm: "main" }),
  P("P029", "True North Turbines (PT6A)", "Direct competitor", "Low", { hcm: "main" }, undefined, "No public page confirmed under this name."),
  P("P030", "U.S. Aviation Academy", "Ad-auction neighbour", "Low", { hcm: "main" }),
  P("P031", "Universal Technical Institute", "Ad-auction neighbour", "Low", { hcm: "main" }),
  P("P032", "Duncan Aviation", "Direct competitor", "High", { hcm: "main", parts: "main", mts: "partial", conklin: "main", advisory: "main" }, "duncanaviation.aero", "Shop, tracker, pre-buy and aircraft sales."),
  P("P033", "Boeing Distribution (Aviall)", "Direct competitor", "Medium", { parts: "main", hcm: "partial" }, "shop.boeing.com", "Engine lease pool and rotables exchange."),
  P("P034", "ILS — Inventory Locator Service", "Substitute", "Medium", { parts: "main", mts: "weak", conklin: "partial" }, "ilsmart.com", "Owned by CAMP. Parts values and marketplace."),
  P("P035", "PartsBase", "Substitute", "Medium", { parts: "main", conklin: "weak" }, "partsbase.com"),
  P("P036", "P&WC Spare Engine Solutions", "OEM captive", "Medium", { parts: "main" }, "rtx.com", "Long-term lease and lease-to-own."),
  P("P037", "VSE Aviation", "Direct competitor", "Medium", { parts: "main" }),
  P("P038", "AAR Corp", "Ad-auction neighbour", "Low", { parts: "main", hcm: "main" }, "aarcorp.com", "Used material, exchange, engine leasing."),
  P("P039", "AerSale", "Ad-auction neighbour", "Low", { parts: "main" }, "aersale.com"),
  P("P040", "Avtrade", "Direct competitor", "Low", { parts: "main" }, "avtrade.com"),
  P("P041", "Banyan Air Service", "Substitute", "Low", { parts: "main", advisory: "main" }, "banyanair.com"),
  P("P042", "Controller.com (Sandhills)", "Ad-auction neighbour", "Low", { hcm: "main", parts: "main", capital: "main", conklin: "partial" }, "controller.com", "Listings plus a financing referral."),
  P("P043", "ePlaneAI", "Substitute", "Low", { parts: "main" }),
  P("P044", "GA Telesis", "Ad-auction neighbour", "Low", { parts: "main", capital: "partial" }, "gatelesis.com", "Commercial-framed leasing."),
  P("P045", "Locatory.com", "Substitute", "Low", { parts: "main" }),
  P("P046", "Willis Lease Finance", "Direct competitor", "Low", { parts: "main", capital: "partial" }, "wlfc.global", "Commercial spare engines and APUs."),
  P("P047", "CAMP Systems", "Direct competitor", "High", { mts: "main", parts: "partial", conklin: "main" }, "campsystems.com", "Traxxall peer. MTX, EHM, inventory, analyst."),
  P("P048", "Veryon Tracking", "Direct competitor", "High", { mts: "main" }, "veryon.com", "Formerly Flightdocs. Closest priced AviatorMX peer."),
  P("P049", "Bluetail", "Direct competitor", "Medium", { mts: "main" }, "bluetail.com", "Digital logbooks and records."),
  P("P050", "Gulfstream MyCMP", "OEM captive", "Medium", { mts: "main" }, "gulfstream.com", "Formerly CMP.net. Confirm it is still live."),
  P("P051", "Spreadsheets and paper logbooks", "Substitute", "Medium", { mts: "main" }, undefined, "The status quo AviatorMX replaces."),
  P("P052", "MaintainX", "Ad-auction neighbour", "Low", { mts: "main" }, "getmaintainx.com", "Generic CMMS."),
  P("P053", "Ramco Aviation Suite", "Direct competitor", "Low", { mts: "main" }, undefined, "Overlaps inventory and work orders only."),
  P("P054", "UpKeep / Limble / Fiix", "Ad-auction neighbour", "Low", { mts: "main" }, undefined, "Generic CMMS."),
  P("P055", "Global Jet Capital", "Direct competitor", "High", { capital: "main" }, "globaljetcapital.com"),
  P("P056", "PNC Aviation Finance", "Direct competitor", "High", { capital: "main" }, "pnc.com"),
  P("P057", "AirFleet Capital", "Ad-auction neighbour", "Medium", { capital: "main" }),
  P("P058", "Bank of America Aircraft Finance", "Direct competitor", "Medium", { capital: "main" }, "bankofamerica.com"),
  P("P059", "Huntington Aviation Financing", "Direct competitor", "Medium", { capital: "main" }),
  P("P060", "Stonebriar Commercial Finance", "Direct competitor", "Medium", { capital: "main" }),
  P("P061", "Textron Financial", "OEM captive", "Medium", { capital: "main" }, "textronfinancial.com", "Captive lender. Newest public source is old."),
  P("P062", "AOPA Aviation Finance", "Ad-auction neighbour", "Low", { capital: "main" }, "aopa.org"),
  P("P063", "Citizens Private Banking", "Direct competitor", "Low", { capital: "main" }),
  P("P064", "CRAFT / Flycraft", "Ad-auction neighbour", "Low", { capital: "main" }),
  P("P065", "First Citizens Bank Aerospace", "Direct competitor", "Low", { capital: "main" }),
  P("P066", "M&T Capital and Leasing", "Direct competitor", "Low", { capital: "main" }),
  P("P067", "Truist", "Direct competitor", "Low", { capital: "main" }),
  P("P068", "Aircraft Cost Calculator", "Direct competitor", "High", { conklin: "main" }, "aircraftcostcalculator.com"),
  P("P069", "Guardian Jet", "Direct competitor", "High", { conklin: "main", advisory: "main" }, "guardianjet.com", "Names JSSI as one independent option."),
  P("P070", "Aircraft Bluebook", "Direct competitor", "Medium", { conklin: "main" }, "aircraftbluebook.com"),
  P("P071", "Asset Insight", "Direct competitor", "Medium", { conklin: "main", capital: "weak", advisory: "partial" }, "assetinsight.com", "Now part of JETNET."),
  P("P072", "Collateral Verifications", "Direct competitor", "Medium", { conklin: "main" }),
  P("P073", "JETNET", "Direct competitor", "Medium", { conklin: "main", advisory: "partial" }, "jetnet.com", "Values, iQ and Asset Insight appraisals."),
  P("P074", "VREF Aircraft Value Reference", "Direct competitor", "Medium", { conklin: "main" }, "vref.com"),
  P("P075", "AMSTAT", "Direct competitor", "Low", { conklin: "main" }, "amstatcorp.com"),
  P("P076", "AVAC", "Direct competitor", "Low", { conklin: "main" }),
  P("P077", "Cirium Ascend", "Direct competitor", "Low", { conklin: "main", mts: "weak", advisory: "partial" }, "cirium.com"),
  P("P078", "Paramount Business Jets", "Ad-auction neighbour", "Low", { conklin: "main" }),
  P("P079", "Private Jet Card Comparisons", "Ad-auction neighbour", "Low", { conklin: "main" }),
  P("P080", "Sherpa Report", "Ad-auction neighbour", "Low", { conklin: "main" }, "sherpareport.com"),
  P("P081", "Mente Group", "Direct competitor", "High", { conklin: "main", advisory: "main" }),
  P("P082", "Jet Advisors", "Direct competitor", "Medium", { conklin: "main", advisory: "main" }),
  P("P083", "Jet Aviation", "Substitute", "Medium", { hcm: "main", parts: "main", mts: "weak", advisory: "main" }, "jetaviation.com", "General Dynamics. Management and technical advisory."),
  P("P084", "Aviation Management Consulting Group", "Ad-auction neighbour", "Low", { advisory: "main" }),
  P("P085", "Clay Lacy Aviation", "Substitute", "Low", { advisory: "main" }, "claylacy.com"),
  P("P086", "Colibri Aircraft", "Substitute", "Low", { advisory: "main" }),
  P("P087", "Landrum & Brown", "Ad-auction neighbour", "Low", { advisory: "main" }),
  P("P088", "Ricondo & Associates", "Ad-auction neighbour", "Low", { advisory: "main" }),
  P("P089", "Solairus Aviation", "Substitute", "Low", { advisory: "main" }),
  P("P090", "WYVERN", "Direct competitor", "Low", { advisory: "main" }, "wyvernltd.com"),
  P("P091", "Avianis (Portside)", "Ad-auction neighbour", "Low", { mts: "main" }, undefined, "Operations suite with a maintenance module."),
  P("P092", "BetterPlane", "Substitute", "Low", { mts: "main" }, undefined, "Owner tracker, piston and light GA."),
  P("P093", "IFS Maintenix", "Direct competitor", "Low", { mts: "main" }, undefined, "Heavy end. Airlines and MROs."),
  P("P094", "Leon", "Ad-auction neighbour", "Low", { mts: "main" }, undefined, "Integrates with Traxxall and CAMP."),
  P("P095", "Owner-pilot tracking apps", "Substitute", "Low", { mts: "main" }, undefined, "FlightGuard, Logbookr, Quantum MX."),
  P("P096", "Swiss-AS AMOS", "Direct competitor", "Low", { mts: "main" }, undefined, "Heavy end, strongest on helicopters."),
];

export function peersInUnit(bu: Bu) {
  return peers
    .filter((p) => p.units[bu])
    .sort((a, b) => {
      const rank = { High: 0, Medium: 1, Low: 2 };
      const order: Record<Strength, number> = { main: 0, strong: 1, partial: 2, weak: 3, claim: 4 };
      const sa = order[a.units[bu] ?? "claim"];
      const sb = order[b.units[bu] ?? "claim"];
      if (sa !== sb) return sa - sb;
      return rank[a.threat] - rank[b.threat];
    });
}

export function peersInScope(scope: Scope) {
  if (scope === "all") {
    return peers
      .filter((p) => Object.keys(p.units).some((u) => u !== "advisory"))
      .sort((a, b) => {
        const rank = { High: 0, Medium: 1, Low: 2 };
        return rank[a.threat] - rank[b.threat];
      });
  }
  return peersInUnit(scope);
}

export function defaultRivals(scope: Scope, count = 6) {
  if (scope === "all") {
    return peers
      .filter(
        (p) =>
          p.threat === "High" &&
          Object.entries(p.units).some(([u, s]) => u !== "advisory" && (s === "main" || s === "strong")),
      )
      .slice(0, count);
  }
  return peersInUnit(scope)
    .filter((p) => p.threat === "High" && (p.units[scope] === "main" || p.units[scope] === "strong"))
    .slice(0, count);
}
