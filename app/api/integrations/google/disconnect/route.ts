import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decryptRefreshToken } from "@/lib/email/google";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data: connection } = await supabase.from("user_email_connections").select("refresh_token_encrypted").eq("user_id", user.id).eq("provider", "google").maybeSingle();
  if (connection?.refresh_token_encrypted) {
    try {
      const token = decryptRefreshToken(connection.refresh_token_encrypted);
      await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }), cache: "no-store" });
    } catch { /* Local credentials are still deleted below if remote revocation is unavailable. */ }
  }
  const { error } = await supabase.from("user_email_connections").delete().eq("user_id", user.id).eq("provider", "google");
  if (error) return NextResponse.json({ error: "Could not disconnect Gmail." }, { status: 500 });
  await supabase.from("activity_logs").insert({ user_id: user.id, action: "gmail_disconnected", details: { provider: "google" } });
  return NextResponse.redirect(new URL("/dashboard?email=disconnected", request.url), 303);
}
