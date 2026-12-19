import { getRequiredServiceChecks } from "@/lib/required-services";
export const dynamic = "force-dynamic";
export default function AdminAutomationPage() {
  const checks = getRequiredServiceChecks();
  return <div className="admin-page">
    <header className="admin-page-head"><div><div className="eyebrow">SUPABASE WORKFLOW ORCHESTRATION</div><h1>Automation <span>control</span></h1><p>Platform-level scheduling and service readiness. Candidate job activities remain in each user's workspace.</p></div></header>
    <section className="admin-panel"><h2>Service readiness</h2>{checks.map(c => <div className="admin-check-row" key={c.id}><div><b>{c.name}</b><span>{c.detail}</span></div><strong className={c.configured ? "admin-ready" : "admin-missing"}>{c.configured ? "Configured" : "Missing"}</strong></div>)}</section>
    <section className="admin-panel"><h2>15-minute scheduler</h2><p className="admin-muted">Supabase Cron invokes the madhu-automation Edge Function every 15 minutes. The function calls the protected Next.js automation endpoint. Configure the Vault secrets, deploy the Edge Function and schedule the Cron job using the instructions in <code>supabase/madhu_supabase_autonomy.sql</code>.</p></section>
    <section className="admin-panel"><h2>Operational safeguards</h2><p className="admin-muted">Only opted-in users with confirmed candidate profiles and selected roles are processed. Application submission remains disabled. Failed tasks are recorded for monitoring; external provider quotas and source permissions still apply.</p></section>
  </div>;
}
