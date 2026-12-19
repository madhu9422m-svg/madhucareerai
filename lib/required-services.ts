export type ServiceCheck = { id: string; name: string; configured: boolean; detail: string };

function hasRealValue(name: string) {
  const value = process.env[name]?.trim();
  return Boolean(value && !/(PASTE_|GENERATE_|YOUR_|CHANGE_ME)/i.test(value));
}

export function getRequiredServiceChecks(): ServiceCheck[] {
  const aiReady = hasRealValue("AI_API_BASE_URL") && hasRealValue("AI_API_KEY") && hasRealValue("AI_MODEL");
  return [
    { id: "supabase", name: "Supabase server access", configured: hasRealValue("NEXT_PUBLIC_SUPABASE_URL") && (hasRealValue("SUPABASE_SERVICE_ROLE_KEY") || hasRealValue("SUPABASE_SECRET_KEY")), detail: "Database and private storage operations" },
    { id: "tavily", name: "Tavily Search API", configured: hasRealValue("TAVILY_API_KEY"), detail: "Discover public job listings and company career pages" },
    { id: "ai", name: "AI provider", configured: aiReady, detail: "Analyse job descriptions, match profiles and prepare application content" },
    { id: "cron", name: "Supabase Cron dispatcher", configured: hasRealValue("SUPABASE_AUTOMATION_SECRET") && hasRealValue("APP_URL"), detail: "Automation secrets are configured; verify the actual 15-minute Cron job in Supabase" },
  ];
}

export function assertSearchReady() {
  const missing = getRequiredServiceChecks().filter((item) => ["supabase", "tavily"].includes(item.id) && !item.configured);
  if (missing.length) throw new Error(`Job discovery is blocked. Configure: ${missing.map((item) => item.name).join(", ")}.`);
}

export function assertAutomationReady() {
  assertSearchReady();
  const ai = getRequiredServiceChecks().find((item) => item.id === "ai");
  if (ai && !ai.configured) throw new Error(`Automation is blocked. Configure: ${ai.name}.`);
}
