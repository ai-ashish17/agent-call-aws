import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";

const githubPRs = createStep({
  id: "github",
  description: "Summarizes the last 10 PRs from the @ai-ashish17/agent-call-aws repo",
  inputSchema: z.object({}),
  outputSchema: z.object({
    message: z.string(),
  }),
  execute: async ({ mastra }) => {
    const agent = mastra.getAgent("github-agent");
    const githubPrompt = `
      Fetch the last 10 PRs from the @ai-ashish17/agent-call-aws repo sorting by date descending.
      After retrieving the PRs, provide a few paragraph summary of what changes are being made.
    `;
    const response = await agent.generate(
      [{ role: "user", content: githubPrompt }],
      { maxSteps: 5 }
    );
    return {
      message: response.text,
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

dailyWorkflow.then(githubPRs).commit();
