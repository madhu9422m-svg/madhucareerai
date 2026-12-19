import { assertSearchReady } from "@/lib/required-services";

export type JobLead = { title: string; url: string; content: string; source: string; discovered_at: string };

export async function discoverJobLeads(queries: string[]) {
  assertSearchReady();
  const results: JobLead[] = [];
  for (const query of [...new Set(queries)].slice(0, 6)) {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query, topic: "general", search_depth: "advanced", max_results: 8, include_answer: false }),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Tavily search failed (${response.status}).`);
    const data = await response.json();
    for (const item of data.results ?? []) {
      try {
        if (!item.url || !/^https?:$/.test(new URL(item.url).protocol)) continue;
        results.push({ title: item.title ?? "Untitled job lead", url: item.url, content: String(item.content ?? "").slice(0, 5000), source: new URL(item.url).hostname, discovered_at: new Date().toISOString() });
      } catch { /* Ignore malformed URLs. */ }
    }
  }
  return { configured: true, leads: [...new Map(results.map((item) => [item.url, item])).values()] };
}
