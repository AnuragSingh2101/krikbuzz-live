import type { MatchSummary } from "@krikbuzz/shared";
import {
  Activity,
  MapPin,
  MessageSquare,
  Radio,
  Sparkles,
  Trophy,
} from "lucide-react";
import { env } from "@/lib/env";

// Static placeholder match strictly for Phase 1 visual layout.
const DEMO_MATCH: MatchSummary = {
  id: "demo-ind-aus-t20",
  series: "Krikbuzz Challenge Cup · 1st T20I",
  format: "T20",
  status: "LIVE",
  venue: "Wankhede Stadium, Mumbai",
  statusText: "IND need 28 runs from 18 balls",
  isDemo: true,
  awayTeam: {
    code: "AUS",
    name: "Australia",
    runs: 184,
    wickets: 6,
    overs: "20.0",
  },
  homeTeam: {
    code: "IND",
    name: "India",
    runs: 157,
    wickets: 4,
    overs: "17.0",
  },
};

const UPCOMING_FEATURES = [
  {
    icon: Radio,
    title: "Ball-by-Ball Commentary",
    description: "Real-time over timeline, wicket alerts, and momentum shifts via live updates.",
    badge: "Planned",
  },
  {
    icon: Trophy,
    title: "Predictions & Leaderboard",
    description: "Call the next over, earn points on every outcome, and climb the match rankings.",
    badge: "Planned",
  },
  {
    icon: MessageSquare,
    title: "Fan Chat",
    description: "Fast match-day banter alongside fellow supporters in a dedicated live room.",
    badge: "Planned",
  },
  {
    icon: Sparkles,
    title: "AI Match Assistant",
    description: "Ask tactical questions, check phase stats, and get crisp innings summaries.",
    badge: "Planned",
  },
];

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-pitch-950">
      {/* Subtle floodlight radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.16),transparent_65%)]"
      />

      {/* Top navigation */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-pitch-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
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
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-pitch-900 px-3 py-1 text-xs font-medium text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-turf-400" />
            Phase 1 · Foundation
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        {/* Hero section */}
        <section className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-turf-500/25 bg-turf-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-turf-400">
              Day 1 · Setup Complete
            </p>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
              Every ball, every call,{" "}
              <span className="text-turf-400">under one scoreboard.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
              Krikbuzz Live is a mobile-first real-time cricket match centre being built across a
              five-day full-stack challenge. Below is our initial demo match card while we wire up
              the live data layer.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span className="rounded-md border border-slate-800 bg-pitch-900 px-2.5 py-1.5 font-mono">
                API: {env.NEXT_PUBLIC_API_URL}
              </span>
              <span className="rounded-md border border-slate-800 bg-pitch-900 px-2.5 py-1.5">
                Next.js · Express · TypeScript
              </span>
            </div>
          </div>

          {/* Demo Match Placeholder Card */}
          <div className="lg:col-span-6">
            <article className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-b from-pitch-900 to-pitch-950 shadow-2xl shadow-black/40">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-400 ring-1 ring-amber-500/30">
                    Demo Placeholder
                  </span>
                  <span className="text-xs font-medium text-slate-400">{DEMO_MATCH.format}</span>
                </div>
                <span className="text-xs font-medium text-slate-400">{DEMO_MATCH.series}</span>
              </div>

              <div className="space-y-4 px-5 py-5">
                {/* Away team */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/15 text-xs font-bold text-amber-300 ring-1 ring-amber-500/30">
                      {DEMO_MATCH.awayTeam.code}
                    </div>
                    <div>
                      <p className="font-semibold text-white">{DEMO_MATCH.awayTeam.name}</p>
                      <p className="text-xs text-slate-400">1st Innings</p>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-xl font-bold text-slate-200">
                      {DEMO_MATCH.awayTeam.runs}/{DEMO_MATCH.awayTeam.wickets}
                    </p>
                    <p className="text-xs text-slate-400">({DEMO_MATCH.awayTeam.overs} ov)</p>
                  </div>
                </div>

                <div className="border-t border-slate-800/70" />

                {/* Home team */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-500/15 text-xs font-bold text-sky-300 ring-1 ring-sky-500/30">
                      {DEMO_MATCH.homeTeam.code}
                    </div>
                    <div>
                      <p className="font-semibold text-white">{DEMO_MATCH.homeTeam.name}</p>
                      <p className="text-xs text-turf-400">Chasing (Demo)</p>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-2xl font-extrabold text-white">
                      {DEMO_MATCH.homeTeam.runs}/{DEMO_MATCH.homeTeam.wickets}
                    </p>
                    <p className="text-xs text-slate-400">({DEMO_MATCH.homeTeam.overs} ov)</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-slate-800/80 bg-pitch-950/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-semibold text-turf-400">{DEMO_MATCH.statusText}</p>
                <p className="flex items-center gap-1 text-xs text-slate-400">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {DEMO_MATCH.venue}
                </p>
              </div>
            </article>
            <p className="mt-2.5 text-center text-xs text-slate-500">
              Sample static data only — live scoring, simulator, and WebSockets are not wired yet.
            </p>
          </div>
        </section>

        {/* Roadmap preview */}
        <section className="mt-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                Coming Next in the Match Centre
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Planned modules for subsequent phases of the five-day build.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {UPCOMING_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-xl border border-slate-800/90 bg-pitch-900/70 p-5 transition-colors hover:border-slate-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-turf-500/10 text-turf-400">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full border border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                      {feature.badge}
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-base font-semibold text-white">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/70 py-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>Krikbuzz Live · Five-Day Full-Stack Developer Challenge</p>
          <p>Day 1, Phase 1 — Monorepo &amp; Initial Shell</p>
        </div>
      </footer>
    </div>
  );
}
