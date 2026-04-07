/**
 * Shared constants for GitHub scorers to avoid circular dependencies.
 */

/**
 * Mastra registers each MCP tool as `{serverKey}_{mcpToolName}` (see MCPClient.listTools).
 * GitHub's MCP exposes `search_code` for native code search → id `github_search_code`.
 * Override with GITHUB_CODE_SEARCH_TOOL_ID if your Copilot MCP build uses a different name.
 */
export const GITHUB_CODE_SEARCH_TOOL_ID =
    process.env.GITHUB_CODE_SEARCH_TOOL_ID?.trim() || "github_search_code";

/**
 * Configurable judge model for GitHub LLM-based scorers.
 * Defaults to gpt-4o-mini, can be overridden via GITHUB_JUDGE_MODEL env var.
 */
export const GITHUB_JUDGE_MODEL = process.env.GITHUB_JUDGE_MODEL?.trim() || "openai/gpt-4o-mini";