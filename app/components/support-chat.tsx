"use client";
import { useState } from "react";
import { Bot, X, Send, Loader2, MessageCircle } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", content: "Hi! I'm MADHU CAREER AI Support. I can help with resume uploads, job-role selection, dashboard errors, AI setup and Gmail connection. What do you need help with?" }]);
  const [error, setError] = useState("");
  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next); setInput(""); setBusy(true); setError("");
    try {
      const response = await fetch("/api/support/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: text, history: messages.slice(-8) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI Support request failed.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) { setError(err instanceof Error ? err.message : "AI Support could not respond."); }
    finally { setBusy(false); }
  }
  return <div className="madhu-chat-root">
    {open && <section className="madhu-chat-panel" aria-label="MADHU AI Support"><header><span className="madhu-chat-avatar"><Bot size={18}/></span><div><b>MADHU AI Support</b><small>Website help assistant</small></div><button onClick={() => setOpen(false)} aria-label="Close support chat"><X size={18}/></button></header>
      <div className="madhu-chat-messages">{messages.map((m,i)=><div className={`madhu-chat-message ${m.role}`} key={i}>{m.content}</div>)}{busy && <div className="madhu-chat-message assistant"><Loader2 className="spin" size={15}/> Thinking…</div>}{error && <div className="madhu-chat-error">{error}</div>}</div>
      <form className="madhu-chat-compose" onSubmit={e=>{e.preventDefault();void send();}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask about your workspace…" maxLength={2000}/><button disabled={busy || !input.trim()} aria-label="Send message"><Send size={17}/></button></form><p className="madhu-chat-safety">Never share passwords, OTPs or API keys in this chat.</p>
    </section>}
    <button className="madhu-chat-launch" onClick={()=>setOpen(v=>!v)} aria-label={open?"Close AI support":"Open AI support"}>{open?<X size={22}/>:<><MessageCircle size={20}/><span>AI Support</span></>}</button>
  </div>;
}
