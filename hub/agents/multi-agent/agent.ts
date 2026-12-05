import { existsSync, readFileSync } from "node:fs";
import {
  AUM,
  EnvironmentResolver,
  MultiAgent,
  Team,
  VERSION,
  liate,
  resolveSafePath,
  type ToolDefinition
} from "@openliate/liate";

/**
 * Specialist 1: Real Workspace & Architecture Inspector backed by Layer [T] builtin `fs` tool.
 */
export class CodebaseInspectorAgent extends liate {
  public llm = "sarvam/sarvam-105b";

  public integration = {
    memory: "ephemeral"
  };

  public agent = {
    name: "codebase-inspector",
    intent:
      "Inspect real workspace files, package.json metadata, and source directories using the built-in `fs` tool (actions: list, read, stat, search). Report exact verified file names, scripts, dependencies, and framework version.",
    maxSteps: 6
  };

  public tools = ["builtin:fs"];

  public environment = {
    SARVAM_API_KEY: "$SARVAM_API_KEY"
  };
}

/**
 * Specialist 2: Real AUM & Runtime Specification Auditor using Liate's Zod/SemVer engine.
 */
export class SpecValidatorAgent extends liate {
  public llm = "sarvam/sarvam-105b";

  public integration = {
    memory: "ephemeral"
  };

  public agent = {
    name: "spec-validator",
    intent:
      "Validate real AUM JSON/file specs (e.g. agent.json or hub agent configs) using Liate's AUM parser and check schema/version compliance.",
    maxSteps: 6
  };

  public tools: Record<string, ToolDefinition> = {
    validate_aum_file: {
      description: "Parse and validate an agent.json file in the workspace using AUM.parse().",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative path to an agent.json file (default: 'agent.json')." }
        }
      },
      execute: async ({ path }: any) => {
        const targetRel = typeof path === "string" && path.trim() ? path.trim() : "agent.json";
        const abs = resolveSafePath(targetRel);
        if (!existsSync(abs)) {
          return JSON.stringify({ valid: false, error: `File not found: ${targetRel}` });
        }
        try {
          const parsed = AUM.parse(readFileSync(abs, "utf-8"));
          const layerA = parsed.A as Record<string, any>;
          return JSON.stringify({
            valid: true,
            path: targetRel,
            name: layerA?.name,
            version: layerA?.version,
            model: parsed.L,
            hasTeam: Boolean(layerA?.team),
            hasDag: Boolean(layerA?.dag),
            hasGraph: Boolean(layerA?.graph),
            hasWorkflow: Boolean(layerA?.workflow)
          });
        } catch (err: any) {
          return JSON.stringify({ valid: false, path: targetRel, error: err?.message || String(err) });
        }
      }
    }
  };

  public environment = {
    SARVAM_API_KEY: "$SARVAM_API_KEY"
  };
}

/**
 * Specialist 3: Concise Engineering & Bilingual (English/Hindi) Brief Writer powered by Sarvam 105B.
 */
export class TechnicalBriefWriterAgent extends liate {
  public llm = "sarvam/sarvam-105b";

  public integration = {
    memory: "ephemeral"
  };

  public agent = {
    name: "brief-writer",
    intent:
      "Turn verified inspection and validation findings from the shared blackboard into an accurate, concise engineering report (never invent unverified details; add brief Hindi summary only when asked).",
    maxSteps: 4
  };

  public environment = {
    SARVAM_API_KEY: "$SARVAM_API_KEY"
  };
}

/**
 * Builds the default Supervisor Multi-Agent team over live Sarvam 105B specialists.
 */
export function buildReleaseOpsTeam(): MultiAgent {
  return MultiAgent.supervisor({
    name: "liate-sarvam-release-team",
    agents: {
      inspector: new CodebaseInspectorAgent(),
      validator: new SpecValidatorAgent(),
      writer: new TechnicalBriefWriterAgent()
    },
    roles: {
      inspector: {
        role: "inspector",
        intent: "Inspect workspace package.json scripts, dependencies, and directory layout using real tools"
      },
      validator: {
        role: "validator",
        intent: "Validate agent.json / hub AUM specifications with AUM.parse()"
      },
      writer: {
        role: "writer",
        intent: "Compose final verified engineering brief from shared blackboard facts"
      }
    },
    maxTurns: 8,
    blackboard: {
      framework: "OpenLiate",
      frameworkVersion: VERSION
    }
  });
}

/**
 * Also supports deterministic sequential handoff & concurrent broadcast via Team helper constructors.
 */
export function buildMultiAgentPipeline(): MultiAgent {
  return Team.pipeline(["inspector", "validator", "writer"], {
    inspector: CodebaseInspectorAgent,
    validator: SpecValidatorAgent,
    writer: TechnicalBriefWriterAgent
  }, {
    name: "liate-sarvam-pipeline"
  });
}

/**
 * Primary Entrypoint Class for `liate run` (`hub/agents/multi-agent/agent.ts`).
 */
export class SarvamMultiAgentTeam extends liate {
  public llm = "sarvam/sarvam-105b";

  public integration = {
    memory: "ephemeral"
  };

  public agent = {
    name: "multi-agent",
    version: "1.0.0",
    intent:
      "Supervisor coordinator for a live Sarvam AI 105B multi-agent team. Always delegate specialist inspection and validation via delegate_to_inspector and delegate_to_validator, record key facts via update_blackboard, then delegate summary to delegate_to_writer before giving a crisp final answer.",
    maxSteps: 8,
    team: buildReleaseOpsTeam()
  };

  public environment = {
    SARVAM_API_KEY: "$SARVAM_API_KEY"
  };
}

export default SarvamMultiAgentTeam;

async function main() {
  EnvironmentResolver.loadEnv();
  const teamAgent = new SarvamMultiAgentTeam();
  const cliPrompt = process.argv.slice(2).join(" ").trim();
  const prompt =
    cliPrompt ||
    "Inspect package.json and validate agent.json in this OpenLiate repo, store the verified version and agent name in the shared blackboard, and write a concise 4-line engineering status summary.";

  console.log("=== [hub/agents/multi-agent/agent.ts] AUM Team Definition ===");
  console.log(JSON.stringify(teamAgent.toModule(), null, 2));

  console.log("\n=== Running Live Multi-Agent Team via Sarvam AI (sarvam/sarvam-105b) ===");
  const result: any = await teamAgent.run(prompt);
  console.log("\nFinal Synthesized Output:\n" + result.text);
  console.log(
    `\nMode: ${result.mode} | Handoff Chain: ${(result.handoffChain || []).join(" -> ")} | Steps: ${result.totalSteps} | Latency: ${result.durationMs}ms | Model: ${result.model}`
  );
  console.log("Shared Blackboard State:", JSON.stringify(result.blackboard?.state || {}, null, 2));
}

if (import.meta.main) {
  main().catch((err) => {
    console.error("[MultiAgent Run Error]:", err);
    process.exit(1);
  });
}
