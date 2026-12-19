import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Activity, Users, Workflow, Bot, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";
export default async function AdminHome() {
  const db = await createClient();
  const [users,agents,tasks,failures] = await Promise.all([
    db.from("profiles").select("id",{count:"exact",head:true}),
    db.from("agent_registry").select("agent_key",{count:"exact",head:true}).eq("enabled",true),
    db.from("agent_tasks").select("id",{count:"exact",head:true}).in("status",["queued","running"]),
    db.from("agent_tasks").select("id",{count:"exact",head:true}).eq("status","failed")
  ]);
  const cards = [
    ["Registered users",users.count ?? 0,Users,"/admin/users"],
    ["Enabled AI agents",agents.count ?? 0,Bot,"/admin/agents"],
    ["Queued / running tasks",tasks.count ?? 0,Activity,"/admin/automation"],
    ["Failed agent tasks",failures.count ?? 0,ShieldCheck,"/admin/logs"]
  ] as const;
  return <div className="admin-page">
    <header className="admin-page-head"><div><div className="eyebrow">PLATFORM COMMAND CENTRE</div><h1>Admin <span>overview</span></h1><p>Monitor and control platform-wide services, discovery and automation.</p></div><span className="admin-pill"><span className="live-dot"/> ADMIN ACCESS</span></header>
    <div className="admin-stats">{cards.map(([label,value,Icon,href])=><Link href={href} className="admin-stat" key={label}><Icon size={20}/><b>{value.toLocaleString()}</b><span>{label}</span></Link>)}</div>
    <section className="admin-panel"><div className="admin-section-head"><div><h2>Platform operations</h2><p>Open a control area to configure and monitor the service.</p></div></div>
      <div className="admin-quick-grid">
                <Link href="/admin/agents"><Bot/><b>12-agent management</b><span>Enable or pause the Master, Manager and specialist agent registry.</span></Link>
        <Link href="/admin/automation"><Workflow/><b>Automation control</b><span>Check Supabase Cron, Edge Function and automation health.</span></Link>
        <Link href="/admin/integrations"><Bot/><b>AI & integrations</b><span>Check server-side provider configuration without exposing secrets.</span></Link>
        <Link href="/admin/security"><ShieldCheck/><b>Security & audit</b><span>Review access model and operational security requirements.</span></Link>
      </div>
    </section>
    <p className="admin-footnote">Counts are read from Supabase. Missing database tables or permissions will appear as zero until the agent autonomy migration is applied. Admin access is checked using Supabase app_metadata.</p>
  </div>;
}
