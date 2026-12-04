# OpenLiate (`Liate`) — Agent & Contributor Instructions

**Doctrine:** `A Class is an Agent` · 5 canonical layers: **`L` (LLM) · `I` (Integration) · `A` (Agent) · `T` (Tools) · `E` (Environment)**.

- For authoring AI agents with OpenLiate (TypeScript/Python/JSON), follow [`skills/liate/SKILL.md`](./skills/liate/SKILL.md).
- **Strict Layer `[L]` Rule:** Never add silent or hardcoded fallback LLM models anywhere in `src/` or `sdk/python/`. Models must always be declared explicitly or discovered dynamically from configured provider keys.
- **Modular Registries:** Add LLM providers under `src/layers/llm/providers/`, memory adapters under `src/layers/integration/memory/adapters/`, and knowledge sources under `src/layers/integration/knowledge/sources/`.
- **Verification before commit/push:** Run `bun run typecheck`, `bun test`, and `bun run build`.
