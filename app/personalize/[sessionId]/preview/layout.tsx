import type { Metadata } from "next";

// The preview page is a client component, so its tab title lives here. A
// customer's book is private, so it also stays out of search indexes.
export const metadata: Metadata = {
  title: "Your Book Preview",
  robots: { index: false, follow: false },
};

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
