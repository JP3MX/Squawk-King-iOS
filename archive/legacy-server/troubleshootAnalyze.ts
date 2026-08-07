import {
  assessDomainScope,
  buildIASystemPrompt,
  buildOutOfDomainResponse,
  searchApprovedSources,
  buildCorpusStopResponse,
  detectSessionMode,
} from "./ia-agent/agent";
import {
  formatSupportingSource,
  sourcesToReferences,
} from "./ia-agent/corpusAuthority";
import {
  formatAnalyzePrompt,
  isBase44Enabled,
  normalizeSeverity,
  parseAgentJson,
  sendAgentMessage,
} from "./ia-agent/base44";
import { analyzeLocally, isLocalBrainEnabled } from "./ia-agent/localBrain";
import { MAINTENANCE_DISCLAIMER } from "@shared/constants";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? "";

export type TroubleshootTurn = { role: "ai" | "mechanic"; content: string };

export type TroubleshootAnalyzeInput = {
  symptom: string;
  tailNumber?: string;
  aircraftType?: string;
  history?: TroubleshootTurn[];
};

function withIaDisclaimer<T extends object>(payload: T) {
  return { ...payload, disclaimer: MAINTENANCE_DISCLAIMER };
}

export async function runTroubleshootAnalyze(input: TroubleshootAnalyzeInput) {
  const { symptom, tailNumber, aircraftType, history } = input;

  if (!symptom || symptom.trim().length < 3) {
    return { status: 400 as const, body: { error: "Please describe the discrepancy in more detail" } };
  }

  const sessionMode = detectSessionMode(symptom.trim());
  const historyText = (history ?? []).filter(t => t.role === "mechanic").map(t => t.content).join(" ");
  const corpusQuery = `${symptom.trim()} ${historyText}`.trim();

  const scope = assessDomainScope(corpusQuery);
  if (!scope.inScope) {
    return {
      status: 200 as const,
      body: withIaDisclaimer({
        ...buildOutOfDomainResponse(sessionMode),
        aiEnabled: true,
        aiProvider: "domain",
        outOfDomainCategory: scope.category,
      }),
    };
  }

  const corpus = searchApprovedSources(corpusQuery, aircraftType, sessionMode);

  if (isLocalBrainEnabled()) {
    const local = analyzeLocally({
      symptom: symptom.trim(),
      tailNumber,
      aircraftType,
      history,
      mode: sessionMode,
    });
    return {
      status: 200 as const,
      body: withIaDisclaimer({ ...local, aiEnabled: true, aiProvider: "local" }),
    };
  }

  if (!corpus.hasApprovedCoverage) {
    return {
      status: 200 as const,
      body: withIaDisclaimer({ ...buildCorpusStopResponse(sessionMode), aiEnabled: true, aiProvider: "corpus" }),
    };
  }

  const fallback = (msg: string) => ({
    likelyCause: msg,
    nextStep: "Add BASE44_API_KEY (Agent JP) to the server environment to enable guided AI diagnosis.",
    whyThisStep: "AI analysis is unavailable without an API key.",
    system: "airframe",
    severity: "info" as const,
    sessionComplete: false,
  });

  if (!isBase44Enabled() && !OPENAI_API_KEY) {
    return {
      status: 200 as const,
      body: withIaDisclaimer({ ...fallback("AI diagnostics require BASE44_API_KEY (Agent JP)."), aiEnabled: false }),
    };
  }

  const systemPrompt = buildIASystemPrompt(symptom.trim(), aircraftType, sessionMode, corpus);

  try {
    const useBase44 = isBase44Enabled();
    let ai: any;
    if (useBase44) {
      const prompt = formatAnalyzePrompt({
        systemPrompt,
        symptom: symptom.trim(),
        tailNumber,
        aircraftType,
        history,
      });
      const raw = await sendAgentMessage(prompt);
      ai = parseAgentJson(raw);
      if (ai.severity) ai.severity = normalizeSeverity(ai.severity);
    } else {
      const messages: { role: string; content: string }[] = [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Aircraft: ${aircraftType ?? "Unknown"} (${tailNumber ?? "Unknown"}).\nDiscrepancy: ${symptom.trim()}` },
      ];
      for (const turn of history ?? []) {
        messages.push({ role: turn.role === "ai" ? "assistant" : "user", content: turn.content });
      }
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages,
          temperature: 0.1,
          max_tokens: 450,
          response_format: { type: "json_object" },
        }),
      });
      if (!response.ok) {
        const errText = await response.text();
        return { status: 502 as const, body: { error: `OpenAI error: ${errText}` } };
      }
      const data: any = await response.json();
      ai = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
    }

    if (ai.stopped) {
      return {
        status: 200 as const,
        body: withIaDisclaimer({
          ...buildCorpusStopResponse(sessionMode),
          aiEnabled: true,
          aiProvider: useBase44 ? "base44" : "openai",
        }),
      };
    }

    return {
      status: 200 as const,
      body: withIaDisclaimer({
        ...ai,
        corpusAuthority: true,
        sources: corpus.sources,
        supportingSource: ai.supportingSource ?? formatSupportingSource(corpus.sources),
        references: ai.references ?? sourcesToReferences(corpus.sources),
        aiEnabled: true,
        aiProvider: useBase44 ? "base44" : "openai",
      }),
    };
  } catch (err: any) {
    console.error("AI analyze error:", err.message);
    return { status: 500 as const, body: { error: "Diagnostic failed — " + err.message } };
  }
}