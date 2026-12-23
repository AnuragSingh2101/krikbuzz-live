import useSWR from "swr";
import type { MatchSummary } from "@krikbuzz/shared";
import {
  Loader2,
  X,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  Eye,
  Flag,
} from "lucide-react";

import { env } from "@/lib/env";

interface MatchDetails {
  match: MatchSummary;
  balls: any[];
  scorecard: {
    innings: Array<{
      innings: number;
      totalRuns: number;
      totalWickets: number;
      legalOvers: number;
      runRate: number;
      latestSeq: number;
    }>;
    error?: string;
  };
}

function useMatchDetails(id: string) {
  const [balls, setBalls] = React.useState<any[]>([]);
  const [scorecard, setScorecard] = React.useState<{
    innings: Array<{
      innings: number;
      totalRuns: number;
      totalWickets: number;
      legalOvers: number;
      runRate: number;
      latestSeq: number;
    }>;
    error?: string;
  }>({ innings: [] });

  // Fetch match detail
  const { data: match, error: matchError } = useSWR<MatchSummary>(
    `${env.NEXT_PUBLIC_API_URL}/api/matches/${id}`,
    fetcher,
    {
      revalidateOnFocus: false,
      fallbackData: null,
    }
  );

  // Fetch ball history
  const { data: ballsData, error: ballsError } = useSWR<any[]>(
    `${env.NEXT_PUBLIC_API_URL}/api/matches/${id}/balls?since=0`,
    fetcher,
    {
      revalidateOnFocus: false,
      fallbackData: [],
    }
  );

  // Update balls state
  React.useEffect(() => {
    if (ballsData && ballsData.length > 0) {
      setBalls(ballsData);
    }
  }, [ballsData]);

  if (!match) {
    return (
      <div className="min-h-screen bg-pitch-950 p-6">
        <X className="mx-auto h-16 w-16 text-slate-400 mb-4" />
        <p className="text-center text-slate-400">Match not found</p>
      </div>
    );
  }

  const statusClass =
    match.status === "LIVE"
      ? "bg-red-500/20 text-red-400"
      : match.status === "UPCOMING"
        ? "bg-amber-500/20 text-amber-300"
        : "bg-slate-950/50 text-slate-300";

  const formatOvers = (balls: number): string => {
    const overs = Math.floor(balls / 6);
    const remainingBalls = balls % 6;
    return `${overs}.${remainingBalls}`;
  };

  return (
    <div className="min-h-screen bg-pitch-950">
      {/* Header */}
      <header className="border-b border-slate-800/80 bg-pitch-950/90 pb-4">
        <div className="mx-auto max-w-7xl px-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {match.title}
            </h1>
            <p className="text-sm text-slate-400">
              {match.status === "LIVE" && (
                <span className="inline-flex items-center gap-1 px-2 rounded bg-red-500/20 text-red-300 text-xs">
                  LIVE
                </span>
              )}
              {match.status !== "LIVE" && (
                <span className="inline-flex items-center gap-1 px-2 rounded bg-slate-700/50 text-slate-300 text-xs">
                  {match.status}
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30">
                {match.homeTeam.code}
              </div>
              <div>
                <p className="font-medium text-white">{match.homeTeam.name}</p>
                <p className="text-[10px] text-slate-400">1st Innings</p>
              </div>
            </div>

            <div className="border-l border-slate-800/50 h-20">
              {/* Innings break indicator */}
              {match.status !== "LIVE" && (
                <div className="h-px w-full bg-slate-800/50 my-2"></div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30">
                {match.awayTeam.code}
              </div>
              <div>
                <p className="font-medium text-white">{match.awayTeam.name}</p>
                <p className="text-[10px] text-slate-400">2nd Innings</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="grid lg:grid-cols-12 gap-6">

          {/* Match info sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <div>
              <p className="text-sm font-medium text-slate-400">Venue</p>
              <p className="font-medium text-white line-clamp-1">{match.venue}</p>
            </div>

            <div>
              <p className="text-sm font-medium text-slate-400">Status</p>
              <p className={`font-medium text-white ${statusClass}`}>
                {match.statusText}
              </p>
            </div>

            {match.currentInnings && (
              <div>
                <p className="text-sm font-medium text-slate-400">Current Innings</p>
                <p className="font-medium text-white">
                  Innings {match.currentInnings}
                </p>
              </div>
            )}

            <div>
              <p className="text-sm font-medium text-slate-400">Match Format</p>
              <p className="font-medium text-white">
                {match.format}
              </p>
            </div>
          </div>

          {/* Scorecard */}
          <div className="lg:col-span-8 space-y-4">
            <h2 className="text-lg font-semibold text-white">Scorecard</h2>

            {scorecard.error ? (
              <div className="p-4 bg-slate-950/50 rounded-border border border-slate-800/50">
                <AlertCircle className="h-4 w-4 text-slate-400 mb-2" />
                <p className="text-slate-400">{scorecard.error}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {scorecard.innings.map((inning, i) => (
                  <div key={inning.innings} className="p-4 rounded-border border">
                    <p className="text-sm font-medium text-slate-400">
                      Innings {inning.innings}
                    </p>
                    <div className="mt-2">
                      <p className="text-2xl font-bold text-white">
                        {inning.totalRuns}/{inning.totalWickets}
                      </p>
                      <p className="text-[12px] text-slate-400">
                        {inning.legalOvers} ov • {inning.runRate.toFixed(1)} rr
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Latest sequence */}
            <div>
              <p className="text-sm font-medium text-slate-400">Latest Ball</p>
              <p className="font-medium text-white">
                Seq {scorecard.innings.length > 0 ? scorecard.innings[scorecard.innings.length - 1].latestSeq : "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Ball feed */}
        <div className="lg:col-span-12 mt-8 space-y-3 max-h-96 overflow-y-auto">
          <p className="text-sm font-medium text-slate-400">
            {balls.length > 0 ? "Ball Feed" : "No ball data available"}
          </p>
          {balls.map((ball, i) => {
            const seq = ball.seq || i + 1;
            const batter = ball.batter || "—";
            const bowler = ball.bowler || "—";
            const runs = ball.runs || 0;
            const extras = ball.extras || 0;
            const wickets = ball.wickets || 0;
            const eventType = ball.eventType || null;

            const eventClasses: Record<string, string> = {
              "4": "bg-amber-500/20 text-amber-300",
              "6": "bg-emerald-500/20 text-emerald-300",
              "wicket": "bg-red-500/20 text-red-300 border-red-400",
              "wide": "bg-yellow-500/20 text-yellow-300",
              "no-ball": "bg-lime-500/20 text-lime-300",
              "dot": "bg-slate-950/50 text-slate-300",
            };

            const classes = eventClasses[eventType] || "bg-slate-950/50 text-slate-300";

            return (
              <div
                key={seq}
                className="rounded border border-slate-800/50 bg-pitch-900/80 p-3 flex items-start gap-3 hover:bg-slate-950/50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-medium text-slate-400 line-clamp-1">
                    {batter}
                  </p>
                  <p className="text-[10px] text-slate-400 line-clamp-1">
                    Over {formatOvers(seq)} · {wickets}¢w
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-[10px] text-slate-400">
                    {bowler}
                  </p>
                  <p className="text-[11px] font-medium text-white line-clamp-1">
                    {runs}{extras > 0 && `+${extras}e`}
                  </p>
                </div>

                {wickets > 0 && (
                  <span className="ml-auto text-[10px] font-bold text-red-300">
                    {wickets} wicket{wickets > 1 ? "s" : ""}
                  </span>
                )}

                {eventType && (
                  <span className={`ml-auto text-[9px] font-medium ${classes}`}>
                    {eventType}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

/* SWR fetcher */
const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
});