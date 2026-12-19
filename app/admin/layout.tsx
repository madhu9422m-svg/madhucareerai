import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Activity, Bot, Database, Mail, Settings, ShieldCheck, ScrollText, Users, Workflow } from "lucide-react";

const nav = [
  ["/admin", "Overview", Activity],
  ["/admin/agents", "12-agent management", Bot],
  ["/admin/users", "User management", Users],
  ["/admin/sources", "Job sources", Database],
  ["/admin/automation", "Supabase automation control", Workflow],
  ["/admin/database", "Supabase management", Database],
  ["/admin/logs", "Activity logs", ScrollText],
  ["/admin/integrations", "Integrations & AI", Bot],
  ["/admin/analytics", "Analytics", Activity],
  ["/admin/notifications", "Notifications", Mail],
  ["/admin/security", "Security & audit", ShieldCheck],
  ["/admin/settings", "Platform settings", Settings],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (user.app_metadata?.role !== "admin") redirect("/dashboard");
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <Link href="/admin" className="brand"><span className="brand-icon"><Bot size={19}/></span><span>MADHU<br/>CAREER AI</span></Link>
      <div className="side-label">SUPER ADMIN</div>
      {nav.map(([href, label, Icon]) => <Link key={href} href={href} className="admin-nav-link"><Icon size={16}/>{label}</Link>)}
      <div className="admin-sidebar-bottom"><span className="admin-pill"><ShieldCheck size={14}/> Administrator</span><small>{user.email}</small><Link href="/dashboard" className="admin-nav-link">Open user workspace</Link></div>
    </aside>
    <main className="admin-main">{children}</main>
  </div>;
}
