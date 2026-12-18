"use client";

import { useCallback, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStaffActivityLog } from "@/hooks/useStaffActivityLog";
import type { StaffActivityFilters, StaffActivityStaff } from "@/app/types/staffActivityLog";
import { ActivityLogPageHeader } from "@/components/admin/activityLog/ActivityLogPageHeader";
import { ActivityLogFilters } from "@/components/admin/activityLog/ActivityLogFilters";
import { ActivityLogTable } from "@/components/admin/activityLog/ActivityLogTable";
import { OrderPagination } from "@/components/admin/order/OrderPagination";

const PAGE_SIZE = 50;

function ActivityLogSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between p-4 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/15"
        >
          <div className="space-y-2">
            <Skeleton className="h-5 w-56 bg-[#F8E7D2]/80" />
            <Skeleton className="h-4 w-36 bg-[#F8E7D2]/60" />
          </div>
          <Skeleton className="h-6 w-12 rounded-full bg-[#F8E7D2]/80" />
        </div>
      ))}
    </div>
  );
}

// Master admins only: the admin layout keeps a sub-admin on the order pages, and the backend refuses
// the log to anyone but a Master admin.
export default function ActivityLogPage() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Omit<StaffActivityFilters, "page" | "pageSize">>({});

  const { data, isLoading, error, refetch } = useStaffActivityLog({
    ...filters,
    page,
    pageSize: PAGE_SIZE,
  });

  // A page past the last one (rows were removed, or a filter narrowed the log) goes back to page 1.
  const pastLastPage = !!data && data.entries.length === 0 && data.pagination.total > 0 && page > 1;
  if (pastLastPage) setPage(1);

  // Kept between loads so the staff filter does not empty while a new page is fetched.
  const [staff, setStaff] = useState<StaffActivityStaff[]>([]);
  if (data && data.staff !== staff) setStaff(data.staff);

  // Stable - ActivityLogFilters lists it in a debounce effect's dependencies.
  const handleFiltersChange = useCallback(
    (next: Omit<StaffActivityFilters, "page" | "pageSize">) => {
      setFilters(next);
      setPage(1); // A narrower result set makes the old page number meaningless.
    },
    []
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto py-2">
      <ActivityLogPageHeader total={data?.pagination.total} />

      <ActivityLogFilters staff={staff} onFiltersChange={handleFiltersChange} />

      {isLoading ? (
        <ActivityLogSkeleton />
      ) : (
        <>
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-3xl p-8 text-center text-red-800 flex flex-col items-center">
              <AlertCircle className="w-10 h-10 text-red-500 mb-3" />
              <h3 className="font-bold text-lg mb-1">Failed to load the activity log</h3>
              <p className="text-sm text-red-600 mb-5">
                {(error as { message?: string })?.message || "Network error"}
              </p>
              <Button
                onClick={() => refetch()}
                className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                Try Again
              </Button>
            </div>
          )}
          {data && (
            <>
              <ActivityLogTable
                entries={data.entries}
                total={data.pagination.total}
                hasFilters={Object.values(filters).some(Boolean)}
                onFirstPage={() => setPage(1)}
              />
              <OrderPagination
                pagination={data.pagination}
                onPageChange={setPage}
                itemLabel="actions"
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
