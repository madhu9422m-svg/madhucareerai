export const AGENT_KEYS = [
  "master", "manager", "resume_intelligence", "job_search", "job_verification",
  "job_matching", "resume_writing", "email_writing", "automatic_apply",
  "application_tracking", "interview", "fraud_detection",
] as const;

export type AgentKey = typeof AGENT_KEYS[number];
export type AgentStatus = "completed" | "needs_review" | "blocked" | "skipped";
export type AgentResult = {
  status: AgentStatus;
  summary: string;
  data: Record<string, unknown>;
  warnings?: string[];
};
export type AgentInput = {
  userId: string;
  taskId: string;
  taskType: string;
  input: Record<string, unknown>;
};
export type AgentHandler = (ctx: AgentInput) => Promise<AgentResult>;

export function asString(value: unknown, max = 4000): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function asStringArray(value: unknown, max = 30): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === "string").map(x => x.trim()).filter(Boolean).slice(0, max) : [];
}
export function result(status: AgentStatus, summary: string, data: Record<string, unknown> = {}, warnings: string[] = []): AgentResult {
  return { status, summary, data, ...(warnings.length ? { warnings } : {}) };
}
