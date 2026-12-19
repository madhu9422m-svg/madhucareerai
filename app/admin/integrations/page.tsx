import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getRequiredServiceChecks } from "@/lib/required-services";
import { ArrowLeft, Bot, CheckCircle2, CircleAlert, Workflow } from "lucide-react";

export default async function AdminIntegrationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (user.app_metadata?.role !== "admin") redirect("/dashboard");
  const checks = getRequiredServiceChecks();
  const ready = checks.every((item) => item.configured);
  return <main className="resume-shell">
    <header className="resume-top"><Link className="back-link-inline" href="/dashboard"><ArrowLeft size={16}/> Back to dashboard</Link><span className="private-label"><Bot size={15}/> MADHU CAREER AI · ADMIN</span></header>
    <section className="resume-hero"><h1>Automation <span>control centre</span></h1><p>Required services for worldwide job discovery, AI analysis and Supabase-native scheduling. Secret values are never displayed in this page.</p></section>
    <section className="resume-panel" style={{maxWidth:900,margin:"0 auto 30px"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><div className="step-number">SYSTEM READINESS</div><h2 style={{fontSize:20}}>Required service checks</h2></div><span className={ready ? "success-text" : "error-text"}>{ready ? "All required services configured" : "Automation blocked · setup required"}</span></div>
      <div style={{display:"grid",gap:10,marginTop:18}}>{checks.map((item)=><div key={item.id} className="generation-item"><div className="generation-icon">{item.id === "cron" ? <Workflow size={17}/> : item.id === "ai" ? <Bot size={17}/> : <CheckCircle2 size={17}/>}</div><div><b>{item.name}</b><small>{item.detail}</small></div><span className={item.configured ? "success-text" : "error-text"}>{item.configured ? "Configured" : "Missing"}</span></div>)}</div>
      {!ready && <div className="generation-note" style={{marginTop:18}}><CircleAlert size={18}/><span><b>Automatic processing is disabled.</b> Add the missing server-side environment variables in your local .env.local file or deployment provider, then restart/redeploy the app. Do not paste API secrets into this page or commit them to GitHub.</span></div>}
      <div style={{marginTop:22}}><h2>Required environment variables</h2><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",background:"#0b1425",border:"1px solid #2d3e5c",borderRadius:10,padding:14,color:"#cbd8ef",fontSize:11,lineHeight:1.8}}>TAVILY_API_KEY=your_tavily_key{"\n"}AI_API_BASE_URL=https://your-openai-compatible-provider/v1{"\n"}AI_API_KEY=your_ai_provider_key{"\n"}AI_MODEL=your_qwen_or_other_model{"\n"}SUPABASE_AUTOMATION_SECRET=your_long_random_secret{"\n"}APP_URL=https://your-domain.example{"\n"}SUPABASE_SERVICE_ROLE_KEY=your_server_only_supabase_secret</pre></div>
      <div className="generation-note" style={{marginTop:14}}><Workflow size={18}/><span><b>Supabase Cron runs the schedule.</b> Deploy the <code>madhu-automation</code> Edge Function, configure its secrets, and create the 15-minute Cron job using the supplied SQL migration. Monitor executions in Supabase Cron and Edge Function logs.</span></div>
    </section>
  </main>;
}
