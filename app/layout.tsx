import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MADHU CAREER AI",
  description: "Your personal AI-powered job search and application approval centre."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
