"use client";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Search, UploadCloud, FileText, Check, Loader2, Sparkles, LockKeyhole, X, Download, Database, RefreshCw } from "lucide-react";

type Role = { id: string; category: string; title: string };
type Resume = { id: string; file_name: string; file_size: number; created_at: string; is_current: boolean };

export default function ResumeManager({ userId, roles, initialSelected, resumes, initialExtraction = null, rolesUnavailable = false }: { userId: string; roles: Role[]; initialSelected: string[]; resumes: Resume[]; initialExtraction?: { resumeId: string; profile: unknown; verified: boolean } | null; rolesUnavailable?: boolean }) {
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [currentResumes, setCurrentResumes] = useState(resumes);
  const [profileResumeId, setProfileResumeId] = useState(initialExtraction?.resumeId || "");
  const [profileDraft, setProfileDraft] = useState(initialExtraction ? JSON.stringify(initialExtraction.profile, null, 2) : "");
  const [profileVerified, setProfileVerified] = useState(Boolean(initialExtraction?.verified));
  const [extracting, setExtracting] = useState(false);
  const supabase = createClient();
  const categories = useMemo(() => ["All categories", ...Array.from(new Set(roles.map(r => r.category))).sort()], [roles]);
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = useMemo(() => roles.filter(r => (category === "All categories" || r.category === category) && `${r.title} ${r.category}`.toLowerCase().includes(normalizedQuery)), [roles, category, normalizedQuery]);
  const grouped = useMemo(() => filtered.reduce<Record<string, Role[]>>((acc, role) => { (acc[role.category] ??= []).push(role); return acc; }, {}), [filtered]);
  const selectedRoles = roles.filter(r => selected.includes(r.id));
  function toggle(id: string) { setSelected(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]); }

  async function saveRoles() {
    setBusy(true); setError(""); setMessage("");
    const { error: deleteError } = await supabase.from("user_selected_roles").delete().eq("user_id", userId);
    if (deleteError) { setError(`Could not save roles: ${deleteError.message}. Confirm the Supabase migration has been run.`); setBusy(false); return; }
    if (selected.length) {
      const { error: insertError } = await supabase.from("user_selected_roles").insert(selected.map(role_id => ({ user_id: userId, role_id })));
      if (insertError) { setError(`Could not save selected roles: ${insertError.message}`); setBusy(false); return; }
    }
    setMessage("Your role selections have been saved."); setBusy(false);
  }

  async function uploadResume(file?: File) {
    if (!file) return;
    setError(""); setMessage("");
    const isPdf = file.name.toLowerCase().endsWith(".pdf");
    const isDocx = file.name.toLowerCase().endsWith(".docx");
    const mimeType = isPdf ? "application/pdf" : isDocx ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "";
    if (!mimeType) { setError("Please upload a PDF or DOCX file."); return; }
    if (file.size > 10 * 1024 * 1024) { setError("File size must be 10 MB or less."); return; }
    setBusy(true);
    const ext = isPdf ? "pdf" : "docx";
    const fileId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const path = `${userId}/master/${fileId}.${ext}`;
    const { error: storageError } = await supabase.storage.from("career-resumes").upload(path, file, { contentType: mimeType, upsert: false });
    if (storageError) {
      const bucketMissing = /bucket not found|not found/i.test(storageError.message);
      setError(bucketMissing ? "Resume storage is not set up. Run supabase/madhu_full_repair.sql in Supabase SQL Editor, then refresh." : `Resume upload failed: ${storageError.message}`);
      setBusy(false); return;
    }
    const { data, error: rowError } = await supabase.from("master_resumes").insert({ user_id: userId, file_name: file.name, storage_path: path, mime_type: mimeType, file_size: file.size, is_current: true }).select("id,file_name,file_size,created_at,is_current").single();
    if (rowError) { await supabase.storage.from("career-resumes").remove([path]); setError(`File uploaded but its database record could not be saved: ${rowError.message}`); setBusy(false); return; }
    setCurrentResumes(old => [data as Resume, ...old]);
    setMessage("Master resume uploaded securely. The original file has been preserved. Starting Resume Intelligence...");
    setExtracting(true);
    try {
      const response = await fetch("/api/resume-intelligence/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resumeId: data.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Resume extraction failed.");
      setProfileResumeId(data.id);
      setProfileDraft(JSON.stringify(result.profile, null, 2));
      setProfileVerified(false);
      setMessage("Resume analysis complete. Review and correct the extracted profile below, then confirm it.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Resume extraction failed. Your original file is safe.");
    } finally { setExtracting(false); setBusy(false); }
  }

  async function retryExtraction() {
    const resume = currentResumes[0];
    if (!resume) return;
    setError(""); setMessage(""); setExtracting(true);
    try {
      const response = await fetch("/api/resume-intelligence/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resumeId: resume.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Resume extraction failed.");
      setProfileResumeId(resume.id); setProfileDraft(JSON.stringify(result.profile, null, 2)); setProfileVerified(false);
      setMessage("Profile extracted. Review and confirm the details.");
    } catch (e) { setError(e instanceof Error ? e.message : "Resume extraction failed."); }
    finally { setExtracting(false); }
  }

  async function confirmProfile() {
    setError(""); setMessage("");
    let profile: unknown;
    try { profile = JSON.parse(profileDraft); } catch { setError("The profile editor must contain valid JSON. Correct the formatting and try again."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/resume-intelligence/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resumeId: profileResumeId, profile }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not confirm profile.");
      setProfileVerified(true); setMessage(result.message || "Candidate profile confirmed.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not confirm profile."); }
    finally { setBusy(false); }
  }

  async function downloadResume(resume: Resume) {
    setError("");
    const { data: row, error: rowError } = await supabase.from("master_resumes").select("storage_path").eq("id", resume.id).eq("user_id", userId).single();
    if (rowError || !row) { setError(rowError?.message || "Resume record not found."); return; }
    const { data, error: signedError } = await supabase.storage.from("career-resumes").createSignedUrl(row.storage_path, 60);
    if (signedError || !data?.signedUrl) { setError(/bucket not found/i.test(signedError?.message || "") ? "Resume bucket is missing. Run supabase/madhu_full_repair.sql." : signedError?.message || "Could not create a download link."); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return <div className="resume-grid">
    <section className="resume-panel"><div className="resume-panel-head"><div><span className="step-number">01</span><h2>Upload master resume</h2><p>Your original document is stored privately and never overwritten.</p></div><LockKeyhole size={21}/></div>
      <label className={`upload-zone ${busy ? "disabled" : ""}`}><UploadCloud size={30}/><b>Choose your master resume</b><span>PDF or DOCX Â· Maximum 10 MB</span><input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy} onChange={e => { void uploadResume(e.target.files?.[0]); e.currentTarget.value = ""; }}/></label>
      <div className="resume-list-title">Your uploaded originals <span>{currentResumes.length}</span></div>
      {currentResumes.length === 0 ? <div className="resume-empty"><FileText size={22}/><span>No master resume uploaded yet.</span></div> : currentResumes.map(resume => <div className="uploaded-file" key={resume.id}><FileText size={19}/><div><b>{resume.file_name}</b><small>{(resume.file_size / 1024).toFixed(0)} KB Â· {new Date(resume.created_at).toLocaleDateString()}</small></div><button className="icon-button" onClick={() => void downloadResume(resume)} title="Download original"><Download size={16}/></button></div>)}
    </section>
    {!profileDraft && currentResumes.length > 0 && !extracting && <section className="resume-panel" style={{ gridColumn: "1 / -1" }}><h2>Resume Intelligence</h2><p className="muted small">Your master resume is uploaded. Start or retry candidate profile extraction when the AI provider is configured.</p><button className="button button-ghost" disabled={busy} onClick={() => void retryExtraction()}><RefreshCw size={16}/> Analyse latest resume</button></section>}
    {(profileDraft || extracting) && <section className="resume-panel" style={{ gridColumn: "1 / -1" }}>
      <div className="resume-panel-head"><div><span className="step-number">02</span><h2>AI candidate profile review</h2><p>Resume Intelligence extracts facts; you must verify and confirm them before they become your trusted profile.</p></div><Sparkles size={21}/></div>
      {extracting ? <p><Loader2 className="spin" size={16}/> Analysing your resume...</p> : <>
        {profileVerified ? <div className="generation-note"><Check size={16}/> Your candidate profile is confirmed. Upload a replacement resume to create a new extraction for review.</div> : <><textarea value={profileDraft} onChange={e => setProfileDraft(e.target.value)} rows={16} spellCheck={false} style={{ width: "100%", background: "#0b1324", color: "#eef3ff", border: "1px solid #34435f", borderRadius: 10, padding: 14, fontFamily: "monospace", fontSize: 12 }} aria-label="Edit extracted candidate profile JSON"/>
        <button className="button button-primary" disabled={busy || !profileResumeId} onClick={() => void confirmProfile()}><Check size={16}/> Confirm my candidate profile</button>
        <p className="muted small">Check your name, dates, education, work history and every skill. Remove anything inaccurate. Skills are separated into explicit, project-evidenced, learning/training and uncertain categories.</p></>}
      </>}
    </section>}
    <section className="resume-panel role-panel"><div className="resume-panel-head"><div><span className="step-number">02</span><h2>Select job roles</h2><p>Choose as many roles as you want. Each role becomes a separate resume target.</p></div><Sparkles size={21}/></div>
      <div className="role-search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search titles or categories e.g. SOC Analyst"/><button onClick={() => setQuery("")} aria-label="Clear search"><X size={15}/></button></div>
      <select className="role-category" value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c} value={c}>{c}</option>)}</select>
      <div className="selected-role-box"><div className="selected-role-head"><b>Selected roles</b><span>{selected.length} selected</span></div>{selectedRoles.length ? <div className="selected-role-chips">{selectedRoles.map(r => <button key={r.id} onClick={() => toggle(r.id)} title="Remove role">{r.title}<X size={12}/></button>)}</div> : <small>No roles selected yet.</small>}</div>
      {rolesUnavailable ? <div className="role-error"><Database size={18}/><div><b>Job-role database is not ready</b><p>Run <code>supabase/madhu_full_repair.sql</code> in Supabase SQL Editor. Then refresh this page.</p></div></div> : <div className="role-results">{Object.entries(grouped).map(([group, list]) => <div className="role-group" key={group}><h3>{group}</h3>{list.map(role => <label className="role-option" key={role.id}><input type="checkbox" checked={selected.includes(role.id)} onChange={() => toggle(role.id)}/><span className="fake-check"><Check size={12}/></span><span>{role.title}</span></label>)}</div>)}{!filtered.length && <div className="resume-empty">{roles.length ? "No matching role found. Try another keyword." : "No active roles found. Run the role catalogue migration."}</div>}</div>}
      <button className="button button-primary save-roles" disabled={busy || rolesUnavailable} onClick={() => void saveRoles()}>{busy ? <Loader2 className="spin" size={16}/> : <Check size={16}/>} Save selected roles</button>
    </section>
    <section className="resume-panel generated-panel"><div className="resume-panel-head"><div><span className="step-number">03</span><h2>Role-specific resumes</h2><p>One separate document per selected role, based only on verified information.</p></div><FileText size={21}/></div>
      {selectedRoles.length ? <div className="generation-list">{selectedRoles.map(role => <div className="generation-item" key={role.id}><div className="generation-icon"><FileText size={18}/></div><div><b>{role.title}</b><small>Role selected Â· Resume generation is not yet enabled</small></div><span className="status-pending">Not generated</span></div>)}</div> : <div className="resume-empty"><Sparkles size={23}/><span>Select roles above to see your resume targets here.</span></div>}
      <div className="generation-note"><Sparkles size={16}/><span><b>Resume generation status.</b> This release stores the original resume and role selections. Parsing, truthful AI tailoring and PDF/DOCX export still require a separate implementation.</span></div>
    </section>
    {(message || error) && <div className={`resume-feedback ${error ? "is-error" : ""}`} role="status">{error || message}</div>}
  </div>;
}

