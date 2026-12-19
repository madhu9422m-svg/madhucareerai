import { NextResponse, after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkAgentsEnabled } from "@/lib/agents/registry";
import { drainQueue } from "@/lib/agents/drain";

export const runtime = "nodejs";
export const maxDuration = 60;

// "Run my agents now": starts the full automatic chain for the signed-in user.
export async function POST() {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const db = createAdminClient();
  const gate = await checkAgentsEnabled(db, ["master", "manager", "job_search"]);
  if (!gate.ok) return NextResponse.json({ error: gate.reason }, { status: 409 });

  const { data: profile } = await db.from("candidate_profiles").select("confirmed_at").eq("user_id", user.id).maybeSingle();
  if (!profile?.confirmed_at) {
    return NextResponse.json({ error: "Upload your resume and confirm your candidate profile first." }, { status: 409 });
  }
  const { data: selected } = await db.from("user_selected_roles").select("job_roles(title)").eq("user_id", user.id);
  const roles = (selected ?? []).map((r: any) => r.job_roles?.title).filter((v: unknown): v is string => typeof v === "string");
  if (!roles.length) return NextResponse.json({ error: "Select at least one job role in Resume & roles first." }, { status: 409 });
  const { data: settings } = await db.from("user_automation_settings").select("selected_countries").eq("user_id", user.id).maybeSingle();
  const countries = Array.isArray(settings?.selected_countries) ? settings!.selected_countries : ["India"];

  const run = `manual-${new Date().toISOString().slice(0, 16)}`; // one manual run per minute
  const { data, error } = await db.from("agent_tasks").upsert([
    { user_id: user.id, agent_key: "master", task_type: "review_objective", status: "queued", idempotency_key: run, input_json: { objective: "Find, check and prepare the best-matching vacancies for this candidate" } },
    { user_id: user.id, agent_key: "manager", task_type: "plan_workflow", status: "queued", idempotency_key: run, input_json: { requested_agents: ["job_search", "job_verification", "fraud_detection", "job_matching"] } },
    { user_id: user.id, agent_key: "job_search", task_type: "discover_vacancies", status: "queued", idempotency_key: run, input_json: { roles, countries } },
  ], { onConflict: "user_id,agent_key,idempotency_key", ignoreDuplicates: true }).select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  after(async () => { try { await drainQueue({ userId: user.id, budgetMs: 50_000 }); } catch { /* cron worker continues */ } });
  return NextResponse.json({ ok: true, queued: data?.length ?? 0 }, { status: 202 });
}
