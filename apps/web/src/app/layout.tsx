import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Manrope } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { Activity } from "lucide-react";
import { AuthNav } from "@/components/AuthNav";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Krikbuzz Live — Real-Time Cricket Match Centre",
  description:
    "Editorial real-time cricket match centre with live scores, ball-by-ball commentary, predictions, leaderboard, fan chat, and Gemini AI match assistance.",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${manrope.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-bg-primary font-sans text-text-primary antialiased"
      >
        <header className="sticky top-0 z-20 border-b border-border-subtle bg-bg-primary">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 lg:px-10">
            <Link href="/" className="flex shrink-0 items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-accent/15 text-accent">
                <Activity className="h-4 w-4" />
              </span>
              <span className="font-display text-sm font-extrabold tracking-tight text-text-primary sm:text-base">
                Krikbuzz <span className="text-accent">Live</span>
              </span>
            </Link>

            <nav className="flex items-center gap-3 text-[13px] sm:gap-5">
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center font-medium text-text-secondary transition-colors duration-[160ms] hover:text-text-primary"
              >
                Home
              </Link>
              <Link
                href="/matches"
                className="inline-flex min-h-[44px] items-center font-medium text-text-secondary transition-colors duration-[160ms] hover:text-text-primary"
              >
                Matches
              </Link>
              <AuthNav />
            </nav>
          </div>
        </header>

        <main className="mx-auto min-h-[calc(100vh-8rem)] max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-10">
          {children}
        </main>

        <footer className="border-t border-border-subtle bg-bg-primary py-6">
          <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-xs text-text-muted sm:flex-row sm:px-6 lg:px-10">
            <p>Krikbuzz Live · Real-Time Cricket Match Centre</p>
            <p>Next.js · Express · Prisma · Gemini</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
