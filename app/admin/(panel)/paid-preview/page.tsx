"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PaidPreviewList } from "@/components/admin/paidPreview/PaidPreviewList";
import { PaidPreviewSettingsForm } from "@/components/admin/paidPreview/PaidPreviewSettingsForm";
import { usePaidPreviewSettings } from "@/hooks/usePaidPreview";
import { getErrorMessage } from "@/lib/utils";
import { RetryButton } from "@/components/shared/RetryButton";

export default function PaidPreviewAdminPage() {
  const { data: settings, isLoading, error, refetch } = usePaidPreviewSettings();

  return (
    <div className="space-y-6 max-w-4xl mx-auto py-2">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Paid preview</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Who bought a preview, then the fee, what it takes off the book, and the wording customers
          see.
        </p>
      </div>

      <PaidPreviewList />

      {isLoading ? (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 w-full rounded-3xl bg-[#F8E7D2]/80" />
          ))}
        </div>
      ) : !settings ? (
        <div className="bg-red-50 border border-red-200 rounded-3xl p-8 text-center text-red-800 flex flex-col items-center">
          <AlertCircle className="w-10 h-10 text-red-500 mb-3" />
          <h3 className="font-bold text-lg mb-1">Failed to load the settings</h3>
          <p className="text-sm text-red-600 mb-5">{getErrorMessage(error, "Unknown error")}</p>
          <RetryButton
            onRetry={() => refetch()}
            className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
            icon={RefreshCw}
            iconClassName="w-4 h-4"
          >
            Try Again
          </RetryButton>
        </div>
      ) : (
        <PaidPreviewSettingsForm settings={settings} />
      )}
    </div>
  );
}
