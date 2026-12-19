import type { AgentHandler, AgentKey } from "./contracts";
import { asString, asStringArray, result } from "./contracts";
import { discoverJobLeads } from "@/lib/job-search";

const master: AgentHandler = async ({ input }) => {
  const objective = asString(input.objective) || "Run the candidate's approved career workflow";
  return result("completed", "Master Agent reviewed the objective and produced a policy-safe execution plan.", {
    objective,
    rules: ["Use only this candidate's confirmed profile", "Do not invent candidate or vacancy facts", "Do not submit applications without explicit approval", "Escalate suspicious vacancies"],
    next_agents: ["manager"],
  });
};

const manager: AgentHandler = async ({ input }) => {
  const requested = asStringArray(input.requested_agents);
  const allowed = ["resume_intelligence", "job_search", "job_verification", "fraud_detection", "job_matching", "resume_writing", "email_writing", "automatic_apply", "application_tracking", "interview"];
  const plan = (requested.length ? requested : ["job_search", "job_verification", "fraud_detection", "job_matching"]).filter(k => allowed.includes(k));
  return result("completed", "Manager Agent validated and ordered the requested workflow.", {
    execution_order: plan,
    dependency_rules: { job_verification: ["job_search"], fraud_detection: ["job_verification"], job_matching: ["job_verification", "fraud_detection"], resume_writing: ["job_matching"], email_writing: ["job_matching"], automatic_apply: ["resume_writing", "email_writing", "explicit_approval"], application_tracking: ["automatic_apply"], interview: ["application_tracking"] },
    rejected_agents: requested.filter(k => !allowed.includes(k)),
    retry_policy: { max_attempts: 3, retry_only_transient_failures: true, never_retry_blocked_or_needs_review: true },
  });
};

const resumeIntelligence: AgentHandler = async ({ input }) => {
  const extracted = input.extracted_profile && typeof input.extracted_profile === "object" ? input.extracted_profile as Record<string, unknown> : null;
  if (!extracted) return result("needs_review", "No extracted resume profile was supplied. Upload a PDF/DOCX resume and run resume extraction first.", { required_input: ["extracted_profile"] });
  const missing = ["full_name", "education", "experience"].filter(k => !asString(extracted[k]));
  return result("needs_review", "Resume facts were received and must be reviewed by the candidate before being treated as verified.", {
    extracted_profile: extracted,
    missing_fields: missing,
    skill_evidence_required: true,
    confirmation_required: true,
  });
};

const jobSearch: AgentHandler = async ({ input }) => {
  const roles = asStringArray(input.roles, 10);
  const countries = asStringArray(input.countries, 20);
  if (!roles.length) return result("blocked", "Select at least one job role before discovery.", { required_input: ["roles"] });
  if (!process.env.TAVILY_API_KEY) return result("blocked", "Job discovery is not configured: TAVILY_API_KEY is missing.", { roles, countries });
  const region = countries.length ? countries.join(" ") : "worldwide";
  const discovery = await discoverJobLeads(roles.slice(0, 5).map(role => `${role} jobs ${region} official careers remote`));
  return result("completed", `Discovered ${discovery.leads.length} job leads. Leads are unverified until Agent 05 checks them.`, { leads: discovery.leads, total: discovery.leads.length });
};

const jobVerification: AgentHandler = async ({ input }) => {
  const url = asString(input.url, 2048);
  if (!url) return result("blocked", "A job URL is required for verification.", { required_input: ["url"] });
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return result("blocked", "Only HTTPS job URLs are eligible for further review.", { url, verification: "rejected_non_https" });
    if (parsed.username || parsed.password || !parsed.hostname.includes(".")) return result("blocked", "The supplied URL is malformed or contains embedded credentials.", { url });
    return result("needs_review", "URL format passed basic validation, but employer ownership and vacancy availability have not yet been independently confirmed.", { url, hostname: parsed.hostname, checks: { https: true, credentials_absent: true, employer_verified: false, vacancy_open: false } });
  } catch { return result("blocked", "The supplied job URL is invalid.", { url }); }
};

