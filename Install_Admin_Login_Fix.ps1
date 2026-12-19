$ErrorActionPreference = "Stop"
$defaultProject = Join-Path $env:USERPROFILE "Pictures\MADHU_CAREER_AI_Automation_Required\MADHU_CAREER_AI"
Write-Host ""
Write-Host "MADHU CAREER AI - Admin login routing and access control" -ForegroundColor Cyan
Write-Host "This patch does not change .env.local or any Supabase secrets."
Write-Host ""

$project = Read-Host "Enter project folder path (press ENTER for: $defaultProject)"
if ([string]::IsNullOrWhiteSpace($project)) { $project = $defaultProject }
$project = [Environment]::ExpandEnvironmentVariables($project.Trim().Trim('"'))
if (-not (Test-Path (Join-Path $project "package.json"))) {
  throw "package.json was not found in '$project'. Enter the folder that directly contains package.json."
}
$loginPath = Join-Path $project "app\login\page.tsx"
$adminLayoutPath = Join-Path $project "app\admin\layout.tsx"
$dashboardPath = Join-Path $project "app\dashboard\page.tsx"
foreach ($p in @($loginPath,$adminLayoutPath,$dashboardPath)) {
  if (-not (Test-Path $p)) { throw "Required source file missing: $p" }
}

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backup = Join-Path $project "backup\MADHU_ADMIN_LOGIN_FIX_$stamp"
New-Item -ItemType Directory -Force -Path $backup | Out-Null
foreach ($p in @($loginPath,$adminLayoutPath,$dashboardPath)) {
  $relative = $p.Substring($project.TrimEnd('\').Length).TrimStart('\')
  $dest = Join-Path $backup $relative
  New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
  Copy-Item $p $dest -Force
}
Write-Host "Backup created: $backup" -ForegroundColor Green

# Login: after password sign-in, inspect the authenticated user's trusted app_metadata role.
$login = Get-Content $loginPath -Raw
$oldLogin = @'
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/dashboard"); router.refresh();
'@
$newLogin = @'
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) throw new Error("Login succeeded, but the authenticated user could not be loaded.");
        router.replace(user.app_metadata?.role === "admin" ? "/admin" : "/dashboard");
        router.refresh();
'@
if ($login.Contains($oldLogin)) {
  $login = $login.Replace($oldLogin,$newLogin)
} elseif ($login.Contains('router.replace(user.app_metadata?.role === "admin" ? "/admin" : "/dashboard");')) {
  Write-Host "Login routing already patched; leaving it unchanged." -ForegroundColor Yellow
} else {
  throw "Could not safely locate the expected login routing code. No source changes were made after backup."
}

# Admin layout: keep server-side role enforcement, but show a dedicated denial page for signed-in non-admins.
$layout = Get-Content $adminLayoutPath -Raw
$oldGuard = '  if (!user) redirect("/login");' + "`r`n" + '  if (user.app_metadata?.role !== "admin") redirect("/dashboard");'
$newGuard = '  if (!user) redirect("/login");' + "`r`n" + '  if (user.app_metadata?.role !== "admin") redirect("/admin-access-denied");'
if ($layout.Contains($oldGuard)) {
  $layout = $layout.Replace($oldGuard,$newGuard)
} elseif ($layout.Contains('redirect("/admin-access-denied")')) {
  Write-Host "Admin layout guard already patched; leaving it unchanged." -ForegroundColor Yellow
} else {
  # Handle LF-only files.
  $oldGuardLf = "  if (!user) redirect(`"/login`");`n  if (user.app_metadata?.role !== `"admin`") redirect(`"/dashboard`");"
  $newGuardLf = "  if (!user) redirect(`"/login`");`n  if (user.app_metadata?.role !== `"admin`") redirect(`"/admin-access-denied`");"
  if ($layout.Contains($oldGuardLf)) { $layout = $layout.Replace($oldGuardLf,$newGuardLf) }
  else { throw "Could not safely locate the admin layout authorization guard." }
}

# Dashboard: use the same trusted claim and route admins away from the normal user workspace.
$dashboard = Get-Content $dashboardPath -Raw
$dashboard = $dashboard.Replace('  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();' + "`r`n",'')
$dashboard = $dashboard.Replace('  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();' + "`n",'')
if ($dashboard -notmatch 'user\.app_metadata\?\.role === "admin"') {
  $needle = '  if (!user) redirect("/login");'
  if (-not $dashboard.Contains($needle)) { throw "Could not locate dashboard authentication guard." }
  $dashboard = $dashboard.Replace($needle,$needle + "`r`n  if (user.app_metadata?.role === `"admin`") redirect(`"/admin`");")
}
$dashboard = $dashboard.Replace('{profile?.role === "admin" && <Link className="side-link" href="/admin/integrations"><Bot size={17}/> Admin automation</Link>}', '{user.app_metadata?.role === "admin" && <Link className="side-link" href="/admin/integrations"><Bot size={17}/> Admin automation</Link>}')
if ($dashboard -match 'profile\?\.role') { throw "A profile.role authorization check remains in dashboard; refusing to continue." }

# Dedicated page outside the protected /admin route group.
$deniedDir = Join-Path $project "app\admin-access-denied"
New-Item -ItemType Directory -Force -Path $deniedDir | Out-Null
$deniedPath = Join-Path $deniedDir "page.tsx"
if (-not (Test-Path $deniedPath)) {
@'
import Link from "next/link";

export default function AdminAccessDeniedPage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#080d18", color: "#f5f7ff" }}>
      <section style={{ maxWidth: 520, width: "100%", padding: 32, border: "1px solid #29364d", borderRadius: 18, background: "#111a2b" }}>
        <p style={{ color: "#ff9b9b", fontWeight: 700, letterSpacing: 1 }}>403 · ACCESS DENIED</p>
        <h1 style={{ fontSize: 30, margin: "12px 0" }}>Admin access denied</h1>
        <p style={{ color: "#b8c3d8", lineHeight: 1.6 }}>This account does not have administrator permissions. Sign in with an authorized admin account or continue to your user dashboard.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
          <Link href="/dashboard" style={{ padding: "11px 16px", borderRadius: 9, background: "#315eea", color: "white", textDecoration: "none" }}>User dashboard</Link>
          <Link href="/login" style={{ padding: "11px 16px", borderRadius: 9, border: "1px solid #52617a", color: "white", textDecoration: "none" }}>Sign in</Link>
        </div>
      </section>
    </main>
  );
}
'@ | Set-Content -Path $deniedPath -Encoding UTF8
}

