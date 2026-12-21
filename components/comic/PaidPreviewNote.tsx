"use client";

import { useAuth } from "@/app/hooks/useAuth";
import { usePublicPaidPreviewSettings, useUserPaidPreviews } from "@/hooks/usePaidPreview";
import { PAID_PREVIEW_COUNTRY } from "@/lib/paidPreview";
import { useCountryStore } from "@/stores/useCountryStore";

/**
 * One line by the free preview button of a book: that more of it can be seen
 * for a fee. India only, and not to someone holding an unused fee for this book.
 */
export default function PaidPreviewNote({ comicId }: { comicId: string }) {
  const { data: settings } = usePublicPaidPreviewSettings();
  const country = useCountryStore((state) => state.selectedCountry?.code);
  const { isAuthenticated } = useAuth();
  const { data: bought } = useUserPaidPreviews(isAuthenticated);

  if (!settings?.enabled || country !== PAID_PREVIEW_COUNTRY) return null;
  if (bought?.some((p) => p.comicId === comicId && p.status === "PAID")) return null;

  return <p className="mb-3 text-center text-sm text-gray-600 break-words">{settings.description}</p>;
}
