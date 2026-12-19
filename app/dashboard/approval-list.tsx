"use client";

import { useState } from "react";
import { CheckCircle2, FileText, Loader2, Mail } from "lucide-react";

type PendingApplication = {
  id: string;
  email_to: string | null;
  email_subject: string | null;
  email_body: string | null;
  resume_path: string | null;
  created_at: string;
  jobs?: { company?: string; title?: string } | null;
};

export default function ApprovalList({ applications }: { applications: PendingApplication[] }) {
  const [items, setItems] = useState(applications);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ id: string; text: string; error?: boolean } | null>(null);

  async function approve(id: string) {
    if (!window.confirm("Send this recruiter email now with the selected resume attached? This action cannot be undone.")) return;
    setBusy(id); setNotice(null);
    try {
      const response = await fetch(`/api/applications/${id}/approve`, { method: "POST" });
      const result = await response.json();
      if (result.sent) {
        setItems(current => current.filter(item => item.id !== id));
        setNotice({ id, text: result.message || "Email sent successfully." });
      } else if (result.status === "send_failed") {
        setItems(current => current.filter(item => item.id !== id));
        setNotice({ id, text: `${result.error || "Email sending failed."} Check Gmail Sent before any manual retry.`, error: true });
      } else if (!response.ok) {
        throw new Error(result.error || "Email was not sent.");
      } else {
        throw new Error("Email was not sent.");
      }
    } catch (error) {
      setNotice({ id, text: error instanceof Error ? error.message : "Could not send email.", error: true });
    } finally { setBusy(null); }
  }

  if (!items.length) return <div className="empty-state compact"><CheckCircle2 size={25}/><b>You're all caught up</b><span>New prepared recruiter emails will appear here. Nothing is sent without your approval.</span>{notice && <p role="status">{notice.text}</p>}</div>;

  return <div className="job-list">
    {items.map(item => <article className="job-item" key={item.id} style={{ alignItems: "flex-start" }}>
      <div className="job-mark"><Mail size={17}/></div>
      <div className="job-info" style={{ minWidth: 0, flex: 1 }}>
        <b>{item.jobs?.title || "Job application"} · {item.jobs?.company || "Company"}</b>
        <span>To: {item.email_to || "Recruiter email missing"}</span>
        <small>{item.email_subject || "Subject missing"}</small>
        {item.email_body && <details style={{ marginTop: 7, color: "#aab8ce", fontSize: 10 }}><summary style={{ cursor: "pointer" }}>Preview email message</summary><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{item.email_body}</p></details>}
        <small style={{ display: "flex", alignItems: "center", gap: 5 }}><FileText size={13}/>{item.resume_path?.split("/").pop() || "Resume attachment missing"}</small>
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button className="primary-button" disabled={busy === item.id || !item.email_to || !item.email_subject || !item.email_body || !item.resume_path} onClick={() => approve(item.id)}>
            {busy === item.id ? <><Loader2 size={14} className="spin"/> Sending…</> : <><CheckCircle2 size={14}/> Approve & send</>}
          </button>
          <span className="muted small" style={{ alignSelf: "center" }}>Review the draft before approving.</span>
        </div>
        {notice?.id === item.id && <p role="alert" className={notice.error ? "error-text" : "success-text"}>{notice.text}</p>}
      </div>
    </article>)}
    {notice && !items.some(item => item.id === notice.id) && <p role="status" className={notice.error ? "error-text" : "success-text"}>{notice.text}</p>}
  </div>;
}
