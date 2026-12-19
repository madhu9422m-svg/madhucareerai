import { createClient } from "@/lib/supabase/server";
import AgentControls from "./agent-controls";

export const dynamic = "force-dynamic";
export default async function AdminAgentsPage() {
  const supabase = await createClient();
  const { data: agents, error } = await supabase.from("agent_registry").select("agent_key,display_name,agent_group,purpose,enabled,status").order("agent_group").order("display_name");
  return <div className="admin-page">
    <header className="admin-page-head"><div><div className="eyebrow">MULTI-AGENT CONTROL</div><h1>Agent <span>management</span></h1><p>Manage the 12-agent MADHU CAREER AI workforce.</p></div><span className="admin-pill">12 AGENTS PLANNED</span></header>
    {error ? <section className="admin-panel"><h2>Agent registry is not installed</h2><p>Run <code>supabase/madhu_12_agent_candidate_profile.sql</code> in Supabase SQL Editor, then refresh this page.</p><p className="muted small">{error.message}</p></section> : <AgentControls initialAgents={agents ?? []}/>}
  </div>;
}
