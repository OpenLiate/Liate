import { liate } from "openliate";

export class TimeAgent extends liate {
  L = "sarvam/sarvam-105b";
  I = { memory: "time-session" };
  A = {
    name: "time-agent",
    intent: "You are a concise Time Assistant. Use getTime to answer timezone questions accurately.",
  };
  T = [
    {
      name: "getTime",
      description: "Returns the current time for a given IANA timezone.",
      parameters: {
        type: "object",
        properties: { timezone: { type: "string" } },
        required: ["timezone"],
      },
      execute: async ({ timezone }: { timezone: string }) => ({
        timezone,
        time: new Date().toLocaleTimeString("en-US", { timeZone: timezone }),
      }),
    },
  ];
  E = { SARVAM_API_KEY: "${SARVAM_API_KEY}" };
}

const agent = new TimeAgent();
console.log("[Liate] Initialized OOP Agent Class:", agent.A.name);
if (process.env.SARVAM_API_KEY) {
  const res = await agent.run("What time is it right now in Asia/Kolkata?");
  console.log("[Liate Live Sarvam 105B Response]:", res.text);
}
