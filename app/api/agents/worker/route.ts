import { NextRequest, NextResponse } from "next/server";
import { drainQueue } from "@/lib/agents/drain";

export const runtime = "nodejs";
export const maxDuration = 60;

// Called by (1) the Supabase database trigger the moment a task is queued,
// (2) the every-minute Supabase cron, and (3) the discovery dispatcher.
// drainQueue runs queued/failed tasks (attempts < 3) and follows the agent
// chain until the queue is empty or the time budget is used.
export async function POST(request: NextRequest) {
  const expectedSecret = process.env.SUPABASE_AUTOMATION_SECRET;
  const suppliedSecret = request.headers.get("x-supabase-automation-secret");
  if (!expectedSecret || suppliedSecret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized automation request." }, { status: 401 });
  }
  try {
    const summary = await drainQueue({ budgetMs: 45_000 });
    return NextResponse.json({ ok: true, ...summary });
  } catch (cause) {
    return NextResponse.json({ error: cause instanceof Error ? cause.message : "Agent worker failed." }, { status: 503 });
  }
}
