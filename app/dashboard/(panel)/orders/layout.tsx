import type { Metadata } from "next";

// The orders screens are client components, so the tab title lives here.
export const metadata: Metadata = {
  title: "My Orders",
};

export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
