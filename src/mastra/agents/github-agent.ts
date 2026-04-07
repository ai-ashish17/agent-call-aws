import { openai } from "@ai-sdk/openai";
import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";
import { MCPClient } from "@mastra/mcp";
import { githubScorers } from "../scorers/github-scorer";

const mcp = new MCPClient({
  servers: {
    github: {
      url: new URL("https://api.githubcopilot.com/mcp"),
      requestInit: {
        headers: {
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        },
      },
    },
  },
});

// ✅ IMPROVEMENT: Lazy-load tools with error handling
let mcpToolsCache: Awaited<ReturnType<MCPClient['listTools']>> | null = null;

async function getMcpTools(): Promise<Awaited<ReturnType<MCPClient['listTools']>>> {
  if (mcpToolsCache) return mcpToolsCache;
  
  try {
    mcpToolsCache = await mcp.listTools();
    return mcpToolsCache;
  } catch (error) {
    console.error("Failed to load GitHub MCP tools:", error);
    // Return empty object so agent can still be registered
    return {} as Awaited<ReturnType<MCPClient['listTools']>>;
  }
}

// ✅ IMPROVEMENT: Initialize tools asynchronously before export
const mcpTools = await getMcpTools();

/** Uses Mastra default memory storage (same LibSQL as the Mastra instance) so Studio thread APIs stay consistent. */
const memory = new Memory({
  options: {
    lastMessages: 20,
    workingMemory: {
      enabled: true,
      template: `<user>
          <first_name></first_name>
          <username></username>
          <preferences></preferences>
          <interests></interests>
          <conversation_style></conversation_style>
        </user>`,
    },
  },
});

export const githubAgent = new Agent({
  id: "github-agent",
  name: "GitHub Agent",
  instructions: `
      You are a helpful GitHub assistant for repositories, issues, pull requests, and code.

      When the user asks to find code, symbols, functions, classes, or patterns across GitHub,
      use the GitHub MCP tools (including code search) so answers are grounded in real search results.

      Prefer precise tool use over guessing file paths or API names.
  `,
  model: openai("gpt-4o"),
  tools: mcpTools,
  memory,
  scorers: {
    githubCodeSearchTool: {
      scorer: githubScorers.githubCodeSearchToolScorer,
      sampling: { type: "ratio", rate: 1 },
    },
    githubCompleteness: {
      scorer: githubScorers.githubCompletenessScorer,
      sampling: { type: "ratio", rate: 1 },
    },
    githubAnswerRelevancy: {
      scorer: githubScorers.githubAnswerRelevancyScorer,
      sampling: { type: "ratio", rate: process.env.NODE_ENV === 'production' ? 0.2 : 1 },
    },
    githubCodeSearchGrounding: {
      scorer: githubScorers.githubCodeSearchGroundingScorer,
      sampling: { type: "ratio", rate: process.env.NODE_ENV === 'production' ? 0.3 : 1 },
    },
  },
});
