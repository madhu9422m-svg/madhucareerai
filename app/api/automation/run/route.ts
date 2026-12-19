
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { discoverJobLeads } from "@/lib/job-search";
import { analyseJobLeads } from "@/lib/ai";
import { assertAutomationReady } from "@/lib/required-services";
import { checkAgentsEnabled } from "@/lib/agents/registry";
import { enqueueVerification } from "@/lib/agents/pipeline";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const secret = process.env.SUPABASE_AUTOMATION_SECRET;

  if (!secret || request.headers.get("x-supabase-automation-secret") !== secret) {
    return NextResponse.json(
      { error: "Unauthorized automation request." },
      { status: 401 }
    );
  }

  try {
    assertAutomationReady();

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !serviceKey) {
      throw new Error("Supabase server credentials are missing.");
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // Check which agents are enabled by Admin.
    const { data: agentRows, error: agentError } = await supabase
      .from("agent_registry")
      .select("agent_key,enabled");

    if (agentError) {
      throw new Error(
        "The agent registry is unavailable. Check the Supabase agent registry setup."
      );
    }

    const enabledAgents = new Set(
      (agentRows ?? [])
        .filter((agent: any) => agent.enabled)
        .map((agent: any) => agent.agent_key)
    );

    if (
      !["master", "manager", "job_search", "job_matching"].every(
        (key) => enabledAgents.has(key)
      )
    ) {
      return NextResponse.json({
        ok: true,
        users_processed: 0,
        message: "A required automation agent is disabled in Admin.",
      });
    }

    // Load users who have explicitly enabled automated job discovery.
    const { data: settings, error: settingsError } = await supabase
      .from("user_automation_settings")
      .select(
        "user_id,selected_countries,remote_only,minimum_salary,salary_currency,max_applications_per_day,last_run_at"
      )
      .eq("enabled", true)
      .order("last_run_at", {
        ascending: true,
        nullsFirst: true,
      })
      .limit(5);

    if (settingsError) {
      throw new Error(
        `Could not load opted-in users: ${settingsError.message}`
      );
    }

    if (!settings?.length) {
      return NextResponse.json({
        ok: true,
        users_processed: 0,
        message: "No users have enabled autonomous job search.",
      });
    }

    const results: Array<Record<string, unknown>> = [];

    for (const setting of settings) {
      const userId = setting.user_id as string;

      // Keep one idempotency key for the complete user workflow.
      const tick = new Date();
      tick.setUTCMinutes(
        Math.floor(tick.getUTCMinutes() / 15) * 15,
        0,
        0
      );

      const idempotencyKey = `discovery-${tick.toISOString()}`;

      try {
        // Verify that the candidate has reviewed and confirmed their profile.
        const {
          data: confirmedProfile,
          error: profileError,
        } = await supabase
          .from("candidate_profiles")
          .select("user_id,confirmed_at")
          .eq("user_id", userId)
          .maybeSingle();

        if (profileError) {
          throw new Error(
            `Could not verify candidate profile: ${profileError.message}`
          );
        }

        if (!confirmedProfile || !confirmedProfile.confirmed_at) {
          results.push({
            user_id: userId,
            status: "skipped",
            reason:
              "Candidate must upload, review and confirm their resume profile before job discovery.",
          });

          continue;
        }

        // Read the user's selected job roles.
        const {
          data: selected,
          error: rolesError,
        } = await supabase
          .from("user_selected_roles")
          .select("job_roles(title)")
          .eq("user_id", userId);

        if (rolesError) {
          throw new Error(
            `Could not load selected job roles: ${rolesError.message}`
          );
        }

        const roles = (selected ?? [])
          .map((row: any) => row.job_roles?.title)
          .filter(
            (value: unknown): value is string =>
              typeof value === "string"
          );

        if (!roles.length) {
          results.push({
            user_id: userId,
            status: "skipped",
            reason: "No job roles have been selected.",
          });

          continue;
        }

        // Re-check the registry immediately before creating workflow tasks.
        const registryGate = await checkAgentsEnabled(supabase, ["master", "manager", "job_search", "job_matching"]);
        if (!registryGate.ok) {
          results.push({ user_id: userId, status: "skipped", reason: registryGate.reason });
          continue;
        }

        // Create the four orchestration task records.
        const orchestrationTasks = [
          {
            user_id: userId,
            agent_key: "master",
            task_type: "automation_supervision",
            status: "running",
            idempotency_key: idempotencyKey,
          },
          {
            user_id: userId,
            agent_key: "manager",
            task_type: "job_discovery_cycle",
            status: "running",
            idempotency_key: idempotencyKey,
          },
          {
            user_id: userId,
            agent_key: "job_search",
            task_type: "discover_vacancies",
            status: "running",
            idempotency_key: idempotencyKey,
          },
          {
            user_id: userId,
            agent_key: "job_matching",
            task_type: "analyse_and_match_jobs",
            status: "queued",
            idempotency_key: idempotencyKey,
          },
        ];

        const { error: taskStartError } = await supabase
          .from("agent_tasks")
          .upsert(orchestrationTasks, {
            onConflict: "user_id,agent_key,idempotency_key",
            ignoreDuplicates: true,
          });

        if (taskStartError) {
          throw new Error(
            `Could not create agent tasks: ${taskStartError.message}`
          );
        }

        // Prepare search queries.
        const countries = Array.isArray(setting.selected_countries)
          ? setting.selected_countries.filter(
              (value: unknown) => typeof value === "string"
            )
          : ["India"];

        const queries = roles
          .slice(0, 4)
          .map(
            (role) =>
              `${role} jobs hiring ${countries.join(" ")} official careers remote`
          );

        // Execute job discovery.
        const discovery = await discoverJobLeads(queries);

        // Analyse discovered job leads.
        const analysed = await analyseJobLeads(
          discovery.leads,
          roles
        );

        const byUrl = new Map(
          discovery.leads.map((lead) => [lead.url, lead])
        );

        // Keep only jobs that correspond to discovered source URLs.
        const validRows: Array<{
          company: string;
          title: string;
          location: string;
          work_mode: string;
          salary_label: string;
          experience_label: string;
          source: string;
          source_url: string;
          description: string;
          match_score: number | null;
          status: string;
        }> = analysed.flatMap((job: any) => {
          if (
            !job ||
            typeof job.url !== "string" ||
            !byUrl.has(job.url)
          ) {
            return [];
          }

          const lead = byUrl.get(job.url)!;

          return [
            {
              company:
                typeof job.company === "string"
                  ? job.company
                  : "Needs verification",

              title:
                typeof job.title === "string"
                  ? job.title
                  : lead.title,

              location:
                typeof job.location === "string"
                  ? job.location
                  : "Needs verification",

              work_mode:
                typeof job.work_mode === "string"
                  ? job.work_mode
                  : "unknown",

              salary_label:
                typeof job.salary_label === "string"
                  ? job.salary_label
                  : "Not disclosed",

              experience_label:
                typeof job.experience_label === "string"
                  ? job.experience_label
                  : "Needs verification",

              source: lead.source,
              source_url: lead.url,

              description: [
                lead.content,
                typeof job.summary === "string"
                  ? job.summary
                  : "",
                `Verification: ${String(
                  job.verification_notes ?? "Not verified"
                )}`,
              ].join("\n\n"),

              match_score: Number.isFinite(
                Number(job.relevance_score)
              )
                ? Math.max(
                    0,
                    Math.min(
                      100,
                      Math.round(Number(job.relevance_score))
                    )
                  )
                : null,

              status: "unverified",
            },
          ];
        });

        // Save discovered jobs.
        if (validRows.length) {
          const { error: upsertError } = await supabase
            .from("jobs")
            .upsert(validRows, {
              onConflict: "source_url",
              ignoreDuplicates: true,
            });

          if (upsertError) {
            throw new Error(
              `Could not save discovered jobs: ${upsertError.message}`
            );
          }
        }

        // Retrieve saved job IDs.
        const urls = validRows.map((row) => row.source_url);

        const {
          data: savedJobs,
          error: jobsError,
        } = urls.length
          ? await supabase
              .from("jobs")
              .select("id,source_url")
              .in("source_url", urls)
          : { data: [], error: null };

        if (jobsError) {
          throw new Error(
            `Could not retrieve saved jobs: ${jobsError.message}`
          );
        }

        const jobIdByUrl = new Map(
          (savedJobs ?? []).map((row: any) => [
            row.source_url,
            row.id,
          ])
        );

        // Save candidate-specific job matches.
        const matches = analysed.flatMap((job: any) => {
          const jobId =
            typeof job?.url === "string"
              ? jobIdByUrl.get(job.url)
              : null;

          if (!jobId) {
            return [];
          }

          return [
            {
              user_id: userId,
              job_id: jobId,

              matched_role:
                typeof job.matched_role === "string" &&
                roles.includes(job.matched_role)
                  ? job.matched_role
                  : roles[0],

              match_score: Number.isFinite(
                Number(job.relevance_score)
              )
                ? Math.max(
                    0,
                    Math.min(
                      100,
                      Math.round(Number(job.relevance_score))
                    )
                  )
                : null,

              match_reasons: Array.isArray(job.match_reasons)
                ? job.match_reasons.slice(0, 10)
                : [],

              status: "discovered",
            },
          ];
        });

        if (matches.length) {
          const { error: matchError } = await supabase
            .from("job_matches")
            .upsert(matches, {
              onConflict: "user_id,job_id",
              ignoreDuplicates: true,
            });

          if (matchError) {
            throw new Error(
              `Could not save job matches: ${matchError.message}`
            );
          }
        }

        // Hand the new vacancies to the live agent chain (verify -> screen -> match -> drafts).
        try {
          await enqueueVerification(
            supabase,
            userId,
            validRows.map((row) => ({ url: row.source_url, title: row.title, description: row.description, company: row.company, job_id: jobIdByUrl.get(row.source_url) as string | undefined })),
          );
        } catch (handoffError) {
          console.error("Agent chain handoff failed:", handoffError);
        }

        // Mark the orchestration tasks completed.
        const finishedAt = new Date().toISOString();

        const { error: taskFinishError } = await supabase
          .from("agent_tasks")
          .update({
            status: "completed",
            completed_at: finishedAt,
            output_json: {
              leads_discovered: discovery.leads.length,
              analysed: analysed.length,
              matches_saved: matches.length,
            },
          })
          .eq("user_id", userId)
          .eq("idempotency_key", idempotencyKey)
          .in("agent_key", [
            "master",
            "manager",
            "job_search",
            "job_matching",
          ]);

        if (taskFinishError) {
          throw new Error(
            `Could not update task completion: ${taskFinishError.message}`
          );
        }

        // Record agent activity.
        const { error: eventError } = await supabase
          .from("agent_activity_events")
          .insert([
            {
              user_id: userId,
              agent_key: "master",
              event_type: "cycle_completed",
              message:
                "Supervised the scheduled career discovery cycle.",
              details: { idempotency_key: idempotencyKey },
            },
            {
              user_id: userId,
              agent_key: "manager",
              event_type: "work_dispatched",
              message:
                "Coordinated job discovery and matching tasks.",
              details: { idempotency_key: idempotencyKey },
            },
            {
              user_id: userId,
              agent_key: "job_search",
              event_type: "discovery_completed",
              message: `Discovered ${discovery.leads.length} job leads.`,
              details: {
                leads: discovery.leads.length,
              },
            },
            {
              user_id: userId,
              agent_key: "job_matching",
              event_type: "matching_completed",
              message: `Analysed ${analysed.length} leads and saved ${matches.length} matches.`,
              details: {
                analysed: analysed.length,
                matches: matches.length,
              },
            },
          ]);

        if (eventError) {
          throw new Error(
            `Could not record agent activity: ${eventError.message}`
          );
        }

        const { error: activityError } = await supabase
          .from("activity_logs")
          .insert({
            user_id: userId,
            action: "autonomous_job_search_completed",
            details: {
              leads_discovered: discovery.leads.length,
              analysed: analysed.length,
              matches_saved: matches.length,
            },
          });

        if (activityError) {
          throw new Error(
            `Could not record automation activity: ${activityError.message}`
          );
        }

        results.push({
          user_id: userId,
          status: "completed",
          leads: discovery.leads.length,
          analysed: analysed.length,
          matches_saved: matches.length,
        });
      } catch (userError) {
        const message =
          userError instanceof Error
            ? userError.message
            : "User search failed.";

        // Use the original cycle key, not a newly calculated key.
        await supabase
          .from("agent_tasks")
          .update({
            status: "failed",
            error_message: message.slice(0, 500),
            completed_at: new Date().toISOString(),
          })
          .eq("user_id", userId)
          .eq("idempotency_key", idempotencyKey)
          .in("status", ["queued", "running"]);

        await supabase.from("activity_logs").insert({
          user_id: userId,
          action: "autonomous_job_search_failed",
          details: {
            error: message.slice(0, 500),
          },
        });

        results.push({
          user_id: userId,
          status: "failed",
          error: message,
        });
      } finally {
        await supabase
          .from("user_automation_settings")
          .update({
            last_run_at: new Date().toISOString(),
          })
          .eq("user_id", userId);
      }
    }

    return NextResponse.json({
      ok: true,
      users_processed: results.length,
      results,
      note:
        "This scheduled cycle currently executes Master, Manager, Job Search and Job Matching workflows. Other agent workflows remain under development. No job application is submitted by this route.",
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Automation run failed.";

    return NextResponse.json(
      { error: message },
      { status: 503 }
    );
  }
}
