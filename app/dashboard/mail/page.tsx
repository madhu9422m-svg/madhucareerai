import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Mail, Send, Clock3, ShieldCheck } from "lucide-react";
export const dynamic="force-dynamic";
export default async function UserMailPage(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");
 const {data:rows,error}=await db.from("applications").select("id,status,email_to,email_subject,email_body,email_sent_at,email_error,created_at,jobs(title,company)").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);
 return <main className="resume-shell"><header className="resume-top"><Link href="/dashboard" className="back-link-inline">← Dashboard</Link><span className="private-label"><Mail size={14}/> PRIVATE JOB APPLICATION MAIL</span></header><section className="resume-hero"><div className="eyebrow">RECRUITMENT COMMUNICATIONS</div><h1>Job application <span>mail centre</span></h1><p>Review application email records and their approval or delivery status.</p></section>
 {error?<div className="resume-feedback is-error">{error.message}</div>:<section className="resume-panel"><div className="resume-panel-head"><div><h2>Your application emails</h2><p>Only records belonging to your account are shown.</p></div><ShieldCheck/></div>{!rows?.length?<div className="resume-empty"><Mail/><span>No application email records yet.</span></div>:rows.map((r:any)=><article className="mail-record" key={r.id}><div><b>{r.email_subject||"Application email draft"}</b><p>{r.jobs?.title||"Job application"} · {r.jobs?.company||"Company not specified"}</p><small>{r.email_to||"Recipient not set"} · {new Date(r.created_at).toLocaleString()}</small></div><span className="tag">{r.email_sent_at?"Sent":r.status}</span>{r.email_error&&<p className="error-text">{r.email_error}</p>}</article>)}</section>}
 <p className="dash-footer">Emails are sent only after you approve the specific application. Recruiter reply synchronization requires additional Gmail read-only OAuth setup and is not enabled by this repair.</p></main>;
}
