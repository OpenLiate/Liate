import { createTool } from "@mastra/core/tools";
import { z } from "zod";

export const timeTool = createTool({
  id: "get-current-time",
  description: "Returns the current time for a given IANA timezone.",
  inputSchema: z.object({
    timezone: z.string().describe("IANA timezone, e.g. Asia/Kolkata"),
  }),
  outputSchema: z.object({
    timezone: z.string(),
    time: z.string(),
  }),
  execute: async (input) => ({
    timezone: input.timezone,
    time: new Date().toLocaleTimeString("en-US", { timeZone: input.timezone }),
  }),
});
