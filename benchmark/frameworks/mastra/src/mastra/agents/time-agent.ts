import { Agent } from "@mastra/core/agent";
import { timeTool } from "../tools/time-tool";

export const timeAgent = new Agent({
  id: "time-agent",
  name: "Time Assistant",
  instructions: "You are a concise Time Assistant. Use timeTool to answer timezone questions accurately.",
  model: "openai/gpt-4o",
  tools: { timeTool },
});
