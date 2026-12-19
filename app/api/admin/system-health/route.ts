import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRequiredServiceChecks } from "@/lib/required-services";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (user.app_metadata?.role !== "admin") return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  const checks = getRequiredServiceChecks();
  return NextResponse.json({ ready: checks.every((item) => item.configured), checks });
}
