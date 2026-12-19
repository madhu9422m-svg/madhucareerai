"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Task = { id: string; agent_key: string; task_type: string; status: string; created_at: string; error_message?: string | null; output_json?: any };
type AgentEvent = { id: string; agent_key: string | null; event_type: string; message: string; created_at: string };

const label = (v?: string | null) => (v ?? "").replaceAll("_", " ");

export default function LiveAgents({ userId, initialTasks, initialEvents }: { userId: string; initialTasks: Task[]; initialEvents: AgentEvent[] }) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [events, setEvents] = useState<AgentEvent[]>(initialEvents);
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const reload = useCallback(async () => {
    const supabase = createClient();
    const [t, e] = await Promise.all([
      supabase.from("agent_tasks").select("id,agent_key,task_type,status,created_at,error_message,output_json").order("created_at", { ascending: false }).limit(20),
      supabase.from("agent_activity_events").select("id,agent_key,event_type,message,created_at").order("created_at", { ascending: false }).limit(12),
    ]);
    if (t.data) setTasks(t.data as Task[]);
    if (e.data) setEvents(e.data as AgentEvent[]);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`agents-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_tasks", filter: `user_id=eq.${userId}` }, (payload) => {
        const row = payload.new as Task;
        if (!row?.id) return;
        setTasks((prev) => [row, ...prev.filter((x) => x.id !== row.id)].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 20));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "agent_activity_events", filter: `user_id=eq.${userId}` }, (payload) => {
        const row = payload.new as AgentEvent;
        setEvents((prev) => [row, ...prev.filter((x) => x.id !== row.id)].slice(0, 12));
      })
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    // Fallback: if realtime is not enabled yet, poll so the feed still moves.
    const poll = setInterval(() => { void reload(); }, 10_000);
    return () => { clearInterval(poll); void supabase.removeChannel(channel); };
  }, [userId, reload]);

  async function runNow() {
    setBusy(true); setNotice("");
    try {
      const res = await fetch("/api/agents/kickoff", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      setNotice(res.ok ? "Agents started. Watch the live feed below." : body.error || "Could not start the agents.");
      if (res.ok) void reload();
    } catch { setNotice("Could not reach the server."); }
    setBusy(false);
  }

  const active = tasks.filter((t) => t.status === "running" || t.status === "queued").length;

  return (
    <div style={{ marginTop: 18 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
        <h4 style={{ margin: 0 }}>Live agent feed <span className="tag">{live ? "LIVE" : "POLLING"}</span>{active > 0 && <span className="tag" style={{ marginLeft: 6 }}>{active} WORKING</span>}</h4>
        <button className="button button-primary" onClick={runNow} disabled={busy}>{busy ? "Starting…" : "Run my agents now"}</button>
      </div>
      {notice && <p className="muted small">{notice}</p>}
      {!tasks.length ? <p className="muted small">No agent tasks yet. Press “Run my agents now”, or wait for the next automatic cycle.</p> : (
        <div className="history-list">{tasks.slice(0, 10).map((t) => (
          <div className="history-row" key={t.id}>
            <b>{label(t.agent_key)}</b>
            <span>{label(t.task_type)} · {label(t.status)}{t.output_json?.summary ? ` · ${t.output_json.summary}` : ""}{t.error_message ? ` · ${t.error_message}` : ""}</span>
            <span className="muted">{new Date(t.created_at).toLocaleTimeString()}</span>
          </div>))}
        </div>)}
      <h4 style={{ marginTop: 18 }}>Recent agent activity</h4>
      {!events.length ? <p className="muted small">No agent activity recorded yet.</p> : (
        <div className="history-list">{events.map((e) => (
          <div className="history-row" key={e.id}><b>{label(e.agent_key) || "agent"}</b><span>{e.message}</span><span className="muted">{new Date(e.created_at).toLocaleTimeString()}</span></div>))}
        </div>)}
    </div>
  );
}
