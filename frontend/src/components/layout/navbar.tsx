"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, LogOut, Menu, Trophy, User, X, Radio, Home, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthUser } from "@/hooks/use-auth-user";
import { clearAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const allNavItems = [
  { label: "Home", href: "/", icon: Home },
  { label: "Live match", href: "/match#match", icon: Radio },
  { label: "Leaderboard", href: "/match#leaderboard", icon: Trophy },
  { label: "Profile", href: "/match#profile", icon: User },
];

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { user, ready } = useAuthUser();

  // Signed-in users never get a Home option; hide it until auth is known.
  const navItems = user || !ready
    ? allNavItems.filter((item) => item.label !== "Home")
    : allNavItems;
  const brandHref = user ? "/match" : "/";

  async function handleSignOut() {
    await clearAuth();
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href={brandHref} className="group flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-white shadow-md shadow-emerald-900/10 transition-transform group-hover:scale-105">
            <Activity className="size-5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-lg font-extrabold tracking-tight text-foreground">
              Krikbuzz <span className="text-primary">Live</span>
            </span>
            <span className="hidden items-center gap-1 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase sm:flex">
              <Sparkles className="size-2.5 text-primary" /> CRICKET, LIVE
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              (item.label === "Home" && pathname === "/") ||
              (item.label === "Live match" && pathname === "/match");
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all",
                  isActive
                    ? "bg-emerald-50 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <span className="hidden max-w-32 truncate text-sm font-medium text-muted-foreground lg:block">
                Hi, {user.name}!
              </span>
              <div className="flex size-9 items-center justify-center rounded-full border-2 border-emerald-200 bg-emerald-50 text-sm font-bold text-primary shadow-sm">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Sign out"
                title="Sign out"
                className="rounded-full text-muted-foreground hover:bg-muted hover:text-primary"
                onClick={handleSignOut}
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button asChild variant="ghost" size="sm" className="rounded-full font-semibold text-muted-foreground hover:bg-emerald-50 hover:text-primary">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <Button asChild size="sm" className="rounded-full px-5 font-semibold shadow-md shadow-emerald-900/10">
                <Link href="/sign-up">Sign up</Link>
              </Button>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full text-muted-foreground hover:bg-muted hover:text-primary md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-white/95 px-4 py-3 backdrop-blur md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Icon className="size-4 text-primary" />
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
              {user ? (
                <>
                  <p className="px-3 text-sm font-semibold text-foreground">Hi, {user.name}! 👋</p>
                  <Button type="button" variant="outline" size="sm" className="rounded-full border-primary/20" onClick={handleSignOut}>
                    <LogOut className="size-4" />
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm" className="rounded-full border-primary/20">
                    <Link href="/sign-in" onClick={() => setOpen(false)}>
                      Sign in
                    </Link>
                  </Button>
                  <Button asChild size="sm" className="rounded-full">
                    <Link href="/sign-up" onClick={() => setOpen(false)}>
                      Sign up
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

