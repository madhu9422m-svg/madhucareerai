import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { encryptRefreshToken, required } from "@/lib/email/google";

export async function GET(request: NextRequest) {
  const appUrl = process.env.APP_URL || request.nextUrl.origin;
  const cookieStore = await cookies();
  const storedState = cookieStore.get("google_oauth_state")?.value;
  const [expectedState, expectedUserId] = storedState?.split(".") ?? [];
  const state = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const oauthError = request.nextUrl.searchParams.get("error");
  cookieStore.delete("google_oauth_state");
  if (oauthError) return NextResponse.redirect(new URL(`/dashboard?email_error=${encodeURIComponent(oauthError)}`, appUrl));
  if (!code || !state || !expectedState || state !== expectedState) return NextResponse.redirect(new URL("/dashboard?email_error=invalid_oauth_state", appUrl));

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", appUrl));
  if (expectedUserId !== user.id) return NextResponse.redirect(new URL("/dashboard?email_error=oauth_user_changed", appUrl));

  const missingConfig = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI", "EMAIL_TOKEN_ENCRYPTION_KEY"].filter(name => !process.env[name]);
  if (missingConfig.length) return NextResponse.redirect(new URL(`/dashboard/settings?email_error=${encodeURIComponent(`Missing OAuth configuration: ${missingConfig.join(", ")}`)}`, appUrl));

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: required("GOOGLE_CLIENT_ID"),
      client_secret: required("GOOGLE_CLIENT_SECRET"),
      redirect_uri: required("GOOGLE_REDIRECT_URI"),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || !tokenData.refresh_token) return NextResponse.redirect(new URL("/dashboard?email_error=refresh_token_missing_reconnect_with_consent", appUrl));

  const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }, cache: "no-store",
  });
  const profile = await profileResponse.json();
  if (!profileResponse.ok || !profile.email) return NextResponse.redirect(new URL("/dashboard?email_error=google_profile_failed", appUrl));

  const { error } = await supabase.from("user_email_connections").upsert({
    user_id: user.id,
    provider: "google",
    provider_email: profile.email,
    refresh_token_encrypted: encryptRefreshToken(tokenData.refresh_token),
    scopes: tokenData.scope ?? "openid email https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send",
    connected_at: new Date().toISOString(),
  }, { onConflict: "user_id,provider" });
  if (error) return NextResponse.redirect(new URL("/dashboard?email_error=connection_save_failed", appUrl));
  return NextResponse.redirect(new URL("/dashboard?email=connected", appUrl));
}
