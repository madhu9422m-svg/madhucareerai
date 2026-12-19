import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function providerConfig() {
  const usingOpenAI = Boolean(process.env.OPENAI_API_KEY);
  const apiKey = process.env.OPENAI_API_KEY || process.env.AI_API_KEY;
  const baseUrl = (usingOpenAI ? (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1") : (process.env.AI_API_BASE_URL || "")).replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL || process.env.AI_MODEL;
  return { apiKey, baseUrl, model };
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in to use MADHU AI Support." }, { status: 401 });

  let body: { message?: unknown; history?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "The chat request was not valid JSON." }, { status: 400 }); }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 2000) return NextResponse.json({ error: "Enter a message between 1 and 2,000 characters." }, { status: 400 });

  const { apiKey, baseUrl, model } = providerConfig();
  if (!apiKey || !baseUrl || !model || /^(PASTE_|YOUR_|GENERATE_|CHANGE_ME)/i.test(apiKey) || /^(YOUR_|CHANGE_ME)/i.test(model)) {
    return NextResponse.json({ error: "AI Support is not configured. Add OPENAI_API_KEY (or AI_API_KEY) and OPENAI_MODEL (or AI_MODEL) to .env.local, then restart the website. OpenAI API billing is separate from ChatGPT subscriptions." }, { status: 503 });
  }

  const history = Array.isArray(body.history) ? body.history.slice(-8).flatMap((item: any) => {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") return [];
    return [{ role: item.role, content: item.content.slice(0, 1200) }];
  }) : [];
  const system = "You are MADHU CAREER AI Support, a concise and careful product-help assistant. Help with this application's pages, resume upload, role selection, dashboard, job discovery setup, Gmail OAuth configuration, and troubleshooting. Do not claim an integration works unless the user supplied evidence. Never request passwords, OTPs, API keys, access tokens, or secret credentials. Never claim the platform can scrape or apply on every job portal; explain official API, permitted access, and user approval requirements. Applications and recruiter emails require explicit per-action user approval. Do not invent job vacancies or claim live searches were run. If the user asks about a current job search, direct them to the Job Discoveries page and explain that results depend on configured search providers.";
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, temperature: 0.3, max_tokens: 550, messages: [{ role: "system", content: system }, ...history, { role: "user", content: message }] }),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = payload?.error?.message || `AI provider returned HTTP ${response.status}.`;
      return NextResponse.json({ error: `AI provider error: ${String(detail).slice(0, 300)}` }, { status: 502 });
    }
    const reply = payload?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) return NextResponse.json({ error: "The AI provider returned an empty answer. Try again." }, { status: 502 });
    return NextResponse.json({ reply: reply.trim() });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown network error";
    return NextResponse.json({ error: `Could not reach the AI provider: ${detail.slice(0, 240)}` }, { status: 502 });
  }
}
