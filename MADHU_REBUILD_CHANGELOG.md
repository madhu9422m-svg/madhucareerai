# MADHU CAREER AI — Rebuild changelog

Source used: `MADHU_CAREER_AI_UPDATED.zip` (the latest saved project archive).

## Changes made
- Admin workspace is now control-only: agent controls, user/account administration, integrations, automation configuration, database operations, platform settings, security and agent audit events.
- Removed Admin navigation to job search, candidate resume/document creation, recruiter mail and role-discovery execution. Legacy pages redirect to `/admin`; legacy Admin role endpoints return HTTP 410.
- Admin agent registry reads/updates now use a server-only Supabase client after checking the signed-in user's trusted `app_metadata.role = admin`. Browser roles are not granted direct table access.
- Added explicit service-role grants for the server-only agent registry and audit tables in the relevant SQL migration.
- Made the role/resume and base schema policy setup safer to re-run by dropping named policies before recreating them. Added PostgREST schema reload notifications.
- Added compatibility for `SUPABASE_SECRET_KEY` as an alternative server-side secret-key variable and for the Supabase publishable key in middleware.
- Kept autonomous application submission disabled. Current scheduled automation performs job discovery and initial AI analysis only; it does not submit job-board applications. Gmail messages remain subject to individual user approval.
- Added public SEO metadata, Open Graph/Twitter metadata, `robots.txt`, `sitemap.xml`, and optional WhatsApp/telephone support links controlled by environment variables.
- Updated public landing-page wording to reflect scheduled 24/7 discovery rather than the old 08:00 AM target.
- Added `VERIFY_BUILD_WINDOWS.bat` and TypeScript `typecheck`/`check` scripts.

## Checks completed in this environment
- TypeScript/TSX syntax transpilation: 70 files checked, zero syntax diagnostics.
- JSON syntax: 8 files checked, zero errors.
- Archive contents and required source files inspected.

## Checks not completed
- Full Next.js production build and dependency installation could not run here because the npm registry DNS lookup failed (`EAI_AGAIN`).
- `package-lock.json` predates the `pdf-parse` and `mammoth` dependencies in `package.json`. On Windows, run `npm.cmd install` once to refresh the lockfile, then `npm.cmd run typecheck` and `npm.cmd run build`. Do not run `npm.cmd ci` until the lockfile is regenerated.
- Live Supabase migrations, RLS, Gmail OAuth, Tavily, AI provider, Supabase Cron scheduling, Vercel deployment and domain/SSL require the user's own configured accounts and must be tested there.

## Not represented as complete
The 12-agent registry exists, but the full 12-agent independent worker orchestration, global vacancy verification, job-board application connectors, generated vacancy-specific PDF/DOCX resumes and end-to-end application tracking are not yet fully implemented. This archive must not be marketed as a fully autonomous application engine until those are built and verified.
