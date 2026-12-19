"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Bot, ArrowLeft } from "lucide-react";

export default function LoginPage() {
  const [mode, setMode] = useState<"login"|"signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password, options: { data: { username, full_name: fullName } } });
        if (error) throw error;
        setMessage("Account created. Check your email for the verification link, then sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/dashboard"); router.refresh();
      }
    } catch (err: any) { setMessage(err.message ?? "Something went wrong."); }
    finally { setBusy(false); }
  }

  return <main className="auth-wrap"><Link href="/" className="back-link"><ArrowLeft size={15}/> Back</Link><form className="auth-card" onSubmit={submit}>
    <div className="brand auth-brand"><span className="brand-icon"><Bot size={20}/></span>MADHU CAREER AI</div>
    <h1>{mode === "login" ? "Welcome back" : "Create your workspace"}</h1>
    <p className="muted">Sign in to review your daily job reports and applications.</p>
    {mode === "signup" && <label>Full name<input value={fullName} onChange={e=>setFullName(e.target.value)} required placeholder="Your full name"/></label>}
    {mode === "signup" && <label>Username<input value={username} onChange={e=>setUsername(e.target.value)} required placeholder="Your username"/></label>}
    <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label>
    <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} placeholder="At least 8 characters"/></label>
    <button className="button button-primary full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
    {message && <div className="notice">{message}</div>}
    <p className="switch-mode">{mode === "login" ? "New here?" : "Already have an account?"} <button type="button" onClick={()=>{setMode(mode==="login"?"signup":"login");setMessage("");}}>{mode==="login"?"Create account":"Sign in"}</button></p>
  </form></main>;
}
