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
    <div className="mx-auto max-w-[400px] py-6">
      <div className="rounded-[10px] border border-border-strong bg-bg-secondary p-6">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight text-text-primary">
          {mode === "login" ? "Sign in" : "Create account"}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {mode === "login"
            ? "Access predictions, live fan chat, and Ask the Match AI."
            : "Join as a fan to predict overs and climb the leaderboard."}
        </p>

        <div className="mt-6 flex gap-6 border-b border-border-subtle">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`min-h-[44px] border-b-2 text-sm font-medium transition-colors duration-[160ms] ${
              mode === "login"
                ? "border-accent text-text-primary"
                : "border-transparent text-text-secondary hover:text-text-primary"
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
            className={`min-h-[44px] border-b-2 text-sm font-medium transition-colors duration-[160ms] ${
              mode === "signup"
                ? "border-accent text-text-primary"
                : "border-transparent text-text-secondary hover:text-text-primary"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          {mode === "signup" && (
            <label className="block text-[13px] font-medium text-text-secondary">
              Name
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Virat Fan"
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-border-control bg-bg-primary px-3 text-sm text-text-primary placeholder:text-text-muted"
              />
            </label>
          )}

          <label className="block text-[13px] font-medium text-text-secondary">
            Email
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="fan@example.com"
              className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-border-control bg-bg-primary px-3 text-sm text-text-primary placeholder:text-text-muted"
            />
          </label>

          <label className="block text-[13px] font-medium text-text-secondary">
            Password
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "signup" ? 8 : 1}
              placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-border-control bg-bg-primary px-3 text-sm text-text-primary placeholder:text-text-muted"
            />
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[6px] border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-accent px-4 text-sm font-semibold text-bg-primary transition-colors duration-[160ms] hover:bg-accent-pressed disabled:opacity-50"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
