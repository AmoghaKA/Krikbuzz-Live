import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in | Krikbuzz Live",
  description: "Sign in to your Krikbuzz Live account to follow real-time cricket matches.",
};

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
