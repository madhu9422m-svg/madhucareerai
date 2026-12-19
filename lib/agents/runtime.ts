
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { agentHandlers } from "./handlers";
import { AGENT_KEYS, type AgentKey } from "./contracts";
import { checkAgentsEnabled } from "./registry";
import { enqueueFollowUps } from "./pipeline";

const MAX_ATTEMPTS = 3;

export async function executeAgentTask(taskId: string) {
  const db = createAdminClient();

  const { data: task, error } = await db
    .from("agent_tasks")
    .select(
      "id,user_id,agent_key,task_type,input_json,status,attempts"
    )
    .eq("id", taskId)
    .maybeSingle();

  if (error) throw new Error(`Unable to load task: ${error.message}`);
  if (!task) throw new Error("Task not found.");

  if (!AGENT_KEYS.includes(task.agent_key as AgentKey)) {
    throw new Error("Unknown agent key.");
  }

  if (!["queued", "failed"].includes(task.status)) {
    throw new Error(`Task cannot run from status '${task.status}'.`);
  }

  const currentAttempts = task.attempts ?? 0;

  if (currentAttempts >= MAX_ATTEMPTS) {
    throw new Error("Maximum task attempts reached.");
  }

  const agentKey = task.agent_key as AgentKey;
  const registry = await checkAgentsEnabled(db, [agentKey]);
  if (!registry.ok) {
    // Keep the task out of the runnable queue; it can be re-queued by an
    // authorized workflow after an administrator re-enables the agent.
    const { error: blockError } = await db
      .from("agent_tasks")
      .update({
        status: "blocked",
        error_message: registry.reason.slice(0, 1000),
        completed_at: new Date().toISOString(),
      })
      .eq("id", taskId)
      .in("status", ["queued", "failed"]);
    if (blockError) throw new Error(`${registry.reason}. Could not record blocked task: ${blockError.message}`);
    throw new Error(registry.reason);
  }

  // Atomic claim: only one worker can change this task to running.
  const { data: claimed, error: claimError } = await db
    .from("agent_tasks")
    .update({
      status: "running",
      started_at: new Date().toISOString(),
      completed_at: null,
      attempts: currentAttempts + 1,
      error_message: null,
    })
    .eq("id", taskId)
    .in("status", ["queued", "failed"])
    .lt("attempts", MAX_ATTEMPTS)
    .select("id")
    .maybeSingle();

  if (claimError) {
    throw new Error(`Unable to claim task: ${claimError.message}`);
  }

  if (!claimed) {
    throw new Error("Task was claimed by another worker or is no longer runnable.");
  }

  // Re-check immediately before handler dispatch to reduce the window
  // between task claim and execution.
  const dispatchGate = await checkAgentsEnabled(db, [agentKey]);
  if (!dispatchGate.ok) {
    const { error: blockError } = await db.from("agent_tasks")
      .update({ status: "blocked", error_message: dispatchGate.reason.slice(0, 1000), completed_at: new Date().toISOString() })
      .eq("id", taskId).eq("status", "running");
    if (blockError) throw new Error(`${dispatchGate.reason}. Could not record blocked task: ${blockError.message}`);
    throw new Error(dispatchGate.reason);
  }

  try {
    const handler = agentHandlers[agentKey];

    const input =
      task.input_json &&
      typeof task.input_json === "object" &&
      !Array.isArray(task.input_json)
        ? (task.input_json as Record<string, unknown>)
        : {};

    const output = await handler({
      userId: task.user_id,
      taskId,
      taskType: task.task_type,
      input,
    });

    const finishedAt = new Date().toISOString();

    // Persist the actual agent result before recording its activity event.
    const { error: saveError } = await db
      .from("agent_tasks")
      .update({
        status: output.status,
        output_json: output,
        completed_at: finishedAt,
        error_message: null,
      })
      .eq("id", taskId)
      .eq("status", "running");

    if (saveError) {
      throw new Error(`Unable to save task output: ${saveError.message}`);
    }

    // Live chaining: queue the next agents. A chaining problem must never
    // turn a finished task into a failed one, so it only becomes a warning.
    const chainWarnings: string[] = [];
    try {
      const queuedNext = await enqueueFollowUps(db, { user_id: task.user_id, agent_key: agentKey, input }, output);
      if (queuedNext > 0) {
        await db.from("agent_activity_events").insert({
          user_id: task.user_id,
          agent_key: agentKey,
          event_type: "handoff",
          message: `Queued ${queuedNext} follow-up agent task${queuedNext === 1 ? "" : "s"}.`,
          details: { task_id: taskId },
        });
      }
    } catch (chainError) {
      chainWarnings.push(chainError instanceof Error ? chainError.message : "Follow-up queuing failed.");
    }

    // Logging failure must not incorrectly turn a completed task into failed.
    const { error: activityError } = await db
      .from("agent_activity_events")
      .insert({
        user_id: task.user_id,
        agent_key: agentKey,
        event_type: output.status,
        message: output.summary,
        details: {
          task_id: taskId,
          task_type: task.task_type,
          attempts: currentAttempts + 1,
        },
      });

    if (activityError) {
      return {
        task_id: taskId,
        agent_key: agentKey,
        ...output,
        warnings: [
          ...(output.warnings ?? []),
          ...chainWarnings,
          `Task completed, but activity history could not be saved: ${activityError.message}`,
        ],
      };
    }

    return {
      task_id: taskId,
      agent_key: agentKey,
      ...output,
      ...(chainWarnings.length ? { warnings: [...(output.warnings ?? []), ...chainWarnings] } : {}),
    };
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : "Agent execution failed.";

    const finishedAt = new Date().toISOString();

    const { error: failureSaveError } = await db
      .from("agent_tasks")
      .update({
        status: "failed",
        error_message: message.slice(0, 1000),
        completed_at: finishedAt,
      })
      .eq("id", taskId)
      .eq("status", "running");

    const { error: failureEventError } = await db
      .from("agent_activity_events")
      .insert({
        user_id: task.user_id,
        agent_key: agentKey,
        event_type: "failed",
        message: message.slice(0, 500),
        details: {
          task_id: taskId,
          attempts: currentAttempts + 1,
          failure_recorded: !failureSaveError,
        },
      });

    if (failureSaveError) {
      throw new Error(
        `${message} Additionally, failure status could not be saved: ${failureSaveError.message}`
      );
    }

    if (failureEventError) {
      throw new Error(
        `${message} Activity history could not be saved: ${failureEventError.message}`
      );
    }

    throw cause;
  }
}
