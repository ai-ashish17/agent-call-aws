import type { Mastra } from "@mastra/core/mastra";
import type { Agent } from "@mastra/core/agent";

/**
 * Mastra Studio calls `/stored/agents/:id` and `/stored/agents/:id/versions` for the Agent editor.
 * Those routes read the **agents** storage domain (LibSQL `mastra_agents`), which is separate from
 * `mastra.agents` registered in code. Code-only agents are not inserted automatically, so Studio
 * logs 404 until a stored record exists. This bootstrap creates a minimal stored snapshot per
 * code-registered agent when missing (idempotent).
 */
function serializeModelForStore(model: unknown): string {
    if (typeof model === "string") {
        return model;
    }
    if (model && typeof model === "object") {
        try {
            return JSON.stringify(model);
        } catch {
            return "{}";
        }
    }
    return "{}";
}

async function instructionsForStore(agent: Agent): Promise<string> {
    const inst = await Promise.resolve(agent.getInstructions());
    if (typeof inst === "string") {
        return inst;
    }
    if (Array.isArray(inst)) {
        return JSON.stringify(inst);
    }
    return JSON.stringify(inst);
}

export async function syncCodeAgentsToStoredAgents(mastra: Mastra): Promise<void> {
    const storage = mastra.getStorage();
    if (!storage) {
        return;
    }
    await storage.init();
    const agentsStore = await storage.getStore("agents");
    if (!agentsStore) {
        return;
    }

    const agents = mastra.listAgents();
    for (const agent of Object.values(agents)) {
        const existing = await agentsStore.getById(agent.id);
        if (existing) {
            continue;
        }
        try {
            // Stored-agent schema types are strict; runtime LibSQL create accepts string model + omitted optionals.
            await agentsStore.create({
                agent: {
                    id: agent.id,
                    name: agent.name,
                    instructions: await instructionsForStore(agent),
                    model: serializeModelForStore(agent.model),
                    metadata: { source: "code-agent-bootstrap" },
                } as unknown as Parameters<(typeof agentsStore)["create"]>[0]["agent"],
            });
            mastra.getLogger()?.info?.(
                `Stored agent record created for code agent "${agent.id}" (Studio /stored/agents)`,
            );
        } catch (error) {
            mastra.getLogger()?.error?.(
                `Failed to bootstrap stored agent for "${agent.id}"`,
                { error },
            );
        }
    }
}
