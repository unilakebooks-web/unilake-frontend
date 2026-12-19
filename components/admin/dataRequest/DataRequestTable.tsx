import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatAdminDate, formatAdminDateTime } from "@/lib/utils";
import type { DataRequest, DataRequestStatus } from "@/app/types/dataRequest";

export const STATUS_LABELS: Record<DataRequestStatus, string> = {
  SCHEDULED: "Open",
  WAITING: "Waiting",
  RUNNING: "Running",
  DONE: "Done",
  FAILED: "Failed",
  REFUSED: "Refused",
  CANCELLED: "Cancelled",
};

const STATUS_CLASS: Record<DataRequestStatus, string> = {
  SCHEDULED: "bg-blue-50 text-blue-700 border-blue-200",
  WAITING: "bg-amber-50 text-amber-800 border-amber-200",
  RUNNING: "bg-amber-50 text-amber-800 border-amber-200",
  DONE: "bg-green-50 text-green-700 border-green-200",
  FAILED: "bg-red-50 text-red-700 border-red-200",
  REFUSED: "bg-neutral-100 text-neutral-600 border-neutral-200",
  CANCELLED: "bg-neutral-100 text-neutral-600 border-neutral-200",
};

const OPEN: DataRequestStatus[] = ["SCHEDULED", "WAITING", "RUNNING", "FAILED"];

const DAY_MS = 24 * 60 * 60 * 1000;
// ⚠️ ERASURE_STALE_RUN_MS in the backend config/dataRequests.ts: an older run may be started again.
const STALE_RUN_MS = 10 * 60 * 1000;

function DueCell({ request, now }: { request: DataRequest; now: number }) {
  const left = new Date(request.dueAt).getTime() - now;
  const days = Math.ceil(left / DAY_MS);
  return (
    <>
      <div className="whitespace-nowrap text-neutral-700">{formatAdminDate(request.dueAt)}</div>
      {OPEN.includes(request.status) &&
        (left < 0 ? (
          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-red-50 text-red-700 border-red-200">
            Overdue
          </span>
        ) : (
          <div className="text-xs text-neutral-500">
            {days} {days === 1 ? "day" : "days"} left
          </div>
        ))}
    </>
  );
}

export function DataRequestTable({
  requests,
  now,
  downloadingId,
  onErase,
  onDownload,
  onRefuse,
}: {
  requests: DataRequest[];
  /** When the list was read, for due dates and the waiting period. */
  now: number;
  downloadingId: string | null;
  onErase: (request: DataRequest) => void;
  onDownload: (request: DataRequest) => void;
  onRefuse: (request: DataRequest) => void;
}) {
  if (requests.length === 0) {
    return (
      <div className="bg-white/70 rounded-3xl border border-[#914A8C]/15 p-10 text-center text-sm text-neutral-500">
        No data requests to show.
      </div>
    );
  }

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 shadow-sm overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-[#914A8C] border-b border-[#914A8C]/15">
            <th className="px-4 py-3 font-bold">Customer</th>
            <th className="px-4 py-3 font-bold">Request</th>
            <th className="px-4 py-3 font-bold">Due</th>
            <th className="px-4 py-3 font-bold">Status</th>
            <th className="px-4 py-3 font-bold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => {
            const erase = request.type === "ERASE";
            const erased = request.emailAtRequest.startsWith("sha256:");
            const closed = request.status === "REFUSED" || request.status === "CANCELLED";
            const staleRun =
              request.status === "RUNNING" &&
              !!request.runStartedAt &&
              now - new Date(request.runStartedAt).getTime() > STALE_RUN_MS;
            const coolingOff = !!request.runAfter && new Date(request.runAfter).getTime() > now;

            return (
              <tr key={request.id} className="border-b border-neutral-100 last:border-0 align-top">
                <td className="px-4 py-3 min-w-[180px]">
                  {erased ? (
                    <span className="text-neutral-500">Deleted customer</span>
                  ) : (
                    <span className="font-semibold text-neutral-900 break-all">{request.emailAtRequest}</span>
                  )}
                  {!erased && !request.emailConfirmed && (
                    <div className="text-[11px] text-neutral-400">Address not verified</div>
                  )}
                  {!closed && request.notCovered.length > 0 && (
                    <div className="text-[11px] text-amber-800 mt-1 max-w-[260px]">
                      Not covered: {request.notCovered.join("; ")}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-neutral-900 whitespace-nowrap">
                    {erase ? "Delete data" : "Copy of data"}
                  </div>
                  <div className="text-xs text-neutral-500 whitespace-nowrap">
                    Asked {formatAdminDate(request.requestedAt)}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <DueCell request={request} now={now} />
                </td>
                <td className="px-4 py-3 min-w-[180px]">
                  <span
                    className={cn(
                      "inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border",
                      STATUS_CLASS[request.status]
                    )}
                  >
                    {STATUS_LABELS[request.status]}
                  </span>
                  {OPEN.includes(request.status) && coolingOff && (
                    <div className="text-xs text-neutral-500 mt-1">
                      Waiting period ends {formatAdminDateTime(request.runAfter)}
                    </div>
                  )}
                  {request.status === "RUNNING" && request.runStartedAt && (
                    <div className="text-xs text-neutral-500 mt-1">
                      Started {formatAdminDateTime(request.runStartedAt)}
                    </div>
                  )}
                  {request.doneAt && (
                    <div className="text-xs text-neutral-500 mt-1">{formatAdminDateTime(request.doneAt)}</div>
                  )}
                  {OPEN.includes(request.status) && request.attempts > 0 && (
                    <div className="text-xs text-neutral-500 mt-1">
                      Unfinished runs: {request.attempts}
                    </div>
                  )}
                  {request.waitReason && (
                    <div className="text-xs text-neutral-600 mt-1 break-words">{request.waitReason}</div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    {erase && !closed && request.status !== "DONE" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={request.status === "RUNNING" && !staleRun}
                        onClick={() => onErase(request)}
                        className="rounded-lg text-red-700"
                      >
                        Preview and delete
                      </Button>
                    )}
                    {!closed && !(erase && request.status === "DONE") && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={downloadingId !== null}
                        onClick={() => onDownload(request)}
                        className="rounded-lg"
                      >
                        {downloadingId === request.id ? (
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Download copy
                      </Button>
                    )}
                    {request.canCancel && (
                      <Button size="sm" variant="ghost" onClick={() => onRefuse(request)} className="rounded-lg">
                        Refuse
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
