# MADHU CAREER AI — Project update

## What changed in this update
- Added the 12-agent registry and Admin > 12-agent management page.
- Added the Resume Intelligence & Candidate Profiling extraction API for PDF/DOCX resumes.
- Added editable candidate-profile review and explicit confirmation in Dashboard > Resume & roles.
- Added candidate-profile version history.
- Added a dashboard onboarding reminder when no confirmed candidate profile exists.
- Gated scheduled job discovery: it now requires a confirmed candidate profile and enabled Manager + Job Search agents.
- Kept the original master resume in private storage; extraction never overwrites it.

## Setup on Windows
1. Extract this ZIP.
2. Open PowerShell in the `MADHU_CAREER_AI` folder (the folder containing `package.json`).
3. Copy your private `.env.local` into this folder. It is intentionally not included in this ZIP. If needed, copy `.env.example` to `.env.local` and fill values locally.
4. Run the existing Supabase migrations in their documented order, then run `supabase/madhu_12_agent_candidate_profile.sql`.
5. Run `npm install` (this refreshes the lockfile for the newly added `pdf-parse` and `mammoth` dependencies).
6. Run `npm run dev` and open `http://localhost:3000`.

## Verification
All 100 TypeScript/TSX source files passed a syntax transpilation check. A full Next.js production build was not run in this environment because the archive's large `node_modules` folder was intentionally excluded and dependency installation could not be completed here. Run `npm install` and `npm run build` locally before deployment.

## Not yet complete
This is an implementation milestone, not the final autonomous platform. The registry and control page are in place, but all 12 agents are not yet independent workers. Global job verification, all portal-specific application connectors, vacancy-specific resume export, and complete Manager Agent orchestration remain follow-on development. Do not represent these as operational until implemented and tested.
