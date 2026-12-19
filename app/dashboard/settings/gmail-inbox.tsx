"use client";

import { useState } from "react";

type InboxMessage = {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  unread: boolean;
};

export default function GmailInbox() {
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checkedAt, setCheckedAt] = useState("");

  async function loadInbox() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/integrations/google/inbox", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load Gmail inbox.");
      setMessages(result.messages ?? []);
      setCheckedAt(result.checkedAt ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load Gmail inbox.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ marginTop: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h3 style={{ margin: 0 }}>Recruiter inbox preview</h3>
          <p className="muted">Recent inbox messages · headers and snippets only</p>
        </div>
        <button className="button button-primary" type="button" onClick={loadInbox} disabled={loading}>
          {loading ? "Checking inbox…" : "Check inbox"}
        </button>
      </div>
      {error && <div className="resume-feedback is-error" style={{ marginTop: 12 }}>{error}</div>}
      {checkedAt && <p className="muted">Last checked: {new Date(checkedAt).toLocaleString()}</p>}
      {messages.length > 0 ? (
        <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
          {messages.map(message => (
            <article key={message.id} style={{ border: "1px solid var(--border, #2d3e5c)", borderRadius: 10, padding: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <b>{message.subject}</b>
                {message.unread && <span className="tag">UNREAD</span>}
              </div>
              <div className="muted small" style={{ marginTop: 5 }}>{message.from}</div>
              <p style={{ margin: "8px 0", fontSize: 13 }}>{message.snippet}</p>
              <small className="muted">{message.date}</small>
            </article>
          ))}
        </div>
      ) : checkedAt ? (
        <p className="muted">No inbox messages found in the last 30 days.</p>
      ) : (
        <p className="muted">Select “Check inbox” to load recent recruiter conversations.</p>
      )}
      <p className="muted small" style={{ marginTop: 12 }}>This preview does not automatically reply, forward, mark messages as read, or download attachments.</p>
    </div>
  );
}
