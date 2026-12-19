"use client";
import { useState } from "react";

export default function AutonomySettings({ initialEnabled, initialCountries }: { initialEnabled: boolean; initialCountries: string[] }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [countries, setCountries] = useState(initialCountries.join(", ") || "India");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/automation/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled, selected_countries: countries.split(",").map((v) => v.trim()).filter(Boolean), max_applications_per_day: 5 }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save settings.");
      setMessage(enabled ? "Autonomous job search enabled." : "Autonomous job search paused.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save settings."); }
    finally { setBusy(false); }
  }
  return <div className="autonomy-panel">
    <div className="autonomy-row"><div><b>Autonomous job discovery</b><p className="muted small">Supabase-scheduled AI search for your selected roles and countries every 15 minutes.</p></div><label className="autonomy-toggle"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /><span>{enabled ? "ON" : "OFF"}</span></label></div>
    <label className="autonomy-label">Countries (comma-separated)<input value={countries} onChange={(e) => setCountries(e.target.value)} placeholder="India, United States, Canada, United Kingdom" /></label>
    <button type="button" className="button button-primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save automation settings"}</button>
    {message && <p className="muted small" role="status">{message}</p>}
    <p className="muted small">Automatic resume generation, file attachment and job-portal submission remain disabled until verified document generation and authorized portal connectors are installed. This control does not submit applications.</p>
  </div>;
}
