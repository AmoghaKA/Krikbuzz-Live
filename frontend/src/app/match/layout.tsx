import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Live Match Centre | Krikbuzz Live",
  description: "Live cricket scores, ball-by-ball commentary, stats, predictions, and fan features.",
};

export default function MatchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
