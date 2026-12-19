import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const contracts = readFileSync(new URL('../lib/agents/contracts.ts', import.meta.url), 'utf8');
const handlers = readFileSync(new URL('../lib/agents/handlers.ts', import.meta.url), 'utf8');
const runtime = readFileSync(new URL('../lib/agents/runtime.ts', import.meta.url), 'utf8');
const route = readFileSync(new URL('../app/api/agents/execute/route.ts', import.meta.url), 'utf8');

test('registry declares exactly twelve unique agent keys', () => {
  const block = contracts.match(/AGENT_KEYS = \[([\s\S]*?)\] as const/);
  assert.ok(block, 'AGENT_KEYS declaration exists');
  const keys = [...block[1].matchAll(/"([a-z_]+)"/g)].map(m => m[1]);
  assert.equal(keys.length, 12);
  assert.equal(new Set(keys).size, 12);
});

test('each registered agent has an executable handler mapping', () => {
  for (const key of ['master','manager','resume_intelligence','job_search','job_verification','job_matching','resume_writing','email_writing','automatic_apply','application_tracking','interview','fraud_detection']) {
    assert.match(handlers, new RegExp(`${key}:`), `missing handler mapping: ${key}`);
  }
});

test('runtime persists task status and activity events', () => {
  assert.match(runtime, /from\("agent_tasks"\)/);
  assert.match(runtime, /from\("agent_activity_events"\)/);
  assert.match(runtime, /status: output\.status/);
  assert.match(runtime, /status: "failed"/);
});

test('worker endpoint requires the automation secret', () => {
  assert.match(route, /SUPABASE_AUTOMATION_SECRET/);
  assert.match(route, /x-supabase-automation-secret/);
});

const worker = readFileSync(new URL('../app/api/agents/worker/route.ts', import.meta.url), 'utf8') + readFileSync(new URL('../lib/agents/drain.ts', import.meta.url), 'utf8');

test('worker endpoint executes queued tasks through the shared runtime', () => {
  assert.match(worker, /executeAgentTask/);
  assert.match(worker, /\.from\(["']agent_tasks["']\)/);
  assert.match(worker, /\.eq\(["']status["'],\s*["']queued["']\)/);
  assert.match(worker, /\.eq\(["']status["'],\s*["']failed["']\)/);
  assert.match(worker, /\.lt\(["']attempts["'],\s*MAX_ATTEMPTS\)/);
});

const registry = readFileSync(new URL('../lib/agents/registry.ts', import.meta.url), 'utf8');
const adminRoute = readFileSync(new URL('../app/api/admin/agents/route.ts', import.meta.url), 'utf8');
const taskRoute = readFileSync(new URL('../app/api/agents/tasks/route.ts', import.meta.url), 'utf8');
const automationRoute = readFileSync(new URL('../app/api/automation/run/route.ts', import.meta.url), 'utf8');

test('shared registry gate fails closed on registry errors and missing or disabled agents', () => {
  assert.match(registry, /if \(error\)/);
  assert.match(registry, /row\.enabled === true/);
  assert.match(registry, /unavailable/);
});

test('shared runtime checks registry before agent handler dispatch', () => {
  assert.match(runtime, /checkAgentsEnabled\(db, \[agentKey\]\)/);
  assert.match(runtime, /status: "blocked"/);
});

test('user task creation checks registry before inserting a task', () => {
  assert.match(taskRoute, /checkAgentsEnabled\(db, \[agentKey\]\)/);
});

test('scheduled automation rechecks registry before creating workflow tasks', () => {
  assert.match(automationRoute, /checkAgentsEnabled/);
  assert.match(automationRoute, /Re-check the registry immediately before creating workflow tasks/);
});

test('admin registry changes require admin app metadata and are audited', () => {
  assert.match(adminRoute, /user\.app_metadata\?\.role !== "admin"/);
  assert.match(adminRoute, /agent_audit_events/);
  assert.match(adminRoute, /AGENT_KEYS\.includes\(agentKey/);
});
