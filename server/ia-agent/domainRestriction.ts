import {
  CORPUS_UNAVAILABLE_MESSAGE,
  DOMAIN_RESTRICTION_POLICY,
  MAINTENANCE_DISCLAIMER,
  OUT_OF_DOMAIN_RESPONSE,
} from "@shared/constants";
import type { IASessionMode } from "./agent";

export type OutOfDomainCategory =
  | "automotive"
  | "marine"
  | "hvac"
  | "industrial"
  | "consumer_web"
  | "forums"
  | "general_non_aviation";

export interface DomainScopeResult {
  inScope: boolean;
  category?: OutOfDomainCategory;
}

const AVIATION_SIGNAL_PATTERNS: RegExp[] = [
  /\b(aircraft|airplane|aeroplane|aviation|helicopter|rotorcraft|glider|seaplane)\b/i,
  /\b(squawk|airworthiness|annual\s+inspection|100[\s-]?hour|preflight|postflight)\b/i,
  /\b(magneto|airframe|pitot|static\s+system|transponder|altimeter|avionics|elt)\b/i,
  /\b(cessna|piper|beechcraft|lycoming|continental|garmin|collins|king\s+radio)\b/i,
  /\b(faa|far\s*\d|airworthiness\s+directive|\bad[\s-]?\d|service\s+bulletin|\bsb[\s-]?\d)\b/i,
  /\b(a&p|inspection\s+authorization|certificated\s+mechanic|ia\s+mechanic)\b/i,
  /\bN\d{1,5}[A-Z]{0,2}\b/,
  /\b(pa-\d+|c-?172|c-?152|seneca|cherokee|bonanza|baron|archer|warrior)\b/i,
  /\b(landing\s+gear|propeller|vacuum\s+pump|carburetor\s+heat|mixture\s+control)\b/i,
  /\b(tail\s*number|logbook\s+entry|return\s+to\s+service|ops\s+check)\b/i,
  /\b(engine\s+rough|mag\s+drop|oil\s+pressure|cht|egt|fuel\s+smell)\b/i,
];

const OUT_OF_DOMAIN_RULES: { category: OutOfDomainCategory; patterns: RegExp[] }[] = [
  {
    category: "automotive",
    patterns: [
      /\bautomotive\b/i,
      /\b(car|automobile|vehicle)\s+(repair|diagnostic|maintenance|manual|engine|alternator|battery)\b/i,
      /\b(car|truck|suv|pickup|van)\s+(engine|alternator|battery|transmission|brakes?)\b/i,
      /\bcheck\s+engine\s+light\b/i,
      /\bobd-?ii?\b/i,
      /\b(brake\s+rotor|muffler|catalytic\s+converter|transmission\s+fluid)\b/i,
      /\b(honda|toyota|ford\s+f-?\d+|chevrolet|bmw|tesla|mercedes|nissan)\s+(repair|maintenance|service)\b/i,
      /\boil\s+change\s+(for\s+)?(my\s+)?(car|truck|suv|vehicle)\b/i,
      /\b(my|the)\s+(car|truck|suv|pickup|van)\b/i,
      /\bfix\s+(my\s+)?(car|truck|suv|pickup|van)\b/i,
    ],
  },
  {
    category: "marine",
    patterns: [
      /\bmarine\s+manual\b/i,
      /\b(boat|yacht|sailboat|outboard|stern\s+drive|inboard\s+marine)\b/i,
      /\b(marine\s+engine|boat\s+motor|propeller\s+shaft\s+seal)\b.*\b(boat|marine|yacht)\b/i,
      /\bfix\s+my\s+boat\b/i,
    ],
  },
  {
    category: "hvac",
    patterns: [
      /\bhvac\b/i,
      /\b(furnace|heat\s+pump|air\s+conditioning)\s+(repair|maintenance|installation|manual)\b/i,
      /\b(refrigerant\s+r-?410|r-?22)\b/i,
      /\b(thermostat|ductwork|compressor)\s+(repair|replacement)\b/i,
      /\bhome\s+(ac|a\/c|heating)\b/i,
    ],
  },
  {
    category: "industrial",
    patterns: [
      /\bindustrial\s+equipment\s+manual\b/i,
      /\b(forklift|conveyor|cnc\s+machine|press\s+brake|welding\s+robot)\s+(repair|maintenance|manual)\b/i,
      /\bfactory\s+equipment\b/i,
      /\bmanufacturing\s+line\s+maintenance\b/i,
    ],
  },
  {
    category: "consumer_web",
    patterns: [
      /\b(google|wikipedia|youtube|blog\s+post|consumer\s+website)\b/i,
      /\b(search\s+the\s+internet|look\s+it\s+up\s+online|random\s+article)\b/i,
      /\bchatgpt|openai\s+says\b/i,
    ],
  },
  {
    category: "forums",
    patterns: [
      /\b(reddit|stack\s*overflow|forum\s+post|unverified\s+forum)\b/i,
      /\bwhat\s+do\s+forums\s+say\b/i,
      /\bfacebook\s+group\b/i,
    ],
  },
  {
    category: "general_non_aviation",
    patterns: [
      /\b(how\s+to\s+fix|repair)\s+my\s+(lawn\s+mower|bicycle|motorcycle|dirt\s+bike)\b/i,
      /\b(plumbing|electrical\s+wiring|roof\s+repair|appliance\s+repair)\b/i,
      /\b(computer|laptop|phone|software)\s+(repair|troubleshoot)\b/i,
      /\b(cooking|recipe|medical|legal|tax)\b/i,
    ],
  },
];

