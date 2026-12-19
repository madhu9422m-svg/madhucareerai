import { createClient } from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export default async function AdminUsersPage(){
 const db=await createClient();const {data:users,error}=await db.from("profiles").select("id,username,full_name,created_at").order("created_at",{ascending:false}).limit(100);
 return <div className="admin-page"><header className="admin-page-head"><div><div className="eyebrow">ACCOUNT ADMINISTRATION</div><h1>User <span>management</span></h1><p>Review registered profile records. Passwords and authentication secrets are never visible here.</p></div></header><section className="admin-panel"><h2>Recent registered users</h2>{error?<div className="admin-alert">{error.message}</div>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Username</th><th>Account ID</th><th>Created</th></tr></thead><tbody>{(users??[]).map(u=><tr key={u.id}><td>{u.full_name||"Name not provided"}</td><td>{u.username||"—"}</td><td>{u.id}</td><td>{new Date(u.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>}</section></div>;
}
