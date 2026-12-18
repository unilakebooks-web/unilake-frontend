import { toast } from "sonner";
import { useCancelMyErasure } from "@/hooks/useMyData";
import { Button } from "@/components/ui/button";
import type { DataRequestStatus, ErasureBlocker, MyErasureRequest } from "@/app/types/dataRequest";
import { ErasureBlockers } from "./ErasureBlockers";
import { MyDataError } from "./MyDataError";

const STATUS_LABELS: Partial<Record<DataRequestStatus, string>> = {
  SCHEDULED: "Scheduled",
  WAITING: "On hold",
  RUNNING: "Being deleted now",
  FAILED: "Not finished yet. Our team will complete it.",
};

// The same day as in the email we send, wherever the customer is.
const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

interface ErasureStatusProps {
  request: MyErasureRequest;
  blockers: ErasureBlocker[];
}

export function ErasureStatus({ request, blockers }: ErasureStatusProps) {
  const cancel = useCancelMyErasure();

  const handleCancel = () => {
    cancel.mutate(undefined, {
      onSuccess: () => toast.success("Your deletion request has been cancelled"),
    });
  };

  const rows = [
    ["Status", STATUS_LABELS[request.status] ?? request.status],
    ["Asked on", formatDate(request.requestedAt)],
    ...(request.runAfter ? [["Deleted on or after", formatDate(request.runAfter)]] : []),
    ["Due by", formatDate(request.dueAt)],
  ];

  return (
    <div className="space-y-4">
      <dl className="p-4 bg-[#F8E7D2]/60 rounded-2xl text-sm space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col sm:flex-row sm:gap-3">
            <dt className="sm:w-44 text-gray-600">{label}</dt>
            <dd className="font-semibold text-gray-900">{value}</dd>
          </div>
        ))}
      </dl>

      {blockers.length > 0 ? (
        <ErasureBlockers title="This has to be sorted out before we can delete your data:" blockers={blockers} />
      ) : (
        request.waitReason && (
          <p className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-sm text-amber-800">
            {request.waitReason}
          </p>
        )
      )}

      {request.canCancel ? (
        <Button
          type="button"
          variant="outline"
          onClick={handleCancel}
          disabled={cancel.isPending}
          className="w-full sm:w-auto h-11 px-5 rounded-xl font-bold border-[#914A8C] text-[#914A8C] cursor-pointer"
        >
          {cancel.isPending ? "Cancelling…" : "Cancel my request"}
        </Button>
      ) : (
        <p className="text-sm text-gray-600">This request can no longer be cancelled.</p>
      )}

      {cancel.error && <MyDataError error={cancel.error} fallback="Could not cancel your request." />}
    </div>
  );
}