function hasAviationSignal(query: string): boolean {
  return AVIATION_SIGNAL_PATTERNS.some(pattern => pattern.test(query));
}

function detectOutOfDomainCategory(query: string): OutOfDomainCategory | undefined {
  for (const rule of OUT_OF_DOMAIN_RULES) {
    if (rule.patterns.some(pattern => pattern.test(query))) return rule.category;
  }
  return undefined;
}

/** Hard bans — never treat as aviation even if shared terms (oil pressure, engine rough) appear. */
const HARD_OUT_OF_DOMAIN: OutOfDomainCategory[] = [
  "automotive",
  "marine",
  "hvac",
  "industrial",
  "general_non_aviation",
];

/** Returns whether the query is within approved aviation maintenance scope. */
export function assessDomainScope(query: string): DomainScopeResult {
  const trimmed = query.trim();
  if (!trimmed) return { inScope: true };

  const aviation = hasAviationSignal(trimmed);
  const category = detectOutOfDomainCategory(trimmed);

  if (category) {
    // Car/boat/HVAC/etc. always out of scope — shared words like "oil pressure" must not override.
    if (HARD_OUT_OF_DOMAIN.includes(category)) {
      return { inScope: false, category };
    }
    if (aviation && (category === "consumer_web" || category === "forums")) {
      return { inScope: false, category };
    }
    if (!aviation) return { inScope: false, category };
  }

  return { inScope: true };
}

export function buildOutOfDomainResponse(mode: IASessionMode = "squawk") {
  return {
    disclaimer: MAINTENANCE_DISCLAIMER,
    domainRestriction: true,
    outOfDomain: true,
    stopped: true,
    corpusAuthority: true,
    likelyCause: OUT_OF_DOMAIN_RESPONSE,
    nextStep: OUT_OF_DOMAIN_RESPONSE,
    whyThisStep: DOMAIN_RESTRICTION_POLICY.split("\n")[1]?.replace(/^- /, "") ?? OUT_OF_DOMAIN_RESPONSE,
    system: "ATA 20 — Standard Practices — Airframe",
    severity: "info" as const,
    sessionComplete: false,
    supportingSource: "",
    sources: [] as never[],
    references: [] as string[],
    sessionMode: mode,
    aiEnabled: true,
  };
}

export { DOMAIN_RESTRICTION_POLICY, CORPUS_UNAVAILABLE_MESSAGE, OUT_OF_DOMAIN_RESPONSE };