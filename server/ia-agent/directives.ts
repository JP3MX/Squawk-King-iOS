import fs from "fs";
import path from "path";
import { TRAINING_DIR } from "./paths";

const DIRECTIVES_FILE = "ia-directives.json";

export type DirectivePriority = "critical" | "high" | "normal";

export interface DirectiveSection {
  id: string;
  title: string;
  priority: DirectivePriority;
  rules: string[];
}

export interface IADirectives {
  version: string;
  description?: string;
  sections: DirectiveSection[];
}

let directivesCache: IADirectives | null = null;

function directivesPath(): string {
  return path.join(TRAINING_DIR, DIRECTIVES_FILE);
}

/** Load ia-directives.json — cached per server session. Throws if missing or unreadable. */
export function loadDirectives(): IADirectives {
  if (directivesCache) return directivesCache;

  const filePath = directivesPath();
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `Squawk King IA refuses to operate: ${DIRECTIVES_FILE} is missing at ${filePath}. ` +
        "Restore the directives file before enabling diagnostics.",
    );
  }

  try {
    const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw) as IADirectives;
    if (!parsed.sections?.length) {
      throw new Error(`${DIRECTIVES_FILE} contains no directive sections.`);
    }
    directivesCache = parsed;
    return parsed;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Squawk King IA refuses to operate: ${DIRECTIVES_FILE} is unreadable or invalid. ${msg}`,
    );
  }
}

/** Format critical and high-priority sections for injection into IA system prompts. */
export function buildDirectivesBlock(): string {
  const directives = loadDirectives();
  const included = directives.sections.filter(
    s => s.priority === "critical" || s.priority === "high",
  );

  const blocks = included.map(section => {
    const rules = section.rules.map(r => `  - ${r}`).join("\n");
    return `${section.title} (${section.priority}):\n${rules}`;
  });

  return `\n\nIA DIRECTIVES (from ${DIRECTIVES_FILE} v${directives.version} — NON-NEGOTIABLE):\n${blocks.join("\n\n")}`;
}

export function getDirectivesStatus(): {
  loaded: boolean;
  version: string | null;
  sectionCount: number;
  path: string;
} {
  try {
    const d = loadDirectives();
    return {
      loaded: true,
      version: d.version,
      sectionCount: d.sections.length,
      path: directivesPath(),
    };
  } catch {
    return {
      loaded: false,
      version: null,
      sectionCount: 0,
      path: directivesPath(),
    };
  }
}

/** Clear cache — for tests or hot-reload in dev */
export function clearDirectivesCache(): void {
  directivesCache = null;
}