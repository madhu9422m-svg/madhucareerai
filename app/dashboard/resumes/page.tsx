import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bot, FileText, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import ResumeManager from "./resume-manager";

export default async function ResumeWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: roles, error: rolesError }, { data: selected, error: selectedError }, { data: resumes, error: resumesError }, { data: extraction }] = await Promise.all([
    supabase.from("job_roles").select("id,category,title").eq("active", true).order("category").order("title"),
    supabase.from("user_selected_roles").select("role_id").eq("user_id", user.id),
    supabase.from("master_resumes").select("id,file_name,file_size,created_at,is_current").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("resume_extracted_data").select("master_resume_id,extracted_json,user_verified,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle()
  ]);
  const databaseError = [rolesError, selectedError, resumesError].find(Boolean)?.message ?? "";
  return <main className="resume-shell">
    <header className="resume-top"><Link href="/dashboard" className="back-link-inline"><ArrowLeft size={16}/> Dashboard</Link><div className="brand"><span className="brand-icon"><Bot size={19}/></span><span>MADHU CAREER AI</span></div><span className="private-label"><ShieldCheck size={14}/> PRIVATE WORKSPACE</span></header>
    <section className="resume-hero"><div className="eyebrow"><FileText size={14}/> RESUME MANAGEMENT</div><h1>Your master resume.<br/><span>Multiple career paths.</span></h1><p>Upload your original resume once, select the roles you want, and manage a separate tailored resume for each role.</p></section>
    {databaseError && <div className="resume-feedback is-error" role="alert">Database setup is incomplete: {databaseError}. Run <code>supabase/madhu_full_repair.sql</code> in your Supabase SQL Editor, then refresh this page.</div>}
    <ResumeManager userId={user.id} roles={roles ?? []} initialSelected={(selected ?? []).map(x => x.role_id)} resumes={resumes ?? []} initialExtraction={extraction ? { resumeId: extraction.master_resume_id, profile: extraction.extracted_json, verified: extraction.user_verified } : null} rolesUnavailable={Boolean(rolesError)} />
    <footer className="dash-footer">Your original resume is preserved. Your documents are private to your account.</footer>
  </main>;
}
