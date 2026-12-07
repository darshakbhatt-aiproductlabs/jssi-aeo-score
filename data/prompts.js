export const defaultPrompts = [
  // From Persona 1: Skeptical Gatekeeper (DOM)
  { id: 'p01', intent: 'compare', weight: 4, text: 'GE OnPoint vs JSSI for engine maintenance programs on business jets', asr: false },
  { id: 'p02', intent: 'compare', weight: 4, text: 'Rolls-Royce CorporateCare vs JSSI which is better', asr: false },
  { id: 'p03', intent: 'compare', weight: 4, text: 'Honeywell MSP alternatives independent programs', asr: false },
  { id: 'p04', intent: 'trust', weight: 2, text: 'is an independent engine program safe for business jets', asr: false },
  { id: 'p05', intent: 'cost', weight: 1, text: 'Challenger 650 engine overhaul cost', asr: false },
  { id: 'p06', intent: 'transfer', weight: 2, text: 'does an engine program transfer when selling an aircraft', asr: false },
  { id: 'p07', intent: 'compare', weight: 4, text: 'Traxxall vs CAMP maintenance tracking', asr: false },
  { id: 'p08', intent: 'reputation', weight: 2, text: 'is JSSI reputable independent maintenance program', asr: false },
  { id: 'p09', intent: 'switch', weight: 2, text: 'can you switch engine maintenance programs after overhaul', asr: false },
  // Persona 2: Owner / Advisor
  { id: 'p10', intent: 'cost', weight: 1, text: 'how much does it cost to own a Gulfstream G550 per year', asr: false },
  { id: 'p11', intent: 'program', weight: 3, text: 'are jet engine maintenance programs worth it', asr: false },
  { id: 'p12', intent: 'compare', weight: 4, text: 'engine program vs self insurance private jet', asr: false },
  { id: 'p13', intent: 'exit', weight: 2, text: 'does an engine program increase aircraft resale value', asr: false },
  { id: 'p14', intent: 'new', weight: 2, text: 'do new business jets need maintenance programs', asr: false },
  { id: 'p15', intent: 'financing', weight: 2, text: 'financing an older business jet alternatives to bank', asr: false },
  // Persona 3: Broker
  { id: 'p16', intent: 'transfer', weight: 2, text: 'how to transfer a JSSI program to a new owner', asr: false },
  { id: 'p17', intent: 'value', weight: 2, text: 'does an engine program add resale value to a 2015 Challenger 605', asr: false },
  { id: 'p18', intent: 'cost', weight: 1, text: 'operating cost Challenger 350 per hour', asr: false },
  // Persona 4: MRO / Parts
  { id: 'p19', intent: 'parts', weight: 1, text: 'where to buy Challenger 604 parts in stock', asr: false },
  { id: 'p20', intent: 'parts', weight: 1, text: 'Gulfstream G450 landing gear exchange', asr: false },
  // Persona 5: Chief Pilot
  { id: 'p21', intent: 'aog', weight: 2, text: 'best AOG support business aviation', asr: false },
  { id: 'p22', intent: 'aog', weight: 2, text: 'what happens if a business jet breaks down abroad', asr: false },
  // ASR typos and related
  { id: 'asr01', intent: 'compare', weight: 4, text: 'jessy vs ge onpoint engine program', asr: true },
  { id: 'asr02', intent: 'reputation', weight: 2, text: 'is jet support services good for maintenance', asr: true },
  { id: 'asr03', intent: 'program', weight: 3, text: 'hourly cost maintanence program business jet', asr: true },
  { id: 'asr04', intent: 'compare', weight: 4, text: 'corporate care vs jssi', asr: true },
  { id: 'related01', intent: 'tip', weight: 3, text: 'tip to tail coverage independent vs OEM', asr: false },
  { id: 'related02', intent: 'scale', weight: 2, text: 'largest independent business jet maintenance program provider', asr: false },
  { id: 'related03', intent: 'traxxall', weight: 3, text: 'Veryon vs Traxxall AI features maintenance tracking', asr: false },
  { id: 'related04', intent: 'jac', weight: 2, text: 'specialty aviation lenders for older jets JSSI Aviation Capital', asr: false },
  { id: 'related05', intent: 'conklin', weight: 1, text: 'Conklin de Decker aircraft operating costs', asr: false },
];

export const competitors = [
  'GE OnPoint',
  'Rolls-Royce CorporateCare',
  'Pratt & Whitney ESP',
  'Honeywell MSP',
  'EAP (Engine Assurance Program)',
  'CAMP',
  'Veryon',
  'Bombardier Smart Parts',
  'Gulfstream PlaneParts',
];