import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AGENT_KEYS, type AgentKey } from "@/lib/agents/contracts";

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  try {
    const { agentKey, enabled } = await request.json();
    if (typeof agentKey !== "string" || typeof enabled !== "boolean" || !AGENT_KEYS.includes(agentKey as AgentKey)) return NextResponse.json({ error: "Invalid agent update." }, { status: 400 });
    const { data, error } = await supabase.from("agent_registry").update({ enabled, status: enabled ? "configured" : "paused", updated_at: new Date().toISOString() }).eq("agent_key", agentKey).select("agent_key,enabled,status").single();
    if (error) throw error;
    await supabase.from("agent_audit_events").insert({ actor_user_id: user.id, agent_key: agentKey, action: enabled ? "agent_enabled" : "agent_paused", details: { source: "admin_control_panel" } });
    return NextResponse.json({ ok: true, agent: data });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Agent update failed." }, { status: 500 });
  }
}
