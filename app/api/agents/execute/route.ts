import { NextRequest, NextResponse } from "next/server";
import { executeAgentTask } from "@/lib/agents/runtime";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  const secret = process.env.SUPABASE_AUTOMATION_SECRET;
  if (!secret || request.headers.get("x-supabase-automation-secret") !== secret) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (typeof body?.task_id !== "string") return NextResponse.json({ error: "task_id is required." }, { status: 400 });
  try { return NextResponse.json(await executeAgentTask(body.task_id)); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Execution failed." }, { status: 409 }); }
}
