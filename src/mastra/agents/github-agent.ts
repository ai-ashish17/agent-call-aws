import { openai } from "@ai-sdk/openai";
import { Agent } from "@mastra/core/agent";
import { weatherTool } from "../tools/weather-tool";
import { Memory } from "@mastra/memory";
import { MCPClient } from "@mastra/mcp";
import path from "path";
import { LibSQLStore } from "@mastra/libsql";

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

const mcpTools = await mcp.listTools();

const memory = new Memory({
  storage: new LibSQLStore({
    id: "github-agent-memory",
    url: "file:../mastra.db", // Or your database URL
  }),
  options: {
    // Keep last 20 messages in context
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
      You are a helpful GitHub assistant that can help with various tasks such as monitoring github activity.
      
      Use the githubTool to monitor and summarize GitHub activity.
  `,
  model: openai("gpt-4o"),
  tools: { ...mcpTools },
  memory,
});