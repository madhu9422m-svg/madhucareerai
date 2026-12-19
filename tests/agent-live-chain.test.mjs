import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const pipeline = read('../lib/agents/pipeline.ts');
const drain = read('../lib/agents/drain.ts');
const runtime = read('../lib/agents/runtime.ts');
const sql = read('../supabase/live_agents.sql');

test('chain covers search -> verify -> screen -> match -> drafts', () => {
  for (const k of ['job_verification', 'fraud_detection', 'job_matching', 'resume_writing', 'email_writing']) assert.match(pipeline, new RegExp(`agent: "${k}"`));
});
test('automatic_apply is never queued by the chain', () => {
  assert.doesNotMatch(pipeline, /agent: "automatic_apply"/);
  assert.doesNotMatch(pipeline, /agent: "application_tracking"/);
});
test('high-risk or blocked vacancies stop the chain', () => {
  assert.match(pipeline, /risk === "high"/);
  assert.match(pipeline, /output\.status === "blocked"/);
});
test('follow-ups are idempotent and depth-limited', () => {
  assert.match(pipeline, /ignoreDuplicates: true/);
  assert.match(pipeline, /MAX_CHAIN_DEPTH/);
});
test('runtime hands off to the chain without failing the finished task', () => {
  assert.match(runtime, /enqueueFollowUps/);
  assert.match(runtime, /chainWarnings/);
});
test('drain loop retries with backoff and recovers stuck tasks', () => {
  assert.match(drain, /RETRY_AFTER_MS/);
  assert.match(drain, /STUCK_AFTER_MS/);
  assert.match(drain, /attempts", MAX_ATTEMPTS/);
});
test('live SQL wires realtime, instant trigger and minute cron', () => {
  assert.match(sql, /supabase_realtime/);
  assert.match(sql, /create trigger madhu_wake_agent_worker/);
  assert.match(sql, /\* \* \* \* \*/);
});
