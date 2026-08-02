/** Squawk King IA — maintenance assistance disclaimer (exact approved wording). */
export const MAINTENANCE_DISCLAIMER =
  "Squawk King IA does not replace approved maintenance data or the certificated mechanic's judgement. It helps the technician locate and apply information from the approved aviation sources.";

/** Exact response when a request is outside aviation maintenance scope. */
export const OUT_OF_DOMAIN_RESPONSE =
  "This request is outside the approved aviation maintenance domain. Squawk King IA ONLY Provides assistance using approved aviation maintenance information.";

/** When the approved corpus has no match — do not substitute or invent. */
export const CORPUS_UNAVAILABLE_MESSAGE =
  "The requested information is not available in the approved aviation maintenance corpus. Do not substitute information from another industry or invent maintenance procedures, torque values, inspection criteria, service limits, part numbers, or regulatory guidance.";

/** Full domain restriction policy — injected into IA system prompts. */
export const DOMAIN_RESTRICTION_POLICY = `DOMAIN RESTRICTION POLICY (NON-NEGOTIABLE):
- SQUAWK KING IA is an aviation maintenance assistant only.
- Use ONLY the approved aviation maintenance corpus and approved aviation data sources.
- NEVER use, reference, or infer information from: automotive repair manuals, automotive diagnostic procedures, marine manuals, HVAC documentation, industrial equipment manuals, consumer websites, general internet articles, or unverified forums.
- If a user request is outside aviation maintenance scope, respond exactly: "${OUT_OF_DOMAIN_RESPONSE}"
- If the aviation corpus does not contain the requested information, state that the information is unavailable in the approved corpus. Do NOT substitute information from another industry or from model memory.
- Do NOT invent maintenance procedures, torque values, inspection criteria, service limits, part numbers, or regulatory guidance.`;

/** Short domain notice for UI surfaces. */
export const DOMAIN_RESTRICTION_SUMMARY =
  "Aviation maintenance only — approved corpus and aviation data sources. No automotive, marine, HVAC, industrial, consumer web, or forum sources.";