import { Database, ExternalLink, ShieldCheck } from "lucide-react";
export const dynamic = "force-dynamic";
export default function AdminDatabasePage() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  let projectRef = "";
  try { projectRef = new URL(raw).hostname.split(".")[0]; } catch { /* Missing URL is shown below. */ }
  const sqlUrl = projectRef ? `https://supabase.com/dashboard/project/${projectRef}/sql/new` : "https://supabase.com/dashboard";
  return <div className="admin-page">
    <header className="admin-page-head"><div><div className="eyebrow">DATABASE OPERATIONS</div><h1>Supabase <span>management</span></h1><p>Database status and safe access to the official SQL Editor.</p></div></header>
    <section className="admin-panel"><h2><Database size={18}/> Connected project</h2><div className="admin-check-row"><div><b>Supabase project</b><span>{projectRef || "NEXT_PUBLIC_SUPABASE_URL is not configured"}</span></div><strong className={projectRef ? "admin-ready" : "admin-missing"}>{projectRef ? "URL detected" : "Missing"}</strong></div>
      <div className="admin-callout"><ShieldCheck size={16}/> This page does not execute arbitrary SQL from the browser. Supabase's database SQL execution requires the official SQL Editor or a separately secured Management API integration. Service-role keys must never be exposed to the browser.</div>
      <a className="admin-action" href={sqlUrl} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Open Supabase SQL Editor</a>
      <p className="admin-footnote">Apply reviewed migration files from the project's <code>supabase</code> folder in the SQL Editor. Back up the database before schema changes.</p>
    </section>
  </div>;
}
