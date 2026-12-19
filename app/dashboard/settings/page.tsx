import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import GmailInbox from "./gmail-inbox";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ email_error?: string; email?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: connection } = await supabase
    .from("user_email_connections")
    .select("provider_email, connected_at, scopes")
    .eq("user_id", user.id)
    .eq("provider", "google")
    .maybeSingle();

  return (
    <main className="workspace-page">
      <header className="workspace-top">
        <Link href="/dashboard">← Dashboard</Link>
        <span>MADHU CAREER AI</span>
        <Link href="/dashboard/resumes">Resume & roles</Link>
      </header>
      <div className="workspace-heading">
        <small>ACCOUNT CONFIGURATION</small>
        <h1>Settings & connections</h1>
        <p>Manage your private email connection and review recruiter conversations.</p>
      </div>

      {params.email_error && <div className="resume-feedback is-error">Gmail connection error: {params.email_error}</div>}
      {params.email && <div className="resume-feedback">Gmail status: {params.email}</div>}

      <section className="workspace-card">
        <h2>Gmail connection</h2>
        <p>{connection ? `Connected as ${connection.provider_email}` : "Gmail is not connected."}</p>
        {connection ? (
          <>
            <div className="filter-chips">
              <span>Inbox reading enabled</span>
              <span>Approved sending enabled</span>
            </div>
            <form action="/api/integrations/google/disconnect" method="post" style={{ marginTop: 14 }}>
              <button className="button button-ghost" type="submit">Disconnect Gmail</button>
            </form>
            <p className="muted">Inbox sync reads recent message headers and snippets only. It does not read attachments or send replies automatically.</p>
            <GmailInbox />
          </>
        ) : (
          <>
            <a className="button button-primary" href="/api/integrations/google/connect">Connect Gmail</a>
            <p className="muted">
              Connect using Google's consent screen. The app requests Gmail read-only access for recruiter inbox previews
              and Gmail send access for messages you explicitly approve. Redirect URI:
              <code> http://localhost:3000/api/integrations/google/callback</code>
            </p>
          </>
        )}
      </section>

      <section className="workspace-card">
        <h2>AI provider</h2>
        <p>Configure OpenAI or another OpenAI-compatible provider in the server-side .env.local file. Never put API keys in browser code or chat messages.</p>
        <p className="muted">OpenAI default base URL: https://api.openai.com/v1. Set OPENAI_API_KEY and OPENAI_MODEL, or AI_API_BASE_URL, AI_API_KEY and AI_MODEL for a compatible provider.</p>
      </section>
      <section className="workspace-card">
        <h2>Job search</h2>
        <p>Job discovery requires a search provider such as Tavily. Worldwide discovery means searching supported public sources, not guaranteed access to every job portal. Portals may require their own approved APIs or user-assisted application steps.</p>
      </section>
    </main>
  );
}
