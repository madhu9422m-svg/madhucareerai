import { NextRequest, NextResponse, after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AGENT_KEYS, type AgentKey } from "@/lib/agents/contracts";
import { checkAgentsEnabled } from "@/lib/agents/registry";
import { drainQueue } from "@/lib/agents/drain";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const agentKey = body?.agent_key as AgentKey;
  const taskType = typeof body?.task_type === "string" ? body.task_type.trim().slice(0, 100) : "manual_run";
  const input = body?.input && typeof body.input === "object" && !Array.isArray(body.input) ? body.input : {};
  if (!AGENT_KEYS.includes(agentKey)) return NextResponse.json({ error: "Unknown agent key." }, { status: 400 });
  const db = createAdminClient();
  const gate = await checkAgentsEnabled(db, [agentKey]);
  if (!gate.ok) return NextResponse.json({ error: "This agent is disabled or not configured." }, { status: 409 });
  const { data, error } = await db.from("agent_tasks").insert({ user_id: user.id, agent_key: agentKey, task_type: taskType || "manual_run", input_json: input, status: "queued", idempotency_key: typeof body?.idempotency_key === "string" ? body.idempotency_key : null }).select("id,agent_key,status,created_at").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // Run it right away (and any follow-up agents) after the response is sent.
  after(async () => { try { await drainQueue({ userId: user.id, budgetMs: 50_000 }); } catch { /* the cron worker will pick it up */ } });
  return NextResponse.json({ task: data }, { status: 202 });
}
