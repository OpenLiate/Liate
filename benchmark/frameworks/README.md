# Framework Comparison Benchmark (2026): OpenLiate vs Vercel Eve, Mastra & LangGraph

Side-by-side comparison implementing the exact same **`TimeAgent`** (timezone tool + instructions + execution) across 4 TypeScript AI agent frameworks on Windows (Bun `v1.4.4`, measured November 29–30, 2026).

---

## 1. Install, Footprint & Runtime Comparison

| Framework | Package(s) | `bun install` | `node_modules` Size / Files | Source Files / LOC | Pattern |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **OpenLiate (`liate/`)** | `openliate@0.4.0` | **7.37s** (`21` pkgs) | **61.8 MB** (`2,677` files) | **1 file** (`31` lines) | **True OOP (`class TimeAgent extends liate`)** |
| **Vercel Eve (`vercel-eve/`)** | `eve@1.6.0`, `ai@7.0.184`, `zod@4.6.7` | `27.27s` (`27` pkgs) | `102.43 MB` (`6,863` files) | `3` files (`17` lines) | Factory + file conventions (`defineAgent` + `instructions.md` + `tools/*.ts`) |
| **LangGraph (`langchain/`)** | `@langchain/langgraph@1.7.5`, `@langchain/core@1.5.1`, `@langchain/openai@1.8.5`, `zod@4.6.7` | `29.45s` (`28` pkgs) | `108.15 MB` (`10,989` files) | `1` file (`26` lines) | Functional graph factory (`createReactAgent`) |
| **Mastra (`mastra/`)** | `@mastra/core@1.86.0`, `zod@4.6.7` | `38.39s` (`147` pkgs) | `109.62 MB` (`9,366` files) | `4` files (`34` lines) | Library `new Agent({...})` config bag + `new Mastra({...})` registry |

---

## 2. Live Execution & Typecheck Notes

- **OpenLiate (`liate/src/agent.ts`)**:
  - `bun run src/agent.ts` → `[Liate] Initialized OOP Agent Class: time-agent` + live **Sarvam 105B** tool execution (`The current time in Asia/Kolkata is **12:40:11 AM**.`).
  - `tsc --noEmit` → Passed once `dist/types/liate.d.ts` is emitted via `bun run build:types` (`scripts/build-types.mjs`, `tsconfig.types.json`).
- **Mastra (`mastra/src/index.ts`)**:
  - `tsc --noEmit` → Passed; `bun run src/index.ts` → `[Mastra] Initialized agent: Time Assistant` (warns when persistent storage like `@mastra/libsql` / `@mastra/pg` is not configured).
- **LangGraph (`langchain/src/agent.ts`)**:
  - `tsc --noEmit` → Passed; `bun run src/agent.ts` → `[LangGraph] Initialized ReAct graph agent`.
- **Vercel Eve (`vercel-eve/`)**:
  - `tsc --noEmit` → Passed with `import { defineTool } from "eve/tools"`; `npx eve build` expects a full host app root (`Failed to resolve the authored package root` in a standalone folder).

---

## 3. Live npm Registry Ranking (`"oop framework for ai agents"`, Nov 30, 2026)

| Rank | Package | Version | npm Search Score |
| :---: | :--- | :---: | :---: |
| **#1** | **`openliate`** | `0.4.0` | **402.84** |
| **#2** | **`@openliate/liate`** | `0.4.0` | **402.31** |
| **#3** | `@langchain/langgraph` | `1.7.5` | `138.90` |
| **#4** | `@vercel/detect-agent` | `1.2.7` | `126.36` |
| **#5** | `ai` | `7.0.185` | `123.86` |
| **#8** | `@mastra/core` | `1.86.0` | `117.66` |
