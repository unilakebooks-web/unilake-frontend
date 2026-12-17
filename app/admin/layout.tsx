import type { Metadata } from "next";

// The admin screens are client components, so the tab title lives here.
export const metadata: Metadata = {
  title: "Admin",
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
