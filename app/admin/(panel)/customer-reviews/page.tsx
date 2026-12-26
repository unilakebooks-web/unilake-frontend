"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CustomerReview } from "@/app/types/customerReview";
import {
  useCustomerReviews,
  useToggleCustomerReviewStatus,
  useSetCustomerReviewWaitScreen,
  useDeleteCustomerReview,
  useReorderCustomerReviews,
} from "@/hooks/useCustomerReviews";

import { ReviewPageHeader } from "@/components/admin/customerReview/ReviewPageHeader";
import { ReviewTable } from "@/components/admin/customerReview/ReviewTable";
import { ReviewUploadModal } from "@/components/admin/customerReview/ReviewUploadModal";
import { ReviewDeleteDialog } from "@/components/admin/customerReview/ReviewDeleteDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, RefreshCw } from "lucide-react";
import { RetryButton } from "@/components/shared/RetryButton";
import { getErrorMessage } from "@/lib/utils";

export default function CustomerReviewsPage() {
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [deleteTarget, setDeleteTarget] = useState<CustomerReview | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const { data: reviews = [], isLoading, isError, error, refetch } = useCustomerReviews();
  const toggleStatus = useToggleCustomerReviewStatus();
  const setWaitScreen = useSetCustomerReviewWaitScreen();
  const deleteReview = useDeleteCustomerReview();
  const reorderReviews = useReorderCustomerReviews();

  // The order the admin has dragged to but not saved (ids), or null. Kept apart
  // from the server list so a hide, a delete or an upload (each refetches the
  // list) never throws away an unsaved drag.
  const [localOrder, setLocalOrder] = useState<string[] | null>(null);

  // The list as shown: the dragged order, with any video added meanwhile first
  // (where the site shows it) and any removed meanwhile left out.
  const orderedReviews = useMemo(() => {
    if (!localOrder) return reviews;
    const byId = new Map(reviews.map((r) => [r.id, r]));
    const dragged = localOrder
      .map((id) => byId.get(id))
      .filter((r): r is CustomerReview => r !== undefined);
    const added = reviews.filter((r) => !localOrder.includes(r.id));
    return [...added, ...dragged];
  }, [reviews, localOrder]);

  const isOrderDirty =
    localOrder !== null &&
    orderedReviews.map((r) => r.id).join(",") !== reviews.map((r) => r.id).join(",");

  const handleReorder = (next: CustomerReview[]) => {
    // A drag made while the save is in flight would be wiped by the saved answer
    // without a word, so it is ignored (the card snaps back).
    if (reorderReviews.isPending) return;
    const ids = next.map((r) => r.id);
    // Dragged back to the saved order: nothing is unsaved any more.
    setLocalOrder(ids.join(",") === reviews.map((r) => r.id).join(",") ? null : ids);
  };

  const handleSaveOrder = async () => {
    if (!isOrderDirty || reorderReviews.isPending) return;
    try {
      await reorderReviews.mutateAsync(orderedReviews.map((r) => r.id));
      setLocalOrder(null);
      toast.success("Order has been saved");
    } catch (err) {
      const failure = err as { code?: string; message?: string };
      // A 409 means the list changed since it was loaded (another admin added or
      // removed a video): reload it and start again from the saved order.
      if (failure.code === "CONFLICT") {
        toast.error("The video list changed while you were arranging it, so it was reloaded. Please arrange it again.");
        setLocalOrder(null);
        refetch();
      } else {
        toast.error("Could not save the new order: " + (failure.message || "Network error"));
      }
    }
  };

  const handleToggleStatus = async (id: string) => {
    if (togglingId) return;
    setTogglingId(id);
    try {
      const updated = await toggleStatus.mutateAsync(id);
      toast.success(
        updated.isActive
          ? "Review published (ACTIVE on storefront)"
          : "Review hidden from storefront"
      );
    } catch (err: any) {
      toast.error("Could not toggle review status: " + (err?.message || "Network error"));
    } finally {
      setTogglingId(null);
    }
  };

  const handleToggleWaitScreen = async (review: CustomerReview) => {
    if (togglingId) return;
    setTogglingId(review.id);
    try {
      const updated = await setWaitScreen.mutateAsync({
        id: review.id,
        showOnWaitScreen: review.showOnWaitScreen === false,
      });
      toast.success(
        updated.showOnWaitScreen
          ? "Video can show on the preview wait screen"
          : "Video removed from the preview wait screen"
      );
    } catch (err: unknown) {
      toast.error("Could not change the wait screen choice: " + getErrorMessage(err, "Network error"));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteConfirm = async (id: string) => {
    try {
      await deleteReview.mutateAsync(id);
      toast.success("Review has been deleted permanently");
    } catch (err: any) {
      toast.error("Failed to delete review: " + (err?.message || "Server error"));
      throw err;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-2">
      <ReviewPageHeader
        onAddClick={() => setIsUploadOpen(true)}
        isOrderDirty={isOrderDirty}
        isSavingOrder={reorderReviews.isPending}
        onSaveOrder={handleSaveOrder}
      />

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-4 p-5 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/15"
            >
              <div className="flex items-center gap-4 w-full">
                <Skeleton className="w-20 h-20 rounded-xl bg-[#F8E7D2]/80 shrink-0" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-5 w-48 bg-[#F8E7D2]/80" />
                  <Skeleton className="h-4 w-full max-w-md bg-[#F8E7D2]/60" />
                  <Skeleton className="h-4 w-3/4 max-w-sm bg-[#F8E7D2]/60" />
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <Skeleton className="h-6 w-12 rounded-full bg-[#F8E7D2]/80" />
                <Skeleton className="h-8 w-8 rounded-xl bg-[#F8E7D2]/80" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-3xl p-8 text-center text-red-800 flex flex-col items-center">
          <AlertCircle className="w-10 h-10 text-red-500 mb-3" />
          <h3 className="font-bold text-lg mb-1">Failed to load Customer Reviews</h3>
          <p className="text-sm text-red-600 mb-5">{error?.message || "Unknown error"}</p>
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
        <ReviewTable
          reviews={orderedReviews}
          onReorder={handleReorder}
          togglingId={togglingId}
          onToggleStatus={handleToggleStatus}
          onToggleWaitScreen={handleToggleWaitScreen}
          onDelete={(target) => setDeleteTarget(target)}
          onAddFirst={() => setIsUploadOpen(true)}
        />
      )}

      <ReviewUploadModal
        open={isUploadOpen}
        onOpenChange={setIsUploadOpen}
        onSuccess={() => refetch()}
      />

      <ReviewDeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        review={deleteTarget}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
