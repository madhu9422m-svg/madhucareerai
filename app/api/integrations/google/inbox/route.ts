import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decryptRefreshToken, refreshGoogleAccessToken } from "@/lib/email/google";

export const dynamic = "force-dynamic";

type GmailHeader = { name?: string; value?: string };
type GmailMessage = {
  id?: string;
  threadId?: string;
  snippet?: string;
  internalDate?: string;
  labelIds?: string[];
  payload?: { headers?: GmailHeader[] };
};

function header(headers: GmailHeader[] | undefined, name: string) {
  return headers?.find(item => item.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

export async function GET(_request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data: connection, error } = await supabase
    .from("user_email_connections")
    .select("provider_email, refresh_token_encrypted, scopes")
    .eq("user_id", user.id)
    .eq("provider", "google")
    .maybeSingle();

  if (error || !connection) return NextResponse.json({ error: "Connect Gmail first." }, { status: 409 });
  if (!String(connection.scopes ?? "").includes("gmail.readonly")) {
    return NextResponse.json({ error: "Reconnect Gmail to grant the new read-only inbox permission." }, { status: 409 });
  }

  try {
    const accessToken = await refreshGoogleAccessToken(decryptRefreshToken(connection.refresh_token_encrypted));
    const listUrl = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
    listUrl.searchParams.set("labelIds", "INBOX");
    listUrl.searchParams.set("maxResults", "10");
    listUrl.searchParams.set("q", "newer_than:30d");

    const listResponse = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    const listData = await listResponse.json();
    if (!listResponse.ok) {
      return NextResponse.json({ error: listData.error?.message || "Could not read Gmail inbox." }, { status: listResponse.status });
    }

    const messages = (listData.messages ?? []) as Array<{ id: string }>;
    const details = await Promise.all(messages.slice(0, 10).map(async ({ id }) => {
      const detailUrl = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}`);
      detailUrl.searchParams.set("format", "metadata");
      ["From", "Subject", "Date"].forEach(name => detailUrl.searchParams.append("metadataHeaders", name));
      const response = await fetch(detailUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (!response.ok) return null;
      const message = await response.json() as GmailMessage;
      const headers = message.payload?.headers;
      return {
        id: message.id,
        threadId: message.threadId,
        from: header(headers, "From"),
        subject: header(headers, "Subject") || "(no subject)",
        date: header(headers, "Date"),
        snippet: message.snippet ?? "",
        unread: message.labelIds?.includes("UNREAD") ?? false,
      };
    }));

    return NextResponse.json({
      connectedEmail: connection.provider_email,
      messages: details.filter(Boolean),
      checkedAt: new Date().toISOString(),
      note: "Only the 10 most recent inbox message headers and snippets from the last 30 days are shown. Message bodies and attachments are not fetched.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gmail inbox access failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
