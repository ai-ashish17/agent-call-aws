import {
    createAnswerRelevancyScorer,
    createCompletenessScorer,
    createToolCallAccuracyScorerCode,
} from "@mastra/evals/scorers/prebuilt";
import { GITHUB_CODE_SEARCH_TOOL_ID, GITHUB_JUDGE_MODEL } from "./github-constants";
import { githubCodeSearchGroundingScorer } from "./github-grounding-scorer";
import { PinoLogger } from "@mastra/loggers";

// Logger for scorer performance monitoring
const logger = new PinoLogger({ name: "GitHubScorers" });

/**
 * Did this run include a call to GitHub code search? Catches "answered from memory"
 * when the user asked for repo-wide symbol/pattern search.
 * strictMode: false allows other tools in the same run (e.g. follow-up calls).
 */
export const githubCodeSearchToolScorer = createToolCallAccuracyScorerCode({
    expectedTool: GITHUB_CODE_SEARCH_TOOL_ID,
    strictMode: false,
});

/** Code-based: does the assistant's text cover the "elements" implied by the user message? */
export const githubCompletenessScorer = createCompletenessScorer();

/**
 * LLM-graded: is the final assistant message on-topic for the user's question?
 * Uses a configurable judge model (GITHUB_JUDGE_MODEL env var, defaults to gpt-4o-mini).
 */
export const githubAnswerRelevancyScorer = createAnswerRelevancyScorer({
    model: GITHUB_JUDGE_MODEL,
});

logger.info("GitHub Answer Relevancy Scorer initialized", { model: GITHUB_JUDGE_MODEL });

export const githubScorers = {
    githubCodeSearchToolScorer,
    githubCompletenessScorer,
    githubAnswerRelevancyScorer,
    githubCodeSearchGroundingScorer,
};