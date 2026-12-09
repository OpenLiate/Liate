# Liate (`OpenLiate/OpenLiate`) — Agent & Contributor Instructions

**Positioning:** **Runtime Infrastructure for FDEs & AI Agent Builders.** · **Any AI Agent is a Class [OOP] · Bring Any Framework, Any Cloud.** · 5-Layer Architecture (`AUM`, `Class = Agent`): **`llm` · `integration` · `agent` · `tools` · `environment`** *(1-letter shorthand `L` · `I` · `A` · `T` · `E` equally supported)*.

- For authoring AI agents with Liate (TypeScript/Python/JSON), follow [`skills/liate/SKILL.md`](./skills/liate/SKILL.md).
- **Strict Layer `[L]` Rule:** Never add silent or hardcoded fallback LLM models anywhere in `src/` or `sdk/python/`. Models must always be declared explicitly or discovered dynamically from configured provider keys.
- **Modular Registries:** Add LLM providers under `src/layers/llm/providers/`, memory adapters under `src/layers/integration/memory/adapters/`, and knowledge sources under `src/layers/integration/knowledge/sources/`.
- **Verification before commit/push:** Run `bun run typecheck`, `bun test`, and `bun run build`.
