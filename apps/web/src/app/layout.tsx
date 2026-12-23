import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Activity } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Krikbuzz Live — Real-Time Cricket Match Centre",
  description:
    "Mobile-first cricket match centre with live scores, ball-by-ball commentary, predictions, leaderboard, fan chat, and AI match assistance.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-pitch-950 font-sans antialiased text-slate-100">
        <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-pitch-950/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-turf-500/15 text-turf-400 ring-1 ring-turf-500/30">
                <Activity className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <span className="block text-base font-bold tracking-tight text-white">
                  Krikbuzz <span className="text-turf-400">Live</span>
                </span>
                <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Match Centre
                </span>
              </div>
            </Link>

            <nav className="flex items-center gap-4 text-sm">
              <Link
                href="/"
                className="font-medium text-slate-300 transition-colors hover:text-white"
              >
                Home
              </Link>
              <Link
                href="/matches"
                className="font-medium text-slate-300 transition-colors hover:text-white"
              >
                Matches
              </Link>
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-700/80 bg-pitch-900 px-3 py-1 text-xs font-medium text-slate-300 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-turf-400" />
                Preview Build
              </span>
            </nav>
          </div>
        </header>

        <main className="relative mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
          {children}
        </main>

        <footer className="border-t border-slate-800/70 bg-pitch-950/80 py-6">
          <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
            <p>Krikbuzz Live · Five-Day Full-Stack Developer Challenge</p>
            <p>Next.js · Express · TypeScript</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
