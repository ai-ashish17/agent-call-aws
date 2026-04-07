import { z } from "zod";
import { createScorer } from "@mastra/core/evals";
import {
    extractToolCalls,
    getAssistantMessageFromRunOutput,
    getUserMessageFromRunInput,
} from "@mastra/evals/scorers/utils";
import { GITHUB_CODE_SEARCH_TOOL_ID } from "./github-constants";

// Simple performance logging without Proxy (to avoid breaking Mastra's internal class structure)

/**
 * Custom scorer: when users ask to search/find code on GitHub, reward answers that
 * (a) call github_search_code when appropriate and (b) cite concrete paths/snippets/repo context.
 * Complements prebuilt tool-call + completeness + answer-relevancy scorers.
 */
const baseGroundingScorer = createScorer({
    id: "github-code-search-grounding-scorer",
    name: "GitHub Code Search Grounding",
    description:
        "Scores whether code-search requests are answered with evidence grounded in GitHub search behavior.",
    type: "agent",
    judge: {
        model: "openai/gpt-4o-mini",
        instructions:
            "You grade GitHub assistant turns. You are given tool-call facts; do not invent tool names.",
    },
})
    .preprocess(({ run }) => {
        const userText = getUserMessageFromRunInput(run.input) ?? "";
        const assistantText = getAssistantMessageFromRunOutput(run.output) ?? "";
        const { tools } = extractToolCalls(run.output);
        const codeSearchCalled = tools.includes(GITHUB_CODE_SEARCH_TOOL_ID);
        return { userText, assistantText, tools, codeSearchCalled };
    })
    .analyze({
        description: "Intent + grounding classification",
        outputSchema: z.object({
            userAskedToSearchOrFindCode: z.boolean(),
            responseCitesConcreteEvidence: z.boolean(),
            confidence: z.number().min(0).max(1),
            explanation: z.string(),
        }),
        createPrompt: ({ results }) => {
            const p = results.preprocessStepResult;
            return `
Facts (from runtime — do not contradict):
- Tools called: ${p.tools.length ? p.tools.join(", ") : "(none)"}
- github_search_code was called: ${p.codeSearchCalled}

User:
"""
${p.userText}
"""

Assistant:
"""
${p.assistantText}
"""

1) Did the user ask to search/find/locate code, symbols, files, or patterns on GitHub or in a named repo/org?
2) If yes: does the assistant cite concrete evidence (file paths, code snippets, repo URLs, or clear structured results)? Empty filler does not count.
3) If the user did not ask for a search-style task, set userAskedToSearchOrFindCode to false.

Return only valid JSON:
{
  "userAskedToSearchOrFindCode": boolean,
  "responseCitesConcreteEvidence": boolean,
  "confidence": number,
  "explanation": string
}
`;
        },
    })
    .generateScore(({ results }) => {
        const p = (results as Record<string, unknown>).preprocessStepResult as {
            codeSearchCalled: boolean;
        };
        const r = (results as Record<string, unknown>).analyzeStepResult as
            | {
                userAskedToSearchOrFindCode?: boolean;
                responseCitesConcreteEvidence?: boolean;
                confidence?: number;
            }
            | undefined;

        if (!r?.userAskedToSearchOrFindCode) return 1;

        if (p.codeSearchCalled && r.responseCitesConcreteEvidence) {
            return Math.max(0, Math.min(1, 0.65 + 0.35 * (r.confidence ?? 1)));
        }
        if (p.codeSearchCalled && !r.responseCitesConcreteEvidence) {
            return Math.max(0, Math.min(1, 0.35 + 0.25 * (r.confidence ?? 1)));
        }
        if (!p.codeSearchCalled && r.userAskedToSearchOrFindCode) {
            return 0.15;
        }
        return 0.5;
    })
    .generateReason(({ results, score }) => {
        const r = (results as Record<string, unknown>).analyzeStepResult as
            | Record<string, unknown>
            | undefined;
        const p = (results as Record<string, unknown>).preprocessStepResult as
            | Record<string, unknown>
            | undefined;
        return [
            `Grounding score=${score}.`,
            `userAskedSearch=${r?.userAskedToSearchOrFindCode ?? false}`,
            `codeSearchCalled=${p?.codeSearchCalled ?? false}`,
            `citesEvidence=${r?.responseCitesConcreteEvidence ?? false}`,
            `confidence=${r?.confidence ?? 0}`,
            r?.explanation ?? "",
        ].join(" ");
    });

export const githubCodeSearchGroundingScorer = baseGroundingScorer;