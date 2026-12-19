# MADHU CAREER AI — Executable Agent Runtime

## Included in this patch
- Twelve typed agent keys and twelve separate executable handlers.
- Shared input/output contract in `lib/agents/contracts.ts`.
- Handler implementations in `lib/agents/handlers.ts`.
- Supabase task execution, status persistence and activity events in `lib/agents/runtime.ts`.
- Authenticated task creation endpoint: `POST /api/agents/tasks`.
- Secret-protected worker endpoint: `POST /api/agents/execute` with `{ "task_id": "..." }`.
- Repeatable database setup: `supabase/agent_execution_runtime.sql`.
- Contract tests: `npm test`.

## Task creation example

```http
POST /api/agents/tasks
Content-Type: application/json

{
  "agent_key": "interview",
  "task_type": "prepare_interview",
  "input": { "role": "SOC Analyst" }
}
```

The endpoint creates a queued task for the signed-in user. A trusted worker then posts its task ID to `/api/agents/execute` using the `x-supabase-automation-secret` header. The user can read only their own tasks and activity; agent configuration remains admin-controlled.

## Current capability boundaries

| Agent | Implemented behavior | External dependency / limitation |
|---|---|---|
| Master | Objective review and safety execution plan | Manager workflow integration is still a separate orchestration step |
| Manager | Validates and orders a workflow plan | Does not yet enqueue a full dependency graph automatically |
| Resume Intelligence | Validates extracted profile and requests confirmation | Existing PDF/DOCX extraction route must supply extracted profile |
| Job Search | Calls existing job discovery provider | Requires `TAVILY_API_KEY` and configured search provider |
| Job Verification | HTTPS/URL sanity checks | Employer identity and live vacancy status still need independent source verification |
| Job Matching | Explainable verified-skill overlap score | Full salary/experience/location scoring requires normalized candidate/job fields |
| Resume Writing | Validates required inputs and gates document creation | PDF/DOCX generation integration is not included in this patch |
| Email Writing | Produces editable draft; never sends | Gmail OAuth/send integration and candidate approval required |
| Automatic Apply | Enforces explicit approval gate | Deliberately blocked until a supported, authorized portal connector is installed |
| Application Tracking | Validates status transitions and confirmation reference | Persisting to the existing application schema requires mapping to that schema |
| Interview | Produces starter practice questions | AI-generated company/JD-specific coaching is a later integration |
| Fraud Detection | Flags common scam indicators | Heuristic only; absence of flags is not proof of legitimacy |

## Safety and deployment notes
- No application is submitted by this patch.
- No email is sent by this patch.
- Do not expose the service-role key in browser code.
- Run the SQL in Supabase SQL Editor after the agent registry migration.
- Configure `SUPABASE_AUTOMATION_SECRET`, Supabase URL/service role credentials, and `TAVILY_API_KEY` on the server/hosting environment as applicable.
- The worker endpoint is a single-task execution endpoint. A durable queue poller/cron dispatcher and retry/backoff policy must be configured before claiming continuous processing.
- Admin role must be assigned through trusted server-side `app_metadata`; never through public signup metadata.

## Queue polling
The Supabase Edge Function now calls the existing discovery endpoint and then `/api/agents/worker`. The worker processes up to five queued tasks or failed tasks with fewer than three attempts per invocation. This is scheduled polling, not an always-running process. For near-real-time execution, deploy a persistent worker or configure a more frequent trusted scheduler within the hosting limits.
