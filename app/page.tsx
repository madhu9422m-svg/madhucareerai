import Link from "next/link";
import { ArrowRight, Bot, BriefcaseBusiness, ShieldCheck, Sparkles } from "lucide-react";

export default function Home() {
  return <main className="landing">
    <nav className="topnav"><div className="brand"><span className="brand-icon"><Bot size={20}/></span>MADHU CAREER AI</div><Link className="button button-ghost" href="/login">Sign in</Link></nav>
    <section className="hero">
      <div className="eyebrow"><Sparkles size={14}/> PERSONAL CAREER INTELLIGENCE</div>
      <h1>Your next career move,<br/><span>managed intelligently.</span></h1>
      <p>Discover relevant jobs across supported worldwide sources, prepare tailored applications and recruiter emails, then review and approve every submission yourself.</p>
      <div className="hero-actions"><Link className="button button-primary" href="/login">Open my dashboard <ArrowRight size={17}/></Link><span className="quiet"><ShieldCheck size={15}/> You stay in control</span></div>
      <div className="hero-panel">
        <div className="panel-head"><div><div className="panel-title">Daily career briefing</div><div className="muted small">Your personal job-search workspace</div></div><span className="live-dot">READY</span></div>
        <div className="stats-grid"><div className="stat"><b>Worldwide</b><span>Search coverage</span></div><div className="stat"><b>08:00 AM</b><span>Daily target · IST</span></div><div className="stat"><b>₹24 LPA+</b><span>Minimum salary filter</span></div><div className="stat"><b>Manual</b><span>Final approval</span></div></div>
        <div className="panel-row"><span><BriefcaseBusiness size={16}/> Job matches and client requirements</span><span className="tag">DISCOVER</span></div>
        <div className="panel-row"><span><Bot size={16}/> Tailored resume and email drafts</span><span className="tag">PREPARE</span></div>
        <div className="panel-row"><span><ShieldCheck size={16}/> Review before any submission</span><span className="tag tag-green">APPROVE</span></div>
      </div>
    </section>
    <footer>Secure workspace · Daily history · Human approval required</footer>
  </main>;
}
