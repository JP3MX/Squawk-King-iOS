function getBase44Config() {
  const apiKey =
    process.env.BASE44_API_KEY ??
    process.env.Base44_agent_key ??
    "";
  const agentId = process.env.BASE44_AGENT_ID ?? "";
  const apiUrl =
    process.env.BASE44_API_URL?.trim() ??
    (agentId ? `https://app.base44.com/api/agents/${agentId}` : "");
  return { apiKey: apiKey.trim(), apiUrl: apiUrl.replace(/\/$/, "") };
}

let cachedConversationId: string | null = null;

export function isBase44Enabled(): boolean {
  const { apiKey, apiUrl } = getBase44Config();
  return Boolean(apiKey && apiUrl);
}

export function getBase44Status() {
  const { apiKey, apiUrl } = getBase44Config();
  return {
    enabled: Boolean(apiKey && apiUrl),
    hasKey: Boolean(apiKey),
    hasUrl: Boolean(apiUrl),
    agentId: process.env.BASE44_AGENT_ID ?? null,
  };
}

async function base44Fetch(path: string, init: RequestInit = {}): Promise<Response> {
  const { apiKey, apiUrl } = getBase44Config();
  const headers = new Headers(init.headers);
  headers.set("api_key", apiKey);
  if (!headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  return fetch(`${apiUrl}${path}`, { ...init, headers });
}

async function getConversationId(): Promise<string> {
  if (cachedConversationId) return cachedConversationId;
  const res = await base44Fetch("/conversations", { method: "POST", body: "{}" });
  if (!res.ok) throw new Error(`Base44 conversations error: ${await res.text()}`);
  const data: any = await res.json();
  const conversationId = typeof data?.id === "string" && data.id.trim() ? data.id : null;
  if (!conversationId) throw new Error("Base44 did not return a conversation id");
  cachedConversationId = conversationId;
  return conversationId;
}

export function parseAgentJson<T = Record<string, unknown>>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] ?? trimmed).trim();
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(candidate.slice(start, end + 1)) as T;
    throw new Error("Agent JP response was not valid JSON");
  }
}

export function normalizeSeverity(value: unknown): "info" | "warning" | "critical" {
  const s = String(value ?? "").toLowerCase();
  if (s.includes("critical") || s.includes("high") || s.includes("emergency")) return "critical";
  if (s.includes("warning") || s.includes("medium") || s.includes("moderate")) return "warning";
  return "info";
}

export async function sendAgentMessage(content: string): Promise<string> {
  const conversationId = await getConversationId();
  const res = await base44Fetch(`/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ role: "user", content }),
  });
  if (!res.ok) throw new Error(`Base44 message error: ${await res.text()}`);
  const data: any = await res.json();
  const reply = data?.content;
  if (typeof reply === "string") return reply;
  if (reply && typeof reply === "object") return JSON.stringify(reply);
  return String(reply ?? "");
}

export function formatAnalyzePrompt(opts: {
  systemPrompt: string;
  symptom: string;
  tailNumber?: string;
  aircraftType?: string;
  history?: { role: "ai" | "mechanic"; content: string }[];
}): string {
  const lines = [
    opts.systemPrompt,
    "",
    `Aircraft: ${opts.aircraftType ?? "Unknown"} (${opts.tailNumber ?? "Unknown"})`,
    `Discrepancy: ${opts.symptom.trim()}`,
  ];
  if (opts.history?.length) {
    lines.push("", "Conversation so far:");
    for (const turn of opts.history) {
      const who = turn.role === "ai" ? "IA" : "Mechanic";
      lines.push(`${who}: ${turn.content}`);
    }
    lines.push("", "Incorporate the mechanic's latest finding and give the next diagnostic step.");
  }
  return lines.join("\n");
}