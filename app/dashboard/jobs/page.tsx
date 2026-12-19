import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import JobSearchPanel from "./search-panel";
export default async function JobsPage() {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); if (!user) redirect("/login");
  const { data: jobs } = await supabase.from("jobs").select("id,title,company,location,source,source_url,salary_label,experience_label,created_at,status").order("created_at",{ascending:false}).limit(50);
  return <main className="workspace-page"><header className="workspace-top"><Link href="/dashboard">← Dashboard</Link><span>MADHU CAREER AI</span><Link href="/dashboard/settings">Settings</Link></header><div className="workspace-heading"><small>WORLDWIDE DISCOVERY</small><h1>Job discoveries</h1><p>Search public job listings and company career pages using your selected roles. Results need verification before applying.</p></div><JobSearchPanel/><section className="workspace-card"><h2>Saved job leads</h2>{!jobs?.length?<p className="muted">No saved leads yet. Run a search after configuring Tavily and AI.</p>:<div className="workspace-table">{jobs.map(j=><article key={j.id}><div><b>{j.title}</b><p>{j.company} · {j.location||"Location not verified"}</p><small>{j.source} · {j.salary_label||"Salary not disclosed"}</small></div><a href={j.source_url} target="_blank" rel="noreferrer">View posting ↗</a></article>)}</div>}</section></main>;
}
