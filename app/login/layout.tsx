import type { Metadata } from "next";

// The login page is a client component, so the tab title lives here.
export const metadata: Metadata = {
  title: "Sign In",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
