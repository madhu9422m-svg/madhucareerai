"use client";
import { useState } from "react";
import { Pause, Play, Loader2 } from "lucide-react";

type Agent = { agent_key: string; display_name: string; agent_group: string; purpose: string; enabled: boolean; status: string };
export default function AgentControls({ initialAgents }: { initialAgents: Agent[] }) {
  const [agents, setAgents] = useState(initialAgents);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function toggle(agent: Agent) {
    setBusy(agent.agent_key); setError("");
    try {
      const response = await fetch("/api/admin/agents", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agentKey: agent.agent_key, enabled: !agent.enabled }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update agent.");
      setAgents(old => old.map(item => item.agent_key === agent.agent_key ? { ...item, enabled: data.agent.enabled, status: data.agent.status } : item));
    } catch (e) { setError(e instanceof Error ? e.message : "Agent update failed."); }
    finally { setBusy(null); }
  }
  return <div className="admin-panel">
    {error && <p role="alert" style={{ color: "#ff9a9a" }}>{error}</p>}
    <div className="admin-quick-grid">
      {agents.map(agent => <article key={agent.agent_key} style={{ border: "1px solid #2a3854", borderRadius: 14, padding: 18, background: "#111a2d" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <span className="tag">{agent.agent_group === "leadership" ? "LEADERSHIP" : "SPECIALIST"}</span>
          <span className="tag">{agent.enabled ? "ENABLED" : "PAUSED"}</span>
        </div>
        <h3 style={{ marginBottom: 8 }}>{agent.display_name}</h3>
        <p className="muted small" style={{ minHeight: 42 }}>{agent.purpose}</p>
        <button className="button button-ghost" disabled={busy !== null} onClick={() => void toggle(agent)}>
          {busy === agent.agent_key ? <Loader2 size={15} className="spin"/> : agent.enabled ? <Pause size={15}/> : <Play size={15}/>}
          {agent.enabled ? "Pause agent" : "Enable agent"}
        </button>
      </article>)}
    </div>
    <p className="muted small" style={{ marginTop: 18 }}>This control panel changes the registry state only. Runtime workflows must check this registry before dispatching tasks. Prompt, model and tool configuration remains server-side and admin-only.</p>
  </div>;
}
