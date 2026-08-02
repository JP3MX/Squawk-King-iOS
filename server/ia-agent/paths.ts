import path from "path";

const IA_AGENT_ROOT = path.join(process.cwd(), "server", "ia-agent");

export const TRAINING_DIR = path.join(IA_AGENT_ROOT, "training");
export const MANUALS_DIR = path.join(IA_AGENT_ROOT, "manuals");
export const REGULATORY_DIR = path.join(IA_AGENT_ROOT, "regulatory");