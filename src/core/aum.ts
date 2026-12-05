import type { AgentModule } from "@/core/spec";
import { AUMSchema } from "@/core/aum-schema";
import { assertMinVersion } from "@/core/version";
import { Step } from "@/layers/agent/orchestration/step";
import { Workflow } from "@/layers/agent/orchestration/workflow";
import { DAG, validateDAG } from "@/layers/agent/orchestration/dag";
import { Graph, END } from "@/layers/agent/orchestration/graph";
import { validateMultiAgentSpec } from "@/layers/agent/orchestration/multi-agent";
import { Plan } from "@/layers/agent/orchestration/plan";

function unwrapSerializable(val: any): any {
  if (val && typeof val === "object" && typeof val.toJSON === "function") {
    return val.toJSON();
  }
  return val;
}

function normalizeOrchestrationA(rawA: any): any {
  const baseA = typeof rawA === "string" ? { name: rawA } : (rawA ? { ...rawA } : {});
  if (baseA.workflow !== undefined) {
    const wf = unwrapSerializable(baseA.workflow);
    if (Array.isArray(wf)) {
      baseA.workflow = wf.map((item) => {
        const unwrapped = unwrapSerializable(item);
        return typeof unwrapped === "function"
          ? { type: "fn", fn: unwrapped }
          : typeof unwrapped === "string"
            ? { type: "agent", prompt: unwrapped }
            : unwrapped;
      });
    } else if (wf && typeof wf === "object" && Array.isArray(wf.steps)) {
      baseA.workflow = wf.steps.map(unwrapSerializable);
    } else {
      baseA.workflow = wf;
    }
  }
  if (baseA.dag !== undefined) {
    const d = unwrapSerializable(baseA.dag);
    if (d && typeof d === "object" && d.nodes && typeof d.nodes === "object") {
      const normalizedNodes: Record<string, any> = {};
      for (const [k, v] of Object.entries(d.nodes)) {
        const unwrapped = unwrapSerializable(v);
        normalizedNodes[k] = typeof unwrapped === "function"
          ? { id: k, type: "fn", fn: unwrapped }
          : typeof unwrapped === "string"
            ? { id: k, type: "agent", prompt: unwrapped }
            : { id: k, ...unwrapped };
      }
      d.nodes = normalizedNodes;
    }
    baseA.dag = d;
  }
  if (baseA.graph !== undefined) {
    const g = unwrapSerializable(baseA.graph);
    if (g && typeof g === "object" && g.nodes && typeof g.nodes === "object") {
      const normalizedNodes: Record<string, any> = {};
      for (const [k, v] of Object.entries(g.nodes)) {
        const unwrapped = unwrapSerializable(v);
        normalizedNodes[k] = typeof unwrapped === "function"
          ? { id: k, type: "fn", fn: unwrapped }
          : typeof unwrapped === "string"
            ? { id: k, type: "agent", prompt: unwrapped }
            : { id: k, ...unwrapped };
      }
      g.nodes = normalizedNodes;
    }
    baseA.graph = g;
  }
  if (baseA.plan !== undefined && typeof baseA.plan !== "boolean") {
    baseA.plan = unwrapSerializable(baseA.plan);
  }
  if (baseA.team !== undefined) {
    baseA.team = unwrapSerializable(baseA.team);
  }
  return baseA;
}

export { AUMSchema };

export class AUM {
  /**
   * Normalizes module properties supporting pure LIATE authoring:
   * 1. Canonical Lowercase: llm, integration, agent, tools, environment
   * 2. Shorthand: L, I, A, T, E
   * 3. Full Name: LLM, Integration, Agent, Tools, Environment
   */
  public static normalize(rawObj: any): any {
    if (!rawObj || typeof rawObj !== "object") return rawObj;

    const L = rawObj.L ?? rawObj.LLM ?? rawObj.llm;
    const I = rawObj.I ?? rawObj.Integration ?? rawObj.integration;
    const A = rawObj.A ?? rawObj.Agent ?? rawObj.agent;
    const T = rawObj.T ?? rawObj.Tools ?? rawObj.tools;
    const E = rawObj.E ?? rawObj.Environment ?? rawObj.environment;

    return {
      ...rawObj,
      L,
      I: I ?? {},
      A: normalizeOrchestrationA(A),
      T: T ?? [],
      E: E ?? {}
    };
  }

  public static parse(moduleOrJson: string | object): AgentModule {
    let rawObj: any;

    if (typeof moduleOrJson === "string") {
      const trimmed = moduleOrJson.trim();
      if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
        try {
          rawObj = JSON.parse(moduleOrJson);
        } catch (err: any) {
          throw new Error(`Failed to parse AUM module JSON: ${err.message}`);
        }
      } else if (trimmed.includes("class ") || trimmed.includes("extends liate") || trimmed.includes("export ")) {
        try {
          let code = trimmed
            .replace(/import\s+[\s\S]*?;/g, "")
            .replace(/export\s+default\s+/g, "")
            .replace(/export\s+/g, "")
            .replace(/extends\s+(liate|Liate)/g, "")
            .replace(/if\s*\(import\.meta\.main\)[\s\S]*$/, "");

          const match = code.match(/class\s+([A-Za-z0-9_]+)/);
          const className = match ? match[1] : "Agent";
          const fn = new Function("Step", "Workflow", "DAG", "Graph", "Plan", "END", code + `\n return new ${className}();`);
          const inst = fn(Step, Workflow, DAG, Graph, Plan, END);
          rawObj = {
            L: inst.L ?? inst.LLM ?? inst.llm,
            I: inst.I ?? inst.Integration ?? inst.integration,
            A: inst.A ?? inst.Agent ?? inst.agent,
            T: inst.T ?? inst.Tools ?? inst.tools,
            E: inst.E ?? inst.Environment ?? inst.environment
          };
        } catch (err: any) {
          throw new Error(`Failed to parse agent TypeScript/JavaScript definition: ${err.message}`);
        }
      } else {
        try {
          rawObj = JSON.parse(moduleOrJson);
        } catch (err: any) {
          throw new Error(`Failed to parse AUM module: ${err.message}`);
        }
      }
    } else {
      rawObj = moduleOrJson;
    }

