import type { AgentKey } from "./contracts";

/**
 * Fail-closed registry gate. A missing row, disabled agent, or database
 * error prevents dispatch. Prompt/model/tool settings are intentionally
 * not returned to callers.
 */
export async function checkAgentsEnabled(
  db: any,
  agentKeys: AgentKey[],
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!agentKeys.length) return { ok: true };

  const { data, error } = await db
    .from("agent_registry")
    .select("agent_key,enabled")
    .in("agent_key", agentKeys);

  if (error) {
    return { ok: false, reason: `Agent registry unavailable: ${error.message}` };
  }

  const enabled = new Set(
    (data ?? []).filter((row: any) => row.enabled === true).map((row: any) => row.agent_key),
  );
  const unavailable = agentKeys.filter((key) => !enabled.has(key));

  if (unavailable.length) {
    return { ok: false, reason: `Agent disabled or missing from registry: ${unavailable.join(", ")}` };
  }
  return { ok: true };
}
