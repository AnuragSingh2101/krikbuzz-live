"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogOut, User } from "lucide-react";

interface StoredUser {
  id: string;
  name: string | null;
  email: string;
  role: string;
}

export function AuthNav() {
  const [user, setUser] = useState<StoredUser | null>(null);

  useEffect(() => {
    const read = () => {
      try {
        const raw = localStorage.getItem("krikbuzz_user");
        setUser(raw ? (JSON.parse(raw) as StoredUser) : null);
      } catch {
        setUser(null);
      }
    };
    read();
    window.addEventListener("krikbuzz-auth-change", read);
    return () => window.removeEventListener("krikbuzz-auth-change", read);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");
    window.dispatchEvent(new Event("krikbuzz-auth-change"));
  };

  if (user) {
    return (
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-pitch-900 px-3 py-1 text-xs font-medium text-slate-200">
          <User className="h-3.5 w-3.5 text-turf-400" />
          {user.name || user.email}
        </span>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1 text-xs text-slate-400 transition-colors hover:border-slate-700 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    );
  }

  return (
    <Link
      href="/login"
      className="rounded-lg bg-turf-500 px-3 py-1.5 text-xs font-semibold text-pitch-950 transition-colors hover:bg-turf-400"
    >
      Sign In
    </Link>
  );
}
