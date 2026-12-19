import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid settings." }, { status: 400 });
  const input = body as Record<string, unknown>;
  const enabled = input.enabled === true;
  const countries = Array.isArray(input.selected_countries)
    ? input.selected_countries.filter((v): v is string => typeof v === "string" && v.trim().length > 0).slice(0, 30)
    : ["India"];
  const maxApps = Number.isInteger(input.max_applications_per_day) ? Number(input.max_applications_per_day) : 5;
  if (maxApps < 0 || maxApps > 50) return NextResponse.json({ error: "Daily application limit must be between 0 and 50." }, { status: 400 });
  const { error } = await supabase.from("user_automation_settings").upsert({
    user_id: user.id,
    enabled,
    autonomous_submission_enabled: false,
    selected_countries: countries.length ? countries : ["India"],
    remote_only: input.remote_only === true,
    max_applications_per_day: maxApps,
    consented_at: enabled ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, enabled });
}
