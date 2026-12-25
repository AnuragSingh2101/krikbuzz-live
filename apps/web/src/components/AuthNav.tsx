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
        {user.role === "ADMIN" && (
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center rounded-[6px] border border-accent/40 bg-accent/10 px-2.5 text-xs font-semibold text-accent transition-colors duration-[160ms] hover:bg-accent/20"
          >
            Admin
          </Link>
        )}
        <span className="hidden items-center gap-1.5 rounded-[6px] border border-border-strong bg-bg-secondary px-2.5 py-1.5 text-xs font-medium text-text-primary sm:inline-flex">
          <User className="h-3.5 w-3.5 text-accent" />
          <span className="max-w-[120px] truncate">{user.name || user.email}</span>
        </span>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-border-control px-3 text-xs font-medium text-text-secondary transition-colors duration-[160ms] hover:bg-bg-elevated hover:text-text-primary"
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
      className="inline-flex min-h-[44px] items-center rounded-[6px] bg-accent px-3.5 text-[13px] font-semibold text-bg-primary transition-colors duration-[160ms] hover:bg-accent-pressed"
    >
      Sign In
    </Link>
  );
}
