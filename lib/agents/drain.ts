import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { executeAgentTask } from "./runtime";

const MAX_ATTEMPTS = 3;
const BATCH = 3;
const RETRY_AFTER_MS = 60_000;
const STUCK_AFTER_MS = 10 * 60_000;

export type DrainOptions = { userId?: string; budgetMs?: number; maxTasks?: number };

/**
 * Runs queued agent tasks until the queue is empty or the time budget is used.
 * Because finished agents queue their successors (see pipeline.ts), one call
 * walks a whole chain: search -> verify -> screen -> match -> drafts.
 * Safe to call concurrently: executeAgentTask claims each task atomically.
 */
export async function drainQueue({ userId, budgetMs = 45_000, maxTasks = 60 }: DrainOptions = {}) {
  const db = createAdminClient();
  const deadline = Date.now() + budgetMs;
  const summary = { processed: 0, completed: 0, needs_review: 0, blocked: 0, failed: 0, skipped: 0 };

  // Recover tasks stuck in "running" (e.g. a serverless function timed out).
  let stuck = db
    .from("agent_tasks")
    .update({ status: "failed", error_message: "Worker timed out; will retry.", completed_at: new Date().toISOString() })
    .eq("status", "running")
    .lt("started_at", new Date(Date.now() - STUCK_AFTER_MS).toISOString());
  if (userId) stuck = stuck.eq("user_id", userId);
  await stuck;

  while (Date.now() < deadline && summary.processed < maxTasks) {
    let queuedQuery = db.from("agent_tasks").select("id").eq("status", "queued").lt("attempts", MAX_ATTEMPTS).order("created_at", { ascending: true }).limit(BATCH);
    let retryQuery = db.from("agent_tasks").select("id").eq("status", "failed").lt("attempts", MAX_ATTEMPTS).lte("completed_at", new Date(Date.now() - RETRY_AFTER_MS).toISOString()).order("created_at", { ascending: true }).limit(BATCH);
    if (userId) { queuedQuery = queuedQuery.eq("user_id", userId); retryQuery = retryQuery.eq("user_id", userId); }

    const [{ data: queued, error: qErr }, { data: retry, error: rErr }] = await Promise.all([queuedQuery, retryQuery]);
    if (qErr || rErr) throw new Error(`Could not load agent queue: ${(qErr ?? rErr)!.message}`);

    const ids = [...new Set([...(queued ?? []), ...(retry ?? [])].map((t: any) => t.id as string))].slice(0, BATCH);
    if (!ids.length) break;

    const outcomes = await Promise.allSettled(ids.map((id) => executeAgentTask(id)));
    for (const outcome of outcomes) {
      summary.processed += 1;
      if (outcome.status === "fulfilled") {
        const s = outcome.value.status as keyof typeof summary;
        if (s in summary) summary[s] += 1;
      } else if (/claimed by another worker/i.test(String(outcome.reason?.message))) {
        summary.skipped += 1;
      } else {
        summary.failed += 1;
      }
    }
  }
  return summary;
}
