import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";

const summarizeMastraPRs = createStep({
  id: "summarizeMastraPRs",
  description: "Summarizes the last 10 PRs from the @mastra-ai/mastra repo",
  inputSchema: z.object({}),
  outputSchema: z.object({
    message: z.string(),
  }),
  execute: async ({ mastra }) => {
    const agent = mastra.getAgent("github-agent");
    const githubPrompt = `
      Fetch the last 10 PRs from the @ai-ashish17/agent-call-aws repo sorting by date descending.
      After retreiving the PRs, provide a few paragraph summary of what changes are being made.
    `;
    const response = await agent.generate(
      [{ role: "user", content: githubPrompt }],
      { maxSteps: 5 }
    );
    console.log("result prs", response);
    return {
      message: response.text,
    };
  },
});

const combineMessages = createStep({
  id: "combineMessages",
  description: "Combines the messages from the hacker news and mastra PRs",
  inputSchema: z.object({ message: z.string() }),
  outputSchema: z.object({
    message: z.string(),
  }),
  execute: async ({ getStepResult }) => {
    const mastraPRs = getStepResult(summarizeMastraPRs);
    console.log("mastraPRs", mastraPRs);
    //console.log("result combine", { hackerNews?.message, mastraPRs?.message });
    return {
      message: `${mastraPRs.message}`,
    };
  },
});

// Create the workflow
export const dailyWorkflow = createWorkflow({
  id: "daily-workflow",
  description: "Daily workflow",
  inputSchema: z.object({}),
  outputSchema: z.object({ message: z.string() }),
});

// Add steps to the workflow
dailyWorkflow
  .then(summarizeMastraPRs)
  .then(combineMessages)
  .commit();
