import { ChatOpenAI } from "@langchain/openai";
import { tool } from "@langchain/core/tools";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { z } from "zod";

const getTimeTool = tool(
  async ({ timezone }) => {
    return JSON.stringify({
      timezone,
      time: new Date().toLocaleTimeString("en-US", { timeZone: timezone }),
    });
  },
  {
    name: "get_current_time",
    description: "Returns the current time for a given IANA timezone.",
    schema: z.object({
      timezone: z.string().describe("IANA timezone, e.g. Asia/Kolkata"),
    }),
  }
);

const model = new ChatOpenAI({ model: "gpt-4o", apiKey: process.env.OPENAI_API_KEY || "dummy" });

export const agent = createReactAgent({
  llm: model,
  tools: [getTimeTool],
  prompt: "You are a concise Time Assistant. Use get_current_time to answer timezone questions accurately.",
});

console.log("[LangGraph] Initialized ReAct graph agent");
