"use client";

import { useState } from "react";
import { AlertCircle, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDataRequests, useExportDataRequest } from "@/hooks/useDataRequests";
import { DATA_REQUEST_STATUSES, type DataRequest, type DataRequestStatus } from "@/app/types/dataRequest";
import { CreateRequestDialog } from "@/components/admin/dataRequest/CreateRequestDialog";
import { DataRequestTable, STATUS_LABELS } from "@/components/admin/dataRequest/DataRequestTable";
import { EraseDialog } from "@/components/admin/dataRequest/EraseDialog";
import { RefuseDialog } from "@/components/admin/dataRequest/RefuseDialog";
import { OrderPagination } from "@/components/admin/order/OrderPagination";
import { getErrorMessage } from "@/lib/utils";
import { RetryButton } from "@/components/shared/RetryButton";

const PAGE_SIZE = 20;

function downloadJson(data: unknown, fileName: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

// Master admins only: the admin layout keeps a sub-admin on the order pages, and the backend refuses
// these requests to anyone but a Master admin.
export default function DataRequestsAdminPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<DataRequestStatus | undefined>(undefined);
  const [creating, setCreating] = useState(false);
  const [erasing, setErasing] = useState<DataRequest | null>(null);
  const [refusing, setRefusing] = useState<DataRequest | null>(null);

  const { data, dataUpdatedAt, isLoading, error, refetch } = useDataRequests({
    status,
    page,
    pageSize: PAGE_SIZE,
  });
  const download = useExportDataRequest();

  // A page past the last one (a filter narrowed the list) goes back to page 1.
  const pastLastPage = !!data && data.requests.length === 0 && data.pagination.total > 0 && page > 1;
  if (pastLastPage) setPage(1);

  const onDownload = async (request: DataRequest) => {
    try {
      const bundle = await download.mutateAsync(request.id);
      downloadJson(bundle, `customer-data-${request.id.slice(0, 8)}.json`);
      toast.success("Copy downloaded. The photo links in it work for 15 minutes.");
      if (bundle.notCovered?.length) {
        toast.warning(`Not in this copy (address not verified): ${bundle.notCovered.join("; ")}`);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to download the copy"));
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto py-2">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Data requests</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Customers asking for a copy of their data or to have it deleted.
            Answer each one within 30 days.
          </p>
        </div>
        <Button
          onClick={() => setCreating(true)}
          className="rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white"
        >
          <Plus className="w-4 h-4 mr-2" /> New request
        </Button>
      </div>

      <Select
        value={status ?? "ALL"}
        onValueChange={(value) => {
          setStatus(!value || value === "ALL" ? undefined : (value as DataRequestStatus));
          setPage(1);
        }}
      >
        <SelectTrigger aria-label="Status" className="w-full sm:w-[220px] h-10 rounded-xl bg-white border-neutral-200 font-medium">
          <SelectValue>
            {(value: string) =>
              value === "ALL" ? "All statuses" : STATUS_LABELS[value as DataRequestStatus]
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All statuses</SelectItem>
          {DATA_REQUEST_STATUSES.map((value) => (
            <SelectItem key={value} value={value}>
              {STATUS_LABELS[value]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-3xl p-8 text-center text-red-800 flex flex-col items-center">
          <AlertCircle className="w-10 h-10 text-red-500 mb-3" />
          <h3 className="font-bold text-lg mb-1">Failed to load data requests</h3>
          <p className="text-sm text-red-600 mb-5">{getErrorMessage(error, "Unknown error")}</p>
          <RetryButton
            ui
            onRetry={() => refetch()}
            className="rounded-xl bg-red-600 hover:bg-red-700 text-white"
            icon={RefreshCw}
            iconClassName="w-4 h-4 mr-2"
          >
            Try again
          </RetryButton>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl bg-[#F8E7D2]/80" />
          ))}
        </div>
      ) : data ? (
        <>
          <DataRequestTable
            requests={data.requests}
            now={dataUpdatedAt}
            downloadingId={download.isPending ? (download.variables ?? null) : null}
            onErase={setErasing}
            onDownload={onDownload}
            onRefuse={setRefusing}
          />
          <OrderPagination pagination={data.pagination} onPageChange={setPage} itemLabel="requests" />
        </>
      ) : null}

      {creating && <CreateRequestDialog onClose={() => setCreating(false)} />}
      {erasing && <EraseDialog request={erasing} now={dataUpdatedAt} onClose={() => setErasing(null)} />}
      {refusing && <RefuseDialog request={refusing} onClose={() => setRefusing(null)} />}
    </div>
  );
}
