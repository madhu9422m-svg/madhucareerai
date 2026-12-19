"use client";
import { useMemo, useState } from "react";
import { RefreshCw, Search, Sparkles } from "lucide-react";
type Role={id:string;category:string;title:string;active:boolean;created_at:string};
type Run={id:string;source_count:number;roles_added:number;status:string;created_at:string;summary:string|null};
export default function RoleDiscoveryPanel({initialRoles,runs}:{initialRoles:Role[];runs:Run[]}) {
  const [roles,setRoles]=useState(initialRoles); const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [query,setQuery]=useState("");
  const filtered=useMemo(()=>roles.filter(r=>`${r.title} ${r.category}`.toLowerCase().includes(query.toLowerCase())),[roles,query]);
  async function discover(){setBusy(true);setMessage("");setError("");try{const response=await fetch("/api/admin/roles/discover",{method:"POST"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Role discovery failed.");setMessage(`Discovery completed: ${data.sources_checked} sources checked, ${data.roles_added} new roles added, ${data.roles_total} total roles.`);const refresh=await fetch("/api/admin/roles");if(refresh.ok){const r=await refresh.json();setRoles(r.roles||[]);}}catch(e){setError(e instanceof Error?e.message:"Unexpected error");}finally{setBusy(false);}}
  return <>
    <section className="admin-panel">
      <div className="admin-section-head"><div><h2>Automatic discovery</h2><p>Searches current public job listings for newly observed titles. Requires Tavily and an AI provider configured server-side.</p></div><button className="admin-action" disabled={busy} onClick={discover}>{busy?<RefreshCw className="spin" size={16}/>:<Sparkles size={16}/>} {busy?"Discovering…":"Discover roles now"}</button></div>
      {message&&<div className="admin-success">{message}</div>}{error&&<div className="admin-alert">{error}</div>}
      <div className="admin-callout">Automatic discovery runs when this action is started. Recurring user job discovery is handled by the Supabase Cron dispatcher, not by this admin control. Newly found roles are normalized and deduplicated before activation.</div>
    </section>
    <section className="admin-panel"><div className="admin-section-head"><div><h2>Shared role catalogue</h2><p>{roles.length} loaded roles · shared across user role selectors</p></div><div className="admin-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search roles"/></div></div>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Role</th><th>Category</th><th>Status</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td>{r.title}</td><td>{r.category}</td><td>{r.active?"Active":"Inactive"}</td></tr>)}</tbody></table></div>
    </section>
    <section className="admin-panel"><h2>Discovery history</h2>{runs.length?<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Sources checked</th><th>New roles</th><th>Status</th></tr></thead><tbody>{runs.map(r=><tr key={r.id}><td>{new Date(r.created_at).toLocaleString()}</td><td>{r.source_count}</td><td>{r.roles_added}</td><td>{r.status}</td></tr>)}</tbody></table></div>:<p className="admin-muted">No discovery runs recorded yet.</p>}</section>
  </>;
}
