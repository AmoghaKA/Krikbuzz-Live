"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Menu, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const landingLinks = [
  { label: "Highlights", href: "#stats" },
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
];

export function LandingNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-emerald-100/80 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-emerald-700 text-white shadow-md shadow-emerald-900/15 transition-transform group-hover:scale-105">
            <Activity className="size-5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-lg font-extrabold tracking-tight text-foreground">
              Krikbuzz <span className="text-primary">Live</span>
            </span>
            <span className="hidden items-center gap-1 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase sm:flex">
              <Sparkles className="size-2.5 text-primary" /> LIVE CRICKET CENTRE
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-emerald-100 bg-emerald-50/60 p-1 md:flex" aria-label="Landing">
          {landingLinks.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-full px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-white hover:text-primary hover:shadow-sm"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button asChild variant="ghost" size="sm" className="rounded-full font-semibold text-muted-foreground hover:bg-emerald-50 hover:text-primary">
            <Link href="/sign-in">Sign in</Link>
          </Button>
          <Button asChild size="sm" className="rounded-full px-5 font-semibold shadow-md shadow-emerald-900/10">
            <Link href="/sign-up">
              Create account
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="rounded-full text-muted-foreground hover:bg-emerald-50 hover:text-primary md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </div>

      {open && (
        <div className="border-t border-emerald-100 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile landing">
            {landingLinks.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-emerald-50 hover:text-primary"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-emerald-100 pt-3">
              <Button asChild variant="outline" size="sm" className="rounded-full border-primary/20">
                <Link href="/sign-in" onClick={() => setOpen(false)}>Sign in</Link>
              </Button>
              <Button asChild size="sm" className="rounded-full">
                <Link href="/sign-up" onClick={() => setOpen(false)}>Create account</Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
