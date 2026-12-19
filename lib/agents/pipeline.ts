import "server-only";
import { createHash } from "node:crypto";
import type { AgentKey, AgentResult } from "./contracts";
import { asString, asStringArray } from "./contracts";

/**
 * Automatic agent chaining. When one agent finishes, this decides which agents
 * run next and queues them. Every step is idempotent (unique user/agent/key),
 * so re-running a cycle never duplicates work.
 *
 * Chain:  job_search -> job_verification -> fraud_detection -> job_matching
 *         -> (resume_writing + email_writing drafts)
 *
 * Deliberately NOT chained: automatic_apply. Submitting an application stays
 * behind the candidate's explicit approval in the Approval centre.
 */

const MAX_LEADS_PER_CYCLE = 10;
const MAX_CHAIN_DEPTH = 6;
const MIN_MATCH_SCORE_FOR_DRAFTS = 50;

type Db = any;
type FollowUpTask = { user_id: string; agent_key: AgentKey; input: Record<string, unknown> };

const keyOf = (value: string) => createHash("sha1").update(value).digest("hex").slice(0, 16);

async function enqueue(
  db: Db,
  rows: Array<{ userId: string; agent: AgentKey; type: string; key: string; input: Record<string, unknown> }>,
) {
  if (!rows.length) return 0;
  const { data, error } = await db
    .from("agent_tasks")
    .upsert(
      rows.map((r) => ({
        user_id: r.userId,
        agent_key: r.agent,
        task_type: r.type,
        status: "queued",
        input_json: r.input,
        idempotency_key: r.key,
      })),
      { onConflict: "user_id,agent_key,idempotency_key", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw new Error(`Could not queue follow-up agent tasks: ${error.message}`);
  return data?.length ?? 0;
}

async function loadCandidate(db: Db, userId: string) {
  const { data } = await db
    .from("candidate_profiles")
    .select("profile_json,confirmed_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data?.confirmed_at) return null;
  const profile = (data.profile_json ?? {}) as Record<string, any>;
  const skills = [
    ...asStringArray(profile.skills?.explicitly_listed, 100),
    ...asStringArray(profile.skills?.project_evidenced, 100),
  ];
  const name = asString(profile.personal?.full_name) || asString(profile.personal_information?.full_name);
  return { profile, skills: [...new Set(skills)], name };
}

/** Queue job_verification for discovered leads (used by the cron discovery run). */
export async function enqueueVerification(
  db: Db,
  userId: string,
  jobs: Array<{ url: string; title?: string; description?: string; company?: string; job_id?: string }>,
) {
  const rows = jobs.slice(0, MAX_LEADS_PER_CYCLE).map((job) => ({
    userId,
    agent: "job_verification" as AgentKey,
    type: "verify_vacancy",
    key: `verify:${keyOf(job.url)}`,
    input: {
      url: job.url,
      title: job.title ?? "",
      description: (job.description ?? "").slice(0, 4000),
      company: job.company ?? "",
      job_id: job.job_id ?? null,
      chain_depth: 1,
    },
  }));
  return enqueue(db, rows);
}

export async function enqueueFollowUps(db: Db, task: FollowUpTask, output: AgentResult): Promise<number> {
  const input = task.input ?? {};
  const depth = Number(input.chain_depth ?? 0);
  if (depth >= MAX_CHAIN_DEPTH) return 0;
  const userId = task.user_id;

  const carry = {
    url: asString(input.url, 2048),
    title: asString(input.title, 300),
    description: asString(input.description, 4000),
    company: asString(input.company, 200),
    job_id: typeof input.job_id === "string" ? input.job_id : null,
    chain_depth: depth + 1,
  };

  switch (task.agent_key) {
    case "job_search": {
      const leads = Array.isArray(output.data.leads) ? (output.data.leads as any[]) : [];
      return enqueueVerification(
        db,
        userId,
        leads
          .filter((l) => l && typeof l.url === "string")
          .map((l) => ({ url: l.url, title: l.title, description: l.content })),
      );
    }

    case "job_verification": {
      if (output.status === "blocked" || !carry.url) return 0;
      return enqueue(db, [
        { userId, agent: "fraud_detection", type: "screen_vacancy", key: `fraud:${keyOf(carry.url)}`, input: carry },
      ]);
    }

    case "fraud_detection": {
      if (output.status === "blocked" || output.data.risk === "high" || !carry.url) return 0;
      const candidate = await loadCandidate(db, userId);
      if (!candidate || !candidate.skills.length) return 0;
      return enqueue(db, [
        {
          userId,
          agent: "job_matching",
          type: "score_vacancy",
          key: `match:${keyOf(carry.url)}`,
          input: {
            ...carry,
            profile: { verified_skills: candidate.skills },
            job: { title: carry.title, description: carry.description, requirements: "" },
          },
        },
      ]);
    }

    case "job_matching": {
      const score = Number(output.data.score ?? 0);
      if (output.status !== "completed" || score < MIN_MATCH_SCORE_FOR_DRAFTS || !carry.url) return 0;
      const candidate = await loadCandidate(db, userId);
      if (!candidate) return 0;
      const company = carry.company || (() => { try { return new URL(carry.url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
      return enqueue(db, [
        {
          userId,
          agent: "resume_writing",
          type: "tailor_resume_draft",
          key: `resume:${keyOf(carry.url)}`,
          input: { ...carry, confirmed_profile: candidate.profile, job_description: carry.description || carry.title },
        },
        {
          userId,
          agent: "email_writing",
          type: "draft_recruiter_email",
          key: `email:${keyOf(carry.url)}`,
          input: { ...carry, company, role: carry.title || "the advertised role", candidate_name: candidate.name },
        },
      ]);
    }

    default:
      return 0;
  }
}
