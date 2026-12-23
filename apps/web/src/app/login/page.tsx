"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { env } from "@/lib/env";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload = mode === "login" ? { email, password } : { name, email, password };

      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        token?: string;
        user?: { id: string; name: string | null; email: string; role: string };
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        setError(data.error ?? "Authentication failed");
        return;
      }

      localStorage.setItem("krikbuzz_token", data.token);
      localStorage.setItem("krikbuzz_user", JSON.stringify(data.user));
      window.dispatchEvent(new Event("krikbuzz-auth-change"));
      router.push("/matches");
    } catch {
      setError("Network error. Make sure the backend server is running on port 4000.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border border-slate-800 bg-pitch-900/90 p-6 shadow-xl">
        <h1 className="text-2xl font-bold text-white">
          {mode === "login" ? "Sign in to Krikbuzz Live" : "Create your fan account"}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {mode === "login"
            ? "Sign in to submit over predictions, chat, and ask the AI assistant."
            : "Join as a fan to compete on the leaderboard and chat live."}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg bg-pitch-950 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === "login" ? "bg-turf-500 text-pitch-950" : "text-slate-400 hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === "signup" ? "bg-turf-500 text-pitch-950" : "text-slate-400 hover:text-white"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {mode === "signup" && (
            <label className="block text-xs font-medium text-slate-300">
              Name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Virat Fan"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-pitch-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
              />
            </label>
          )}

          <label className="block text-xs font-medium text-slate-300">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="fan@example.com"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-pitch-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
            />
          </label>

          <label className="block text-xs font-medium text-slate-300">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "signup" ? 8 : 1}
              placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-pitch-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
            />
          </label>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-turf-500 px-4 py-2.5 text-sm font-semibold text-pitch-950 transition-colors hover:bg-turf-400 disabled:opacity-50"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
