import { User, Star, Target, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function ProfilePreview() {
  return (
    <Card id="profile" className="border-border/80 bg-card/90">
      <CardHeader className="border-b border-border/60 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <User className="size-4 text-primary" />
              Your profile
            </CardTitle>
            <CardDescription className="mt-1">Your fan stats at a glance</CardDescription>
          </div>
          <Button variant="outline" size="sm" className="border-border/80 bg-transparent">
            Sign in
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-5">
        <div className="flex items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-lg font-bold text-primary">
            K
          </div>
          <div>
            <p className="text-base font-semibold text-foreground">Krikbuzz Fan</p>
            <p className="text-sm text-muted-foreground">Join to track predictions & rank</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/70 bg-white/[0.02] p-3">
            <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
              <Star className="size-3.5 text-primary" />
              <span className="text-[11px]">Points</span>
            </div>
            <p className="text-lg font-semibold text-foreground">1,240</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-white/[0.02] p-3">
            <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
              <Target className="size-3.5 text-primary" />
              <span className="text-[11px]">Accuracy</span>
            </div>
            <p className="text-lg font-semibold text-foreground">64%</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-white/[0.02] p-3">
            <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
              <TrendingUp className="size-3.5 text-primary" />
              <span className="text-[11px]">Rank</span>
            </div>
            <p className="text-lg font-semibold text-foreground">#128</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
