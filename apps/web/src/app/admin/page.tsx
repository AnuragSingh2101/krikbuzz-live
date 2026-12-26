"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Play, RefreshCw, Shield, Square } from "lucide-react";
import { env } from "@/lib/env";

interface AdminOverview {
  counts: {
    users: number;
    matches: number;
    balls: number;
    predictions: number;
    chatMessages: number;
  };
  simulator: {
    running: boolean;
    matchId: string | null;
    intervalMs: number;
    lastSeq: number;
  };
  wsClients: number;
  uptimeSeconds: number;
}

interface AdminUser {
  id: string;
  name: string | null;
  email: string;
  role: string;
  createdAt: string;
}

interface ModerationMessage {
  id: string;
  matchId: string;
  userName: string;
  text: string;
  moderationStatus: string;
  createdAt: string;
}

interface MatchOption {
  id: string;
  title: string;
}

export default function AdminPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [messages, setMessages] = useState<ModerationMessage[]>([]);
  const [matches, setMatches] = useState<MatchOption[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newTeamA, setNewTeamA] = useState("");
  const [newTeamB, setNewTeamB] = useState("");
  const [newVenue, setNewVenue] = useState("");
  const [createMsg, setCreateMsg] = useState<string | null>(null);

  useEffect(() => {
    const syncAuth = () => {
      const nextToken = localStorage.getItem("krikbuzz_token");
      const rawUser = localStorage.getItem("krikbuzz_user");
      let role: string | undefined;
      try {
        role = rawUser ? (JSON.parse(rawUser) as { role?: string }).role : undefined;
      } catch {
        role = undefined;
      }

      if (!nextToken || role !== "ADMIN") {
        setToken(null);
        setOverview(null);
        setUsers([]);
        setMessages([]);
        setMatches([]);
        if (!nextToken) {
          router.replace("/login");
        }
        return;
      }
      setToken(nextToken);
    };

    syncAuth();
    window.addEventListener("krikbuzz-auth-change", syncAuth);
    return () => window.removeEventListener("krikbuzz-auth-change", syncAuth);
  }, [router]);

  const loadAll = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      setError("Sign in as an ADMIN account to access this dashboard.");
      return;
    }

    setIsLoading(true);
    setError(null);
    const headers = { Authorization: `Bearer ${token}` };

    try {
      const [ovRes, usersRes, modRes, matchRes] = await Promise.all([
        fetch(`${env.NEXT_PUBLIC_API_URL}/api/admin/overview`, { headers }),
        fetch(`${env.NEXT_PUBLIC_API_URL}/api/admin/users`, { headers }),
        fetch(`${env.NEXT_PUBLIC_API_URL}/api/admin/moderation`, { headers }),
        fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches`),
      ]);

      if (ovRes.status === 401 || ovRes.status === 403) {
        setError("Access denied. ADMIN role is required.");
        return;
      }

      if (ovRes.ok) {
        setOverview((await ovRes.json()) as AdminOverview);
      }
      if (usersRes.ok) {
        const d = (await usersRes.json()) as { users?: AdminUser[] };
        setUsers(d.users ?? []);
      }
      if (modRes.ok) {
        const d = (await modRes.json()) as { messages?: ModerationMessage[] };
        setMessages(d.messages ?? []);
      }
      if (matchRes.ok) {
        const d = (await matchRes.json()) as { matches?: MatchOption[] };
        const list = d.matches ?? [];
        setMatches(list);
        if (!selectedMatchId && list[0]) {
          setSelectedMatchId(list[0].id);
        }
      }
    } catch {
      setError("Failed to connect to admin API.");
    } finally {
      setIsLoading(false);
    }
  }, [token, selectedMatchId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Auto-refresh counters every 3s while the simulator is running.
  useEffect(() => {
    if (!overview?.simulator.running || !token) return;
    const id = setInterval(() => {
      void fetch(`${env.NEXT_PUBLIC_API_URL}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? (r.json() as Promise<AdminOverview>) : null))
        .then((data) => {
          if (data) setOverview(data);
        })
        .catch(() => undefined);
    }, 3000);
    return () => clearInterval(id);
  }, [overview?.simulator.running, token]);

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newTitle.trim() || !newTeamA.trim() || !newTeamB.trim()) return;
    setIsBusy(true);
    setError(null);
    setCreateMsg(null);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/admin/matches`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newTitle.trim(),
          teamA: newTeamA.trim(),
          teamB: newTeamB.trim(),
          venue: newVenue.trim() || undefined,
          status: "scheduled",
        }),
      });
      const body = (await res.json()) as { match?: MatchOption; error?: string };
      if (!res.ok || !body.match) {
        setError(body.error ?? "Failed to create match");
      } else {
        setCreateMsg(`Created "${body.match.title}"`);
        setNewTitle("");
        setNewTeamA("");
        setNewTeamB("");
        setNewVenue("");
        setSelectedMatchId(body.match.id);
        await loadAll();
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleStart = async () => {
    if (!token || !selectedMatchId) return;
    setIsBusy(true);
    setError(null);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/admin/simulator/start`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ matchId: selectedMatchId }),
      });
      if (!res.ok) {
        const body = (await res.json()) as { error?: string };
        setError(body.error ?? "Failed to start simulator");
      } else {
        await loadAll();
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleStop = async () => {
    if (!token) return;
    setIsBusy(true);
    setError(null);
    try {
      await fetch(`${env.NEXT_PUBLIC_API_URL}/api/admin/simulator/stop`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      await loadAll();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <h1 className="flex items-center gap-2 font-display text-[28px] font-extrabold text-text-primary">
            <Shield className="h-6 w-6 text-accent" />
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Simulator controls, registered users, and moderation monitoring.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={isLoading}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-border-control px-3.5 text-xs font-medium text-text-primary hover:bg-bg-elevated disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[10px] border border-warning/40 bg-warning/10 p-4 text-sm text-warning"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          {!token && (
            <Link
              href="/login"
              className="rounded-[6px] bg-accent px-3 py-1.5 text-xs font-semibold text-bg-primary"
            >
              Sign In
            </Link>
          )}
        </div>
      )}

      {isLoading && (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto mb-2 h-7 w-7 animate-spin text-accent" />
          <p className="text-sm text-text-secondary">Loading admin overview…</p>
        </div>
      )}

      {overview && !isLoading && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Users", overview.counts.users],
              ["Matches", overview.counts.matches],
              ["Balls", overview.counts.balls],
              ["WS Clients", overview.wsClients],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-[10px] border border-border-strong bg-bg-secondary p-4"
              >
                <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                  {label}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-text-primary">
                  {val}
                </p>
              </div>
            ))}
          </div>

          <section className="rounded-[10px] border border-border-strong bg-bg-secondary p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-text-primary">Ball Simulator</h2>
                <p className="mt-0.5 font-mono text-xs text-text-secondary">
                  Status: {overview.simulator.running ? "RUNNING" : "STOPPED"} · Last seq:{" "}
                  {overview.simulator.lastSeq}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedMatchId}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="min-h-[44px] rounded-[6px] border border-border-control bg-bg-primary px-3 text-sm text-text-primary"
                >
                  {matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => void handleStart()}
                  disabled={isBusy || !selectedMatchId || overview.simulator.running}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-accent px-4 text-xs font-semibold text-bg-primary hover:bg-accent-pressed disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start
                </button>
                <button
                  type="button"
                  onClick={() => void handleStop()}
                  disabled={isBusy || !overview.simulator.running}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-border-control px-4 text-xs font-semibold text-text-primary hover:bg-bg-elevated disabled:opacity-50"
                >
                  <Square className="h-3.5 w-3.5" />
                  Stop
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-[10px] border border-border-strong bg-bg-secondary p-5">
            <h2 className="mb-3 font-display text-lg font-bold text-text-primary">
              Create New Match Fixture
            </h2>
            <form
              onSubmit={(e) => void handleCreateMatch(e)}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Match title (e.g. ENG vs SA T20)"
                required
                className="min-h-[44px] rounded-[6px] border border-border-control bg-bg-primary px-3 text-sm text-text-primary placeholder:text-text-muted lg:col-span-2"
              />
              <input
                type="text"
                value={newTeamA}
                onChange={(e) => setNewTeamA(e.target.value)}
                placeholder="Team A"
                required
                className="min-h-[44px] rounded-[6px] border border-border-control bg-bg-primary px-3 text-sm text-text-primary placeholder:text-text-muted"
              />
              <input
                type="text"
                value={newTeamB}
                onChange={(e) => setNewTeamB(e.target.value)}
                placeholder="Team B"
                required
                className="min-h-[44px] rounded-[6px] border border-border-control bg-bg-primary px-3 text-sm text-text-primary placeholder:text-text-muted"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[44px] rounded-[6px] bg-accent px-4 text-xs font-semibold text-bg-primary hover:bg-accent-pressed disabled:opacity-50"
              >
                Create Match
              </button>
            </form>
            {createMsg && <p className="mt-2 text-xs text-success">{createMsg}</p>}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-[10px] border border-border-strong bg-bg-secondary p-5">
              <h2 className="mb-3 font-display text-lg font-bold text-text-primary">
                Registered Users ({users.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border-subtle uppercase text-text-muted">
                      <th className="py-2 pr-2">Name</th>
                      <th className="py-2 pr-2">Email</th>
                      <th className="py-2">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2 pr-2 text-text-primary">{u.name || "—"}</td>
                        <td className="py-2 pr-2 text-text-secondary">{u.email}</td>
                        <td className="py-2 font-mono font-bold text-accent">{u.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-[10px] border border-border-strong bg-bg-secondary p-5">
              <h2 className="mb-3 font-display text-lg font-bold text-text-primary">
                Recent Chat Moderation ({messages.length})
              </h2>
              <div className="max-h-72 divide-y divide-border-subtle overflow-y-auto text-xs">
                {messages.length === 0 ? (
                  <p className="py-4 text-text-muted">No chat messages yet.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="py-2">
                      <div className="flex justify-between">
                        <span className="font-semibold text-accent">{m.userName}</span>
                        <span className="font-mono uppercase text-success">
                          {m.moderationStatus}
                        </span>
                      </div>
                      <p className="mt-0.5 text-text-primary">{m.text}</p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
