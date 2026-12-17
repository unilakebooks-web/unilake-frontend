import type { Metadata } from "next";

// The addresses screen is a client component, so the tab title lives here.
export const metadata: Metadata = {
  title: "My Addresses",
};

export default function AddressesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
