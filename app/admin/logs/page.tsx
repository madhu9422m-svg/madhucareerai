import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function AdminLogsPage() {
  const db = await createClient();
  const { data: logs, error } = await db.from("activity_logs").select("id,user_id,application_id,action,details,created_at").order("created_at", { ascending: false }).limit(100);
  return <div className="admin-page"><header className="admin-page-head"><div><div className="eyebrow">PLATFORM AUDIT TRAIL</div><h1>Activity <span>logs</span></h1><p>Recent recorded user actions. Sensitive message bodies and resume contents are not displayed.</p></div></header>
    <section className="admin-panel"><h2>Latest 100 events</h2>{error ? <div className="admin-alert">{error.message}. Apply the admin control-center SQL migration to enable administrator log access.</div> : (logs || []).length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Time</th><th>User ID</th><th>Action</th><th>Application</th></tr></thead><tbody>{(logs || []).map(log => <tr key={log.id}><td>{new Date(log.created_at).toLocaleString()}</td><td>{log.user_id || "System"}</td><td>{log.action}</td><td>{log.application_id || "—"}</td></tr>)}</tbody></table></div> : <p className="admin-muted">No activity records found.</p>}</section>
  </div>;
}
