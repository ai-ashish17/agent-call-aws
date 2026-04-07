import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { LibSQLStore } from '@mastra/libsql';
import { DuckDBStore } from '@mastra/duckdb';
import { MastraCompositeStore } from '@mastra/core/storage';
import { Observability, DefaultExporter, CloudExporter, SensitiveDataFilter } from '@mastra/observability';
import { weatherWorkflow } from './workflows/weather-workflow';
import { weatherAgent } from './agents/weather-agent';
import { toolCallAppropriatenessScorer, completenessScorer, translationScorer } from './scorers/weather-scorer';
import {
  githubAnswerRelevancyScorer,
  githubCodeSearchToolScorer,
  githubCompletenessScorer,
} from './scorers/github-scorer';
import { dailyWorkflow } from './workflows/github-workflow';
import { githubAgent } from './agents/github-agent';
import { githubCodeSearchGroundingScorer } from './scorers/github-grounding-scorer';
import { syncCodeAgentsToStoredAgents } from './bootstrap/sync-code-agents-to-stored';

export const mastra = new Mastra({
  workflows: { weatherWorkflow, dailyWorkflow },
  agents: { weatherAgent, githubAgent },
  scorers: {
    toolCallAppropriatenessScorer,
    completenessScorer,
    translationScorer,
    githubCodeSearchToolScorer,
    githubCompletenessScorer,
    githubAnswerRelevancyScorer,
    githubCodeSearchGroundingScorer,
  },
  storage: new MastraCompositeStore({
    id: 'composite-storage',
    default: new LibSQLStore({
      id: "mastra-storage",
      url: "file:./mastra.db",
    }),
    domains: {
      observability: await new DuckDBStore().getStore('observability'),
    }
  }),
  logger: new PinoLogger({
    name: 'Mastra',
    level: 'info',
  }),
  observability: new Observability({
    configs: {
      default: {
        serviceName: 'mastra',
        exporters: [
          new DefaultExporter(), // Persists traces to storage for Mastra Studio
          new CloudExporter(), // Sends traces to Mastra Cloud (if MASTRA_CLOUD_ACCESS_TOKEN is set)
        ],
        spanOutputProcessors: [
          new SensitiveDataFilter(), // Redacts sensitive data like passwords, tokens, keys
        ],
      },
    },
  }),
});

await syncCodeAgentsToStoredAgents(mastra);
