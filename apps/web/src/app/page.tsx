import Link from "next/link";
import type { MatchSummary } from "@krikbuzz/shared";
import { MapPin, MessageSquare, Radio, Sparkles, Trophy } from "lucide-react";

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

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-12 sm:space-y-[72px]">
      {/* Hero — 7/5 split at lg */}
      <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-6 lg:col-span-7">
          <p className="text-[13px] font-medium uppercase tracking-wider text-accent">
            Broadcast Match Centre
          </p>
          <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-text-primary sm:text-[64px]">
            Every ball, every call, <span className="text-accent">under one scoreboard.</span>
          </h1>
          <p className="max-w-xl text-[15px] leading-relaxed text-text-secondary sm:text-base">
            Real-time cricket scores, ball-by-ball commentary, over predictions, moderated fan chat,
            and Gemini-powered match Q&amp;A built for fast match-day reading.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/matches"
              className="inline-flex min-h-[44px] items-center rounded-[6px] bg-accent px-5 text-sm font-semibold text-bg-primary transition-colors duration-[160ms] hover:bg-accent-pressed"
            >
              Open Live Matches
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[6px] border border-border-control px-5 text-sm font-medium text-text-primary transition-colors duration-[160ms] hover:bg-bg-elevated"
            >
              Sign In
            </Link>
          </div>
        </div>

        {/* Demo Scoreboard (clearly labelled Demo) */}
        <div className="lg:col-span-5">
          <article className="overflow-hidden rounded-[14px] border border-border-strong bg-bg-secondary">
            <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="rounded-[6px] border border-warning/40 bg-warning/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-warning">
                  Demo
                </span>
                <span className="text-xs font-medium text-text-secondary">{DEMO_MATCH.format}</span>
              </div>
              <span className="truncate text-xs text-text-muted">{DEMO_MATCH.series}</span>
            </div>

            <div className="divide-y divide-border-subtle px-6">
              <div className="flex items-center justify-between py-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-strong bg-bg-tertiary text-xs font-bold text-text-secondary">
                    {DEMO_MATCH.awayTeam.code}
                  </span>
                  <span className="text-sm font-medium text-text-secondary">
                    {DEMO_MATCH.awayTeam.name}
                  </span>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <span className="text-xl font-bold text-text-secondary">
                    {DEMO_MATCH.awayTeam.runs}/{DEMO_MATCH.awayTeam.wickets}
                  </span>
                  <span className="ml-2 text-xs text-text-muted">
                    ({DEMO_MATCH.awayTeam.overs})
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between py-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/10 text-xs font-bold text-accent">
                    {DEMO_MATCH.homeTeam.code}
                  </span>
                  <div>
                    <p className="text-base font-semibold text-text-primary">
                      {DEMO_MATCH.homeTeam.name}
                    </p>
                    <p className="text-xs text-accent">Batting (Demo)</p>
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <span className="text-4xl font-bold text-text-primary">
                    {DEMO_MATCH.homeTeam.runs}/{DEMO_MATCH.homeTeam.wickets}
                  </span>
                  <p className="text-xs text-text-muted">({DEMO_MATCH.homeTeam.overs} ov)</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-border-subtle bg-bg-tertiary px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[13px] font-medium text-accent">{DEMO_MATCH.statusText}</p>
              <p className="flex items-center gap-1 text-xs text-text-muted">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {DEMO_MATCH.venue}
              </p>
            </div>
          </article>
          <p className="mt-2 text-xs text-text-muted">
            Static demo preview — open Matches for database-backed live games.
          </p>
        </div>
      </section>

      {/* Varied feature layout */}
      <section className="space-y-6">
        <div className="border-b border-border-subtle pb-4">
          <h2 className="font-display text-lg font-bold text-text-primary sm:text-xl">
            Inside the Match Centre
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Every live feature connected to PostgreSQL, WebSockets, and Gemini AI.
          </p>
        </div>

        {/* Row 1: Two large features */}
        <div className="grid gap-4 md:grid-cols-2">
          <Link
            href="/matches"
            className="rounded-[10px] border border-border-strong bg-bg-secondary p-6 transition-colors duration-[160ms] hover:bg-bg-elevated"
          >
            <Radio className="h-5 w-5 text-accent" />
            <h3 className="mt-4 font-display text-lg font-bold text-text-primary">
              Live Score Tracking &amp; Timeline
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              Instant scorecards with tabular numerals, run rates, and a delivery-by-delivery strip
              updated over WebSockets.
            </p>
          </Link>

          <Link
            href="/matches"
            className="rounded-[10px] border border-border-strong bg-bg-secondary p-6 transition-colors duration-[160ms] hover:bg-bg-elevated"
          >
            <Sparkles className="h-5 w-5 text-accent" />
            <h3 className="mt-4 font-display text-lg font-bold text-text-primary">
              Gemini Ball-by-Ball Commentary
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              Concise commentary generated asynchronously for each persisted delivery with strict
              anti-hallucination guardrails.
            </p>
          </Link>
        </div>

        {/* Row 2: Two medium features */}
        <div className="grid gap-4 md:grid-cols-2">
          <Link
            href="/matches"
            className="rounded-[10px] border border-border-subtle bg-bg-tertiary p-5 transition-colors duration-[160ms] hover:bg-bg-elevated"
          >
            <h3 className="font-display text-base font-bold text-text-primary">Over Predictions</h3>
            <p className="mt-1 text-sm text-text-secondary">
              Pick 0-5, 6-10, or 11+ before the over starts. Database row-locking prevents late
              submissions.
            </p>
          </Link>

          <Link
            href="/matches"
            className="rounded-[10px] border border-border-subtle bg-bg-tertiary p-5 transition-colors duration-[160ms] hover:bg-bg-elevated"
          >
            <h3 className="font-display text-base font-bold text-text-primary">Ask the Match AI</h3>
            <p className="mt-1 text-sm text-text-secondary">
              Database-grounded Q&amp;A and innings summaries powered by Google Gemini.
            </p>
          </Link>
        </div>

        {/* Row 3: Two compact rows */}
        <div className="divide-y divide-border-subtle border-y border-border-subtle">
          <Link
            href="/matches"
            className="flex min-h-[56px] items-center justify-between gap-4 py-3 transition-colors duration-[160ms] hover:text-accent"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-text-primary">
              <MessageSquare className="h-4 w-4 text-accent" />
              Moderated Fan Chat — live messages with Gemini toxicity filtering and 5 msgs/10s rate
              limit.
            </span>
            <span className="shrink-0 text-xs font-medium text-text-muted">Live →</span>
          </Link>
          <Link
            href="/matches"
            className="flex min-h-[56px] items-center justify-between gap-4 py-3 transition-colors duration-[160ms] hover:text-accent"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-text-primary">
              <Trophy className="h-4 w-4 text-accent" />
              Ranked Leaderboard — deterministic tie-breaking and live point updates.
            </span>
            <span className="shrink-0 text-xs font-medium text-text-muted">Live →</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
