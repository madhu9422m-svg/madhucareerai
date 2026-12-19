import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildRawMimeEmail, decryptRefreshToken, refreshGoogleAccessToken } from "@/lib/email/google";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await context.params;
  const { data: app, error: fetchError } = await supabase.from("applications")
    .select("id,user_id,status,resume_path,email_to,email_subject,email_body,job_id")
    .eq("id", id).eq("user_id", user.id).eq("status", "pending_approval").single();
  if (fetchError || !app) return NextResponse.json({ error: "Application not found or it is no longer awaiting approval." }, { status: 409 });
  if (!app.email_to || !emailPattern.test(app.email_to) || !app.email_subject?.trim() || !app.email_body?.trim()) {
    return NextResponse.json({ error: "This application needs a valid recruiter email, subject and message before approval." }, { status: 422 });
  }
  if (!app.resume_path || !app.resume_path.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: "A valid resume belonging to your account must be attached before sending." }, { status: 422 });
  }
  const fileName = app.resume_path.split("/").pop() || "resume.pdf";
  const isPdf = fileName.toLowerCase().endsWith(".pdf");
  const isDocx = fileName.toLowerCase().endsWith(".docx");
  if (!isPdf && !isDocx) return NextResponse.json({ error: "Only PDF and DOCX resume attachments are supported." }, { status: 422 });

  // Validate the sender and attachment before consuming the user's approval.
  const { data: connection, error: connectionError } = await supabase.from("user_email_connections")
    .select("provider_email,refresh_token_encrypted")
    .eq("user_id", user.id).eq("provider", "google").single();
  if (connectionError || !connection) return NextResponse.json({ error: "Connect your Gmail account before approving this email." }, { status: 409 });
  const { data: resume, error: resumeError } = await supabase.storage.from("career-resumes").download(app.resume_path);
  if (resumeError || !resume) return NextResponse.json({ error: "The selected resume attachment could not be downloaded from your private resume storage." }, { status: 422 });
  const file = Buffer.from(await resume.arrayBuffer());
  if (file.length > 10 * 1024 * 1024) return NextResponse.json({ error: "The resume attachment exceeds the 10 MB limit." }, { status: 422 });
  let accessToken: string;
  try {
    accessToken = await refreshGoogleAccessToken(decryptRefreshToken(connection.refresh_token_encrypted));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not authorize Gmail." }, { status: 409 });
  }

  // Claim approval exactly once; repeated clicks cannot send a second message.
  const now = new Date().toISOString();
  const { data: claimed, error: claimError } = await supabase.from("applications")
    .update({ status: "sending", approved_at: now, email_error: null })
    .eq("id", id).eq("user_id", user.id).eq("status", "pending_approval")
    .select("id").maybeSingle();
  if (claimError || !claimed) return NextResponse.json({ error: "This application has already been approved or is being processed." }, { status: 409 });
  const { error: approvalAuditError } = await supabase.from("activity_logs").insert({ user_id: user.id, application_id: id, action: "application_approved_email_sending", details: { recipient: app.email_to, resume_file: fileName } });
  if (approvalAuditError) {
    await supabase.from("applications").update({ status: "pending_approval", approved_at: null }).eq("id", id).eq("user_id", user.id).eq("status", "sending");
    return NextResponse.json({ error: "Could not record the approval audit event, so no email was sent." }, { status: 500 });
  }

  try {
    const mimeType = isPdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const raw = buildRawMimeEmail({ from: connection.provider_email, to: app.email_to, subject: app.email_subject, body: app.email_body, fileName, mimeType, file });
    const gmailResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw }), cache: "no-store",
    });
    const gmailResult = await gmailResponse.json();
    if (!gmailResponse.ok || !gmailResult.id) throw new Error(gmailResult.error?.message || "Gmail did not confirm the message was sent.");

    const sentAt = new Date().toISOString();
    const { error: updateError } = await supabase.from("applications").update({
      status: "email_sent", email_sent_at: sentAt, provider_message_id: gmailResult.id,
    }).eq("id", id).eq("user_id", user.id).eq("status", "sending");
    const { error: sentAuditError } = await supabase.from("activity_logs").insert({ user_id: user.id, application_id: id, action: "recruiter_email_sent", details: { provider: "gmail", provider_message_id: gmailResult.id, recipient: app.email_to, resume_file: fileName, sent_at: sentAt, database_status_update_failed: Boolean(updateError) } });
    if (updateError || sentAuditError) return NextResponse.json({ ok: true, sent: true, message: "Gmail confirmed the email. However, a database status or audit update failed. Do not send it again; check your Gmail Sent folder." }, { status: 202 });
    return NextResponse.json({ ok: true, sent: true, message: "Recruiter email sent with the selected resume attached.", application: { id, status: "email_sent", sent_at: sentAt } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email sending failed.";
    await supabase.from("applications").update({ status: "send_failed", email_error: message }).eq("id", id).eq("user_id", user.id).eq("status", "sending");
    await supabase.from("activity_logs").insert({ user_id: user.id, application_id: id, action: "recruiter_email_send_failed", details: { error: message } });
    return NextResponse.json({ error: message, status: "send_failed" }, { status: 502 });
  }
}
