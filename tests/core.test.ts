import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AUM, liate, Agent, LiateLlmClient, scaffoldProject } from "@/liate";

describe("Core: AUM & OM (class extends liate)", () => {
  test("AUM.parse normalizes shorthand L·I·A·T·E", () => {
    const mod = AUM.parse({
      L: "sarvam/sarvam-105b-conversations",
      I: { memory: "ephemeral" },
      A: { name: "SovereignAgent", intent: "Help builders" },
      T: ["time"],
      E: { API_KEY: "$SARVAM_API_KEY" }
    });

    expect(mod.L).toBe("sarvam/sarvam-105b-conversations");
    expect((mod.A as any).name).toBe("SovereignAgent");
    expect((mod.A as any).maxSteps).toBe(10);
    expect(mod.I?.memory).toBe("ephemeral");
  });

  test("AUM.parse normalizes Full Name and lowercase styles", () => {
    const full = AUM.parse({
      LLM: "neon/gpt-4o",
      Integration: { memory: "mem" },
      Agent: "FullNameAgent",
      Tools: [],
      Environment: {}
    });
    expect((full.A as any).name).toBe("FullNameAgent");
    expect(full.L).toBe("neon/gpt-4o");

    const lower = AUM.parse({
      llm: "sarvam/sarvam-m",
      integration: { state: { tier: "pro" } },
      agent: { name: "LowerAgent", maxSteps: 5 },
      tools: [],
      environment: {}
    });
    expect((lower.A as any).name).toBe("LowerAgent");
    expect((lower.A as any).maxSteps).toBe(5);
    expect(lower.I?.state?.tier).toBe("pro");
  });

  test("AUM.parse parses TypeScript OOP class string", () => {
    const source = `
      import { liate } from "@openliate/liate";
      export class DemoAgent extends liate {
        L = "sarvam/sarvam-105b-conversations";
        A = { name: "DemoClassAgent", intent: "OOP test" };
      }
    `;
    const mod = AUM.parse(source);
    expect(mod.L).toBe("sarvam/sarvam-105b-conversations");
    expect((mod.A as any).name).toBe("DemoClassAgent");
  });

  test("AUM.resolveEnvironment expands $VAR references", () => {
    const mod = AUM.parse({
      L: "sarvam/sarvam-105b-conversations",
      A: { name: "EnvAgent" },
      E: { SARVAM_API_KEY: "$TEST_KEY", STATIC: "ok" }
    });
    const resolved = AUM.resolveEnvironment(mod, { TEST_KEY: "sk_test_12345" });
    expect(resolved.E?.SARVAM_API_KEY).toBe("sk_test_12345");
    expect(resolved.E?.STATIC).toBe("ok");
  });

  test("OOP subclassing (class extends liate) exports valid AUM module", () => {
    class CustomAgent extends liate {
      L = "sarvam/sarvam-105b-conversations";
      I = { memory: "ephemeral" };
      A = { name: "CustomOOP", intent: "Verify OOP inheritance" };
    }
    const inst = new CustomAgent();
    const mod = inst.toModule();
    expect((mod.A as any).name).toBe("CustomOOP");
    expect(mod.L).toBe("sarvam/sarvam-105b-conversations");
  });

  test("Layer [I] accepts optional agentId and email identity metadata", () => {
    const mod = AUM.parse({
      L: "sarvam/sarvam-105b-conversations",
      I: {
        memory: ":memory:",
        agentId: "agent_01abc",
        email: "research@openliate.tech"
      },
      A: { name: "IdentityAgent" }
    });
    expect(mod.I?.agentId).toBe("agent_01abc");
    expect(mod.I?.email).toBe("research@openliate.tech");
  });

  test("Strict Layer [L]: never hardcodes silent model defaults", async () => {
    expect(() => new Agent({ name: "NoModelAgent" })).toThrow("never hardcodes silent model defaults");

    const client = new LiateLlmClient();
    await expect(client.chat([{ role: "user", content: "hi" }])).rejects.toThrow(
      "Missing required Layer [L] model definition"
    );
    await expect(client.tts({ text: "hi" })).rejects.toThrow(
      "Missing required Layer [L] model definition"
    );
    await expect(client.stt({ url: "https://example.com/a.wav" })).rejects.toThrow(
      "Missing required Layer [L] model definition"
    );
    await expect(client.decide({ x: 1 }, { q: {} })).rejects.toThrow(
      "Missing required Layer [L] model definition"
    );
    await expect(client.voiceAgent({ apiKey: "k" })).rejects.toThrow(
      "Missing required Voice Agent think configuration"
    );
    expect(() => scaffoldProject({ name: "no-model-agent" })).toThrow(
      "Missing required Layer [L] model for scaffoldProject"
    );

    class MissingL extends liate {
      A = { name: "MissingL" };
    }
    const inst = new MissingL();
    expect(() => inst.toModule()).toThrow("Invalid AUM Module");
  });

  test("scaffoldProject resolves provider env keys dynamically with zero hardcoded model", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "liate-scaffold-"));
    try {
      const tsRes = scaffoldProject({
        name: "dg-voice",
        model: "deepgram-in/aura-2-thalia-en",
        availableModels: ["deepgram-in/aura-2-thalia-en", "deepgram-in/nova-3"],
        targetDir: path.join(tmpRoot, "dg-ts"),
        lang: "ts"
      });
      expect(tsRes.provider).toBe("deepgram-in");
      expect(tsRes.model).toBe("deepgram-in/aura-2-thalia-en");
      const agentTs = fs.readFileSync(path.join(tsRes.projectDir, "agent.ts"), "utf-8");
      expect(agentTs).toContain("// Registered providers:");
      expect(agentTs).toContain("Live models discovered from deepgram-in: deepgram-in/aura-2-thalia-en, deepgram-in/nova-3");
      const agentJson = JSON.parse(fs.readFileSync(path.join(tsRes.projectDir, "agent.json"), "utf-8"));
      expect(agentJson.L).toBe("deepgram-in/aura-2-thalia-en");
      expect(agentJson.E).toEqual({
        DEEPGRAM_API_KEY: "$DEEPGRAM_API_KEY",
        DEEPGRAM_REGION: "$DEEPGRAM_REGION"
      });
      const envExample = fs.readFileSync(path.join(tsRes.projectDir, ".env.example"), "utf-8");
      expect(envExample).toContain("DEEPGRAM_API_KEY=");
      expect(envExample).toContain("DEEPGRAM_REGION=in");

      const pyRes = scaffoldProject({
        name: "groq-py",
        model: "groq/llama-3.3-70b-versatile",
        targetDir: path.join(tmpRoot, "groq-py"),
        lang: "py"
      });
      const agentPy = fs.readFileSync(path.join(pyRes.projectDir, "agent.py"), "utf-8");
      expect(agentPy).toContain('L = "groq/llama-3.3-70b-versatile"');
      expect(agentPy).toContain('"GROQ_API_KEY"');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
