// Supabase Edge Function: scheduled dispatcher for MADHU CAREER AI.
// Supabase Cron invokes this every 15 minutes; no n8n dependency.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const appUrl = Deno.env.get("MADHU_APP_URL")?.replace(/\/$/, "");
  const automationSecret = Deno.env.get("SUPABASE_AUTOMATION_SECRET");
  if (!appUrl || !automationSecret) {
    return Response.json({ error: "MADHU_APP_URL or SUPABASE_AUTOMATION_SECRET is not configured." }, { status: 500 });
  }
  try {
    const response = await fetch(`${appUrl}/api/automation/run`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-supabase-automation-secret": automationSecret },
      body: JSON.stringify({ source: "supabase-cron", triggered_at: new Date().toISOString() }),
    });
    const body = await response.text();
    if (!response.ok) return new Response(body, { status: response.status, headers: { "content-type": response.headers.get("content-type") ?? "application/json" } });
    const workerResponse = await fetch(`${appUrl}/api/agents/worker`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-supabase-automation-secret": automationSecret },
      body: JSON.stringify({ source: "supabase-cron-worker", triggered_at: new Date().toISOString() }),
    });
    const workerBody = await workerResponse.text();
    return Response.json({ discovery: JSON.parse(body), agent_worker: { status: workerResponse.status, result: (() => { try { return JSON.parse(workerBody); } catch { return workerBody; } })() } }, { status: workerResponse.ok ? 200 : 207 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Automation dispatcher failed." }, { status: 502 });
  }
});
