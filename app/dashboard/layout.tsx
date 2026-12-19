import SupportChat from "@/app/components/support-chat";
import ThemeToggle from "./theme-toggle";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="glass-user-theme">
      <ThemeToggle />
      {children}
      <SupportChat />
    </div>
  );
}
