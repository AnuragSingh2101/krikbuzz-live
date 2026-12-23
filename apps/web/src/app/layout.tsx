import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Krikbuzz Live — Real-Time Cricket Match Centre",
  description:
    "Mobile-first cricket match centre with live scores, ball-by-ball commentary, predictions, leaderboard, fan chat, and AI match assistance.",
};

const NAV_LINKS = [
  { href: "/", label: "Home", desc: "Live matches and scoreboard" },
  { href: "/matches", label: "Matches", desc: "All match listings" },
  { href: "/predictions", label: "Predictions", desc: "Upcoming matches and predictions" },
  { href: "/leaderboard", label: "Leaderboard", desc: "Fan rankings and points" },
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen font-sans antialiased">
        <nav
          className="sticky top-0 z-20 border-b border-slate-800/80 bg-pitch-950/85 backdrop-blur-md"
        >
          <div className="mx-auto max-w-7xl h-16 flex items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-turf-500/15 text-turf-400 ring-1 ring-turf-500/30">
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 3v11M18 9l-6 6-6-6M6 9l6 6 6-6" />
                </svg>
              </span>
              <div className="leading-tight">
                <span className="block text-base font-bold tracking-tight text-white">
                  Krikbuzz <span className="text-turf-400">Live</span>
                </span>
                <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Match Centre
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-pitch-900 px-3 py-1 text-xs font-medium text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-turf-400" />
                Preview Build
              </span>
            </div>
          </div>
        </nav>

        <main className="mx-auto max-w-7xl px-4 pb-12 pt-16 sm:px-6 sm:pt-10">
          {children}
        </main>

        <footer
          className="border-t border-slate-800/70 py-6 bg-pitch-950/80"
        >
          <div className="mx-auto max-w-7xl flex flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 text-xs text-slate-500">
            <p>Krikbuzz Live · Five-Day Full-Stack Developer Challenge</p>
            <p>Next.js · Express · TypeScript</p>
          </div>
        </footer>
      </body>
    </html>
  );
}