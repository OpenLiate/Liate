import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description: "Returns the current time for a given IANA timezone.",
  inputSchema: z.object({
    timezone: z.string().describe("IANA timezone, e.g. Asia/Kolkata"),
  }),
  execute: async ({ timezone }) => ({
    timezone,
    time: new Date().toLocaleTimeString("en-US", { timeZone: timezone }),
  }),
});
