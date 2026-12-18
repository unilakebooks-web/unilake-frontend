import type { Metadata } from "next";

// The my data screen is a client component, so the tab title lives here.
export const metadata: Metadata = {
  title: "My Data",
};

export default function MyDataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
