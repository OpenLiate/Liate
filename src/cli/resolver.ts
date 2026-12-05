// src/cli/resolver.ts
// Liate CLI Dynamic Agent Resolver & Local Hub

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve, isAbsolute, extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { ensureLiatePackageResolution, instantiateImportedLiate, liate } from "@/core/om";

export interface ResolvedAgentTarget {
  agent: liate;
  sourcePath?: string;
  sourceType: "typescript" | "javascript" | "json" | "hub" | "ephemeral";
}

export interface HubAgentSummary {
  id: string;
  name: string;
  model: string;
  intent: string;
  path: string;
}

/**
 * Lists all local agent templates available in hub/agents
 */
export function listLocalHubAgents(): HubAgentSummary[] {
  const cwd = process.cwd();
  const hubDir = resolve(cwd, "hub", "agents");

  if (!existsSync(hubDir)) {
    return [];
  }

  const list: HubAgentSummary[] = [];
  const entries = readdirSync(hubDir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const agentJsonPath = join(hubDir, entry.name, "agent.json");
      if (existsSync(agentJsonPath)) {
        try {
          const raw = JSON.parse(readFileSync(agentJsonPath, "utf-8"));
          const rawL = raw.L ?? raw.LLM ?? raw.llm;
          const rawA = raw.A ?? raw.Agent ?? raw.agent;
          const agentName = typeof rawA === "string" ? rawA : rawA?.name;
          const agentIntent = typeof rawA === "object" ? rawA?.intent : undefined;
          list.push({
            id: entry.name,
            name: agentName || entry.name,
            model: (() => {
              if (!rawL) return "(unspecified)";
              if (typeof rawL === "string") return rawL;
              // MultiModelMap: show all tags
              if (typeof rawL === "object" && !("model" in rawL)) {
                return Object.entries(rawL)
                  .map(([tag, m]) => `${tag}:${typeof m === "string" ? m : (m as any).model}`)
                  .join(" | ");
              }
              return rawL?.model || "(unspecified)";
            })(),
            intent: agentIntent || "Autonomous AI Agent",
            path: agentJsonPath
          });
        } catch (err: any) {
          console.warn(`[Liate Hub Warning]: Skipping invalid hub agent '${entry.name}': ${err?.message || err}`);
        }
      }
    }
  }

  return list;
}

/**
 * Discovers and loads an agent from an explicit file path, local hub, or current directory
 */
export async function resolveAgent(customTarget?: string): Promise<ResolvedAgentTarget> {
  const cwd = process.cwd();

  // 1. Explicit path or hub agent name passed by user
  if (customTarget && customTarget.trim().length > 0) {
    let candidatePath = isAbsolute(customTarget) ? customTarget : resolve(cwd, customTarget);

    // Check if target is a hub agent directory name (e.g. "sarvam-agent" or "prism-agent")
    const hubCandidate = resolve(cwd, "hub", "agents", customTarget, "agent.json");
    if (existsSync(hubCandidate)) {
      const agent = await liate.load(hubCandidate);
      return { agent, sourcePath: hubCandidate, sourceType: "hub" };
    }

    // Check if candidatePath is a directory containing agent.ts, agent.json, or agent.js
    if (existsSync(candidatePath) && statSync(candidatePath).isDirectory()) {
      for (const fname of ["agent.ts", "agent.json", "agent.js"]) {
        const dirEntry = join(candidatePath, fname);
        if (existsSync(dirEntry)) {
          const agent = await liate.load(dirEntry);
          const sourceType = fname.endsWith(".ts") ? "typescript" : fname.endsWith(".js") ? "javascript" : "json";
          return { agent, sourcePath: dirEntry, sourceType };
        }
      }
    }

    if (existsSync(candidatePath)) {
      const ext = extname(candidatePath).toLowerCase();

      if (ext === ".json") {
        const agent = await liate.load(candidatePath);
        return { agent, sourcePath: candidatePath, sourceType: "json" };
      }

      if (ext === ".ts" || ext === ".js" || ext === ".mjs") {
        await ensureLiatePackageResolution();
        const imported = await import(pathToFileURL(candidatePath).href);
        const agent = instantiateImportedLiate(imported, candidatePath);
        return { agent, sourcePath: candidatePath, sourceType: ext === ".ts" ? "typescript" : "javascript" };
      }
    }
  }

  // 2. Automatic discovery in current directory: agent.ts -> agent.json -> agent.js
  const tsCandidate = resolve(cwd, "agent.ts");
  if (existsSync(tsCandidate)) {
    await ensureLiatePackageResolution();
    const imported = await import(pathToFileURL(tsCandidate).href);
    return { agent: instantiateImportedLiate(imported, tsCandidate), sourcePath: tsCandidate, sourceType: "typescript" };
  }

  const jsonCandidate = resolve(cwd, "agent.json");
  if (existsSync(jsonCandidate)) {
    const agent = await liate.load(jsonCandidate);
    return { agent, sourcePath: jsonCandidate, sourceType: "json" };
  }

  const jsCandidate = resolve(cwd, "agent.js");
  if (existsSync(jsCandidate)) {
    await ensureLiatePackageResolution();
    const imported = await import(pathToFileURL(jsCandidate).href);
    return { agent: instantiateImportedLiate(imported, jsCandidate), sourcePath: jsCandidate, sourceType: "javascript" };
  }

  // 3. Ephemeral agent using explicit LIATE_MODEL env var (never hardcoded)
  const envModel = process.env.LIATE_MODEL?.trim();
  if (!envModel) {
    throw new Error(
      "[Liate Error]: No agent.ts / agent.json found and LIATE_MODEL is not set. Pass an agent file, a hub agent name (e.g. 'ollama-agent', 'openrouter-agent', 'sarvam-agent'), or set LIATE_MODEL."
    );
  }

  const ephemeralAgent = liate.from({
    llm: envModel,
    agent: { name: "liate-agent", intent: "Autonomous AI Agent" },
    environment: {}
  });

  return { agent: ephemeralAgent, sourceType: "ephemeral" };
}
