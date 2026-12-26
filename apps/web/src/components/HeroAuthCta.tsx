"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface StoredUser {
  role?: string;
}

export function HeroAuthCta() {
  const [user, setUser] = useState<StoredUser | null | undefined>(undefined);

  useEffect(() => {
    const sync = () => {
      try {
        const raw = localStorage.getItem("krikbuzz_user");
        setUser(raw ? (JSON.parse(raw) as StoredUser) : null);
      } catch {
        setUser(null);
      }
    };
    sync();
    window.addEventListener("krikbuzz-auth-change", sync);
    return () => window.removeEventListener("krikbuzz-auth-change", sync);
  }, []);

  if (user?.role === "ADMIN") {
    return (
      <Link
        href="/admin"
        className="inline-flex min-h-[44px] items-center rounded-[6px] border border-border-control px-5 text-sm font-medium text-text-primary transition-colors duration-[160ms] hover:bg-bg-elevated"
      >
        Admin Dashboard
      </Link>
    );
  }

  if (user) {
    return null;
  }

  return (
    <Link
      href="/login"
      className="inline-flex min-h-[44px] items-center rounded-[6px] border border-border-control px-5 text-sm font-medium text-text-primary transition-colors duration-[160ms] hover:bg-bg-elevated"
    >
      Sign In
    </Link>
  );
}