const fraudDetection: AgentHandler = async ({ input }) => {
  const text = [asString(input.description), asString(input.recruiter_message), asString(input.url)].join(" ").toLowerCase();
  const flags: string[] = [];
  if (/registration fee|processing fee|pay.*(job|interview)|security deposit|training fee/.test(text)) flags.push("Requests payment as a condition of recruitment");
  if (/whatsapp\.com|t\.me\//.test(text)) flags.push("Recruitment communication relies on a messaging link; verify identity independently");
  if (/guaranteed job|100% placement|instant offer/.test(text)) flags.push("Unrealistic hiring promise");
  if (/passport|bank password|otp|upi pin/.test(text)) flags.push("Requests highly sensitive credentials or information");
  const risk = flags.some(f => /payment|credentials/.test(f)) ? "high" : flags.length ? "medium" : "unknown";
  return result(risk === "high" ? "blocked" : flags.length ? "needs_review" : "needs_review", flags.length ? "Potential recruitment risk indicators were found. Do not apply until independently checked." : "No simple keyword indicator was detected; this is not proof that the vacancy is legitimate.", { risk, flags, automated_check_limit: "Heuristic screening cannot certify an employer as genuine." });
};

const jobMatching: AgentHandler = async ({ input }) => {
  const profile = input.profile && typeof input.profile === "object" ? input.profile as Record<string, unknown> : {};
  const job = input.job && typeof input.job === "object" ? input.job as Record<string, unknown> : {};
  const skills = asStringArray(profile.verified_skills, 100).map(s => s.toLowerCase());
  const jobText = [asString(job.title), asString(job.description), asString(job.requirements)].join(" ").toLowerCase();
  if (!Object.keys(job).length || !Object.keys(profile).length) return result("blocked", "A confirmed candidate profile and a verified job record are required.", { required_input: ["profile", "job"] });
  const matched = skills.filter(skill => jobText.includes(skill));
  const score = skills.length ? Math.round((matched.length / skills.length) * 100) : 0;
  return result("completed", "Calculated an explainable baseline skill-overlap score. Review experience, salary and location separately before ranking.", { score, matched_skills: matched, verified_skills_considered: skills.length, score_method: "matched verified skills / all verified candidate skills", limitations: ["This is not a complete suitability score", "No salary or experience facts are inferred"] });
};

const resumeWriting: AgentHandler = async ({ input }) => {
  if (!input.confirmed_profile || !input.job_description) return result("blocked", "A confirmed candidate profile and target job description are required.", { required_input: ["confirmed_profile", "job_description"] });
  return result("needs_review", "Resume tailoring request is validated. Connect and configure the AI document-generation service before producing a downloadable resume.", { source_profile: "confirmed_profile", target_job_present: true, preserve_master_resume: true, fabricated_claims_allowed: false });
};

const emailWriting: AgentHandler = async ({ input }) => {
  const company = asString(input.company), role = asString(input.role), recipient = asString(input.recipient);
  if (!company || !role) return result("blocked", "Company and role are required to draft a recruiter email.", { required_input: ["company", "role"] });
  const candidate = asString(input.candidate_name) || "[Your name]";
  const body = `Subject: Application for ${role} at ${company}\n\nDear Hiring Team,\n\nI am writing to express my interest in the ${role} opportunity at ${company}. I would welcome the opportunity to discuss how my verified experience and skills align with the role.\n\nPlease find my tailored resume attached for your consideration.\n\nRegards,\n${candidate}`;
  return result("completed", "Created an editable recruiter email draft. It has not been sent.", { recipient: recipient || null, subject: `Application for ${role} at ${company}`, body, sent: false, attachment_required: true });
};

const automaticApply: AgentHandler = async ({ input }) => {
  if (input.explicit_approval !== true) return result("blocked", "Application submission requires the candidate's explicit approval for this specific vacancy.", { submitted: false, required_input: ["explicit_approval"] });
  return result("blocked", "No verified application-portal connector is configured. No application was submitted.", { submitted: false, approval_received: true, connector_required: true });
};

const applicationTracking: AgentHandler = async ({ input }) => {
  const status = asString(input.application_status) || "draft";
  const allowed = ["draft", "approved", "submitted", "confirmation_received", "interview", "rejected", "withdrawn", "offer", "failed"];
  if (!allowed.includes(status)) return result("blocked", "Unsupported application status.", { allowed_statuses: allowed });
  if (status === "submitted" && input.submission_reference == null) return result("needs_review", "A submission reference or verified confirmation is required before marking an application submitted.", { status: "draft", requested_status: status });
  return result("completed", "Application status event validated. Persist this event to the application tracker.", { status, submission_reference: input.submission_reference ?? null, event_time: new Date().toISOString() });
};

const interview: AgentHandler = async ({ input }) => {
  const role = asString(input.role);
  if (!role) return result("blocked", "A target role is required for interview preparation.", { required_input: ["role"] });
  return result("completed", "Generated a starter interview practice set. Candidate answers must be based on real experience.", { role, questions: ["Walk me through your background and how it relates to this role.", "Describe a technical problem you personally solved.", "How do you investigate an unfamiliar issue?", "Tell me about a time you made a mistake and corrected it.", "What would you do in your first 30 days in this role?"], answer_rule: "Use only the candidate's actual experience; do not invent projects or achievements." });
};

export const agentHandlers: Record<AgentKey, AgentHandler> = {
  master, manager, resume_intelligence: resumeIntelligence, job_search: jobSearch,
  job_verification: jobVerification, job_matching: jobMatching, resume_writing: resumeWriting,
  email_writing: emailWriting, automatic_apply: automaticApply,
  application_tracking: applicationTracking, interview, fraud_detection: fraudDetection,
};