# Write only after all source checks passed.
Set-Content -Path $loginPath -Value $login -Encoding UTF8
Set-Content -Path $adminLayoutPath -Value $layout -Encoding UTF8
Set-Content -Path $dashboardPath -Value $dashboard -Encoding UTF8

Write-Host ""
Write-Host "PATCH APPLIED:" -ForegroundColor Green
Write-Host " - Admin signs in -> /admin (trusted app_metadata.role=admin)"
Write-Host " - Normal user signs in -> /dashboard"
Write-Host " - Normal user opening /admin -> Admin access denied page"
Write-Host " - Dashboard uses the same trusted role claim"
Write-Host ""
Write-Host "Admin API routes in this project already check app_metadata.role server-side."
Write-Host "IMPORTANT: Assign app_metadata.role=admin to the admin account in Supabase Auth."
Write-Host "Do NOT use profiles.role or user_metadata.role to grant admin privileges."
Write-Host ""

# TypeScript validation, if the project's local dependencies are installed.
$tsc = Join-Path $project "node_modules\.bin\tsc.cmd"
if (Test-Path $tsc) {
  Write-Host "Running TypeScript validation..." -ForegroundColor Cyan
  Push-Location $project
  try { & $tsc --noEmit; $tscExit = $LASTEXITCODE }
  finally { Pop-Location }
  if ($tscExit -eq 0) {
    Write-Host "TypeScript validation PASSED." -ForegroundColor Green
  } else {
    Write-Host "TypeScript validation reported errors (exit $tscExit). Patch files were kept; see output above." -ForegroundColor Yellow
  }
} else {
  Write-Host "node_modules/.bin/tsc.cmd not found; skipped TypeScript validation." -ForegroundColor Yellow
}
Write-Host "Backup folder: $backup"
