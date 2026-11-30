import { Mastra } from "@mastra/core/mastra";
import { timeAgent } from "./agents/time-agent";

export const mastra = new Mastra({
  agents: { timeAgent },
});
