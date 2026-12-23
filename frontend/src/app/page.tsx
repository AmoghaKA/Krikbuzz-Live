import { Navbar } from "@/components/layout/navbar";
import { HeroLive } from "@/components/match/hero-live";
import { Scorecard } from "@/components/match/scorecard";
import { BattingStats } from "@/components/match/batting-stats";
import { BowlingStats } from "@/components/match/bowling-stats";
import { Commentary } from "@/components/match/commentary";
import { Predictions } from "@/components/match/predictions";
import { LeaderboardPreview } from "@/components/social/leaderboard-preview";
import { FanChatPreview } from "@/components/social/fan-chat-preview";
import { AiAssistant } from "@/components/social/ai-assistant";
import { ProfilePreview } from "@/components/social/profile-preview";
import {
  liveMatch,
  battingStats,
  bowlingStats,
  commentary,
  predictions,
  predictionInsights,
  leaderboard,
  chatMessages,
  aiPrompts,
  aiSampleResponse,
} from "@/lib/demo-data";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <HeroLive match={liveMatch} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              Match Centre
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Live score & insights
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Follow every run, wicket, and turning point in real time.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-block size-2 rounded-full bg-primary" />
            Data refresh: demo (static)
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Main column */}
          <div className="space-y-6 lg:col-span-2">
            <section id="match" aria-label="Live scorecard" className="scroll-mt-20">
              <Scorecard match={liveMatch} />
            </section>

            <section aria-label="Player statistics" className="grid gap-6 xl:grid-cols-2">
              <BattingStats batters={battingStats} />
              <BowlingStats bowlers={bowlingStats} />
            </section>

            <section aria-label="Ball by ball commentary" className="scroll-mt-20">
              <Commentary balls={commentary} />
            </section>

            <section aria-label="Match predictions">
              <Predictions predictions={predictions} insights={predictionInsights} />
            </section>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <section aria-label="Leaderboard preview" className="scroll-mt-20">
              <LeaderboardPreview entries={leaderboard} />
            </section>

            <section aria-label="Fan chat preview">
              <FanChatPreview messages={chatMessages} />
            </section>

            <section aria-label="AI match assistant">
              <AiAssistant prompts={aiPrompts} sampleResponse={aiSampleResponse} />
            </section>

            <section aria-label="Profile preview" className="scroll-mt-20">
              <ProfilePreview />
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-border/60 bg-[#080d16]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <span className="text-sm font-bold">K</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Krikbuzz <span className="text-primary">Live</span>
              </p>
              <p className="text-xs text-muted-foreground">Real-time cricket match centre</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <a href="#home" className="hover:text-foreground transition-colors">Home</a>
            <a href="#match" className="hover:text-foreground transition-colors">Matches</a>
            <a href="#leaderboard" className="hover:text-foreground transition-colors">Leaderboard</a>
            <a href="#profile" className="hover:text-foreground transition-colors">Profile</a>
          </div>
          <p className="text-xs text-muted-foreground">
            © 2026 Krikbuzz Live. Demo UI.
          </p>
        </div>
      </footer>
    </div>
  );
}
