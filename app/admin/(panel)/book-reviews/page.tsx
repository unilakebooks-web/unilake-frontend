"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useAdminBookReviews, useDeleteBookReview, useSetBookReviewStatus } from "@/hooks/useBookReviews";
import type { AdminBookReview, AdminBookReviewFilters } from "@/app/types/bookReview";
import { BookReviewFilters, type BookReviewFilterValues } from "@/components/admin/bookReview/BookReviewFilters";
import { BookReviewList } from "@/components/admin/bookReview/BookReviewList";
import { BookReviewDeleteDialog } from "@/components/admin/bookReview/BookReviewDeleteDialog";
import { OrderPagination } from "@/components/admin/order/OrderPagination";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/utils";
import { RetryButton } from "@/components/shared/RetryButton";

const PAGE_SIZE = 20;

export default function BookReviewsAdminPage() {
  const [filters, setFilters] = useState<BookReviewFilterValues>({ status: "ALL", rating: "ALL", comicId: "ALL" });
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<AdminBookReview | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const query: AdminBookReviewFilters = {
    status: filters.status === "ALL" ? undefined : filters.status,
    rating: filters.rating === "ALL" ? undefined : Number(filters.rating),
    comicId: filters.comicId === "ALL" ? undefined : filters.comicId,
    page,
    pageSize: PAGE_SIZE,
  };
  const { data, isLoading, isError, error, refetch } = useAdminBookReviews(query);
  const setStatus = useSetBookReviewStatus();
  const deleteReview = useDeleteBookReview();

  const handleSetStatus = async (review: AdminBookReview, status: "PUBLISHED" | "HIDDEN") => {
    if (busyId) return;
    setBusyId(review.id);
    try {
      await setStatus.mutateAsync({ id: review.id, status });
      toast.success(status === "PUBLISHED" ? "Review published" : "Review hidden");
    } catch (err: unknown) {
      toast.error("Could not change status: " + getErrorMessage(err, "Network error"));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirm = async (id: string) => {
    try {
      await deleteReview.mutateAsync(id);
      toast.success("Review deleted");
    } catch (err: unknown) {
      toast.error("Failed to delete: " + getErrorMessage(err, "Server error"));
      throw err;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-2">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Book Reviews</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Reviews written by buyers through the link in the review request email. A new review waits here until you
          publish it. Only published reviews of 4 stars or more appear on the book page, newest first. Hide takes a
          review off the website and keeps it.
        </p>
      </div>

      <BookReviewFilters
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
      />

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-5 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/15 space-y-3">
              <Skeleton className="h-5 w-48 bg-[#F8E7D2]/80" />
              <Skeleton className="h-4 w-32 bg-[#F8E7D2]/60" />
              <Skeleton className="h-4 w-full max-w-xl bg-[#F8E7D2]/60" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-3xl p-8 text-center text-red-800 flex flex-col items-center">
          <AlertCircle className="w-10 h-10 text-red-500 mb-3" />
          <h3 className="font-bold text-lg mb-1">Failed to load reviews</h3>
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
        <>
          <BookReviewList
            reviews={data?.reviews ?? []}
            busyId={busyId}
            hasFilters={filters.status !== "ALL" || filters.rating !== "ALL" || filters.comicId !== "ALL"}
            onSetStatus={handleSetStatus}
            onDelete={(target) => setDeleteTarget(target)}
          />
          {data && <OrderPagination pagination={data.pagination} onPageChange={setPage} itemLabel="reviews" />}
        </>
      )}

      <BookReviewDeleteDialog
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