    const normalized = AUM.normalize(rawObj);
    const result = AUMSchema.safeParse(normalized);

    if (!result.success) {
      const issues = result.error.issues.map((i) => `[${i.path.join(".")}] ${i.message}`).join(", ");
      const hint = normalized.L === undefined
        ? " Declare 'llm' (or shorthand 'L') with an explicit '<provider>/<model>'."
        : "";
      throw new Error(`Invalid AUM Module: ${issues}${hint}`);
    }

    const parsedModule = result.data as AgentModule;
    const minVersion = typeof parsedModule.A === "object"
      ? (parsedModule.A.minLiateVersion ?? (parsedModule.A as any).min_liate_version)
      : undefined;
    if (typeof minVersion === "string" && minVersion.trim()) {
      const subjectName = typeof parsedModule.A === "object" ? parsedModule.A.name : "agent";
      assertMinVersion(minVersion, `Agent '${subjectName}'`);
    }

    const rawDagSpec = typeof parsedModule.A === "object" ? parsedModule.A?.dag : undefined;
    const dagSpec = rawDagSpec && typeof rawDagSpec === "object"
      ? (typeof (rawDagSpec as any).toJSON === "function" ? (rawDagSpec as any).toJSON() : rawDagSpec)
      : undefined;
    if (dagSpec && typeof dagSpec === "object") {
      try {
        validateDAG(dagSpec);
      } catch (err: any) {
        throw new Error(`Invalid AUM Module: [A.dag] ${err?.message || err}`);
      }
    }

    const rawGraphSpec = typeof parsedModule.A === "object" ? parsedModule.A?.graph : undefined;
    const graphSpec = rawGraphSpec && typeof rawGraphSpec === "object"
      ? (typeof (rawGraphSpec as any).toJSON === "function" ? (rawGraphSpec as any).toJSON() : rawGraphSpec)
      : undefined;
    if (graphSpec && typeof graphSpec === "object") {
      const nodes = graphSpec.nodes || {};
      if (!graphSpec.entry || !nodes[graphSpec.entry]) {
        throw new Error(
          `Invalid AUM Module: [A.graph.entry] Entry node '${graphSpec.entry || "(none)"}' must exist in A.graph.nodes.`
        );
      }
      for (const edge of graphSpec.edges || []) {
        if (!nodes[edge.from]) {
          throw new Error(`Invalid AUM Module: [A.graph.edges] Source node '${edge.from}' does not exist.`);
        }
        if (edge.to && edge.to !== END && !nodes[edge.to]) {
          throw new Error(`Invalid AUM Module: [A.graph.edges] Target node '${edge.to}' does not exist.`);
        }
        if (edge.defaultTarget && edge.defaultTarget !== END && !nodes[edge.defaultTarget]) {
          throw new Error(`Invalid AUM Module: [A.graph.edges] Default target '${edge.defaultTarget}' does not exist.`);
        }
        if (edge.routes && typeof edge.routes === "object") {
          for (const [k, target] of Object.entries(edge.routes)) {
            if (target !== END && !nodes[String(target)]) {
              throw new Error(
                `Invalid AUM Module: [A.graph.edges] Route '${k}' -> '${String(target)}' does not exist.`
              );
            }
          }
        }
      }
    }

    const rawTeamSpec = typeof parsedModule.A === "object" ? (parsedModule.A as any)?.team : undefined;
    const teamSpec = rawTeamSpec && typeof rawTeamSpec === "object"
      ? (typeof (rawTeamSpec as any).toJSON === "function" ? (rawTeamSpec as any).toJSON() : rawTeamSpec)
      : undefined;
    if (teamSpec && typeof teamSpec === "object") {
      try {
        validateMultiAgentSpec(teamSpec);
      } catch (err: any) {
        throw new Error(`Invalid AUM Module: [A.team] ${err?.message || err}`);
      }
    }

    return parsedModule;
  }

  public static resolveEnvironment(
    module: AgentModule,
    customEnv: Record<string, string | undefined> = process.env
  ): AgentModule {
    const resolvedE: Record<string, string> = {};

    for (const [key, val] of Object.entries(module.E || {})) {
      if (key === "logs" && typeof val !== "string") {
        continue;
      }
      if (typeof val === "string" && val.startsWith("$")) {
        const envVarName = val.slice(1);
        resolvedE[key] = customEnv[envVarName] || "";
      } else {
        resolvedE[key] = String(val);
      }
    }

    return {
      ...module,
      E: resolvedE
    };
  }
}

