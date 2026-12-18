import type { StaffActivityEntry } from "@/app/types/staffActivityLog";
import { cn, formatAdminDateTime } from "@/lib/utils";

function StatusBadge({ status }: { status: number }) {
  const closedEarly = status === 499;
  return (
    <span
      title={
        closedEarly
          ? "The browser disconnected before the response finished, so the action may still have been applied"
          : undefined
      }
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap",
        closedEarly
          ? "bg-neutral-100 text-neutral-600 border-neutral-200"
          : status < 400
            ? "bg-green-50 text-green-700 border-green-200"
            : "bg-red-50 text-red-700 border-red-200"
      )}
    >
      {closedEarly ? "Closed early" : status}
    </span>
  );
}

const EXTRA_TARGET_KEYS = ["oldEmailMasked", "newEmailMasked", "newRole"];

const TARGET_LABELS: Record<string, string> = {
  orderId: "Order",
  userId: "User",
  couponId: "Coupon",
};

function EmptyBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-white/70 rounded-3xl border border-[#914A8C]/15 p-10 text-center text-sm text-neutral-500">
      {children}
    </div>
  );
}

export function ActivityLogTable({
  entries,
  hasFilters,
}: {
  entries: StaffActivityEntry[];
  hasFilters: boolean;
}) {
  if (entries.length === 0) {
    // A page past the last one is reset to page 1 by the page itself, so only the two real empty states remain.
    if (!hasFilters) return <EmptyBox>No admin actions have been recorded yet.</EmptyBox>;
    return (
      <EmptyBox>
        <p>No actions match these filters.</p>
        <p className="text-xs mt-1">
          The route filter must match exactly, like /coupons/:id/status.
        </p>
      </EmptyBox>
    );
  }

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 shadow-sm overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-[#914A8C] border-b border-[#914A8C]/15">
            <th className="px-4 py-3 font-bold whitespace-nowrap">When (IST)</th>
            <th className="px-4 py-3 font-bold">Staff</th>
            <th className="px-4 py-3 font-bold">Action</th>
            <th className="px-4 py-3 font-bold">Record</th>
            <th className="px-4 py-3 font-bold">Result</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="border-b border-neutral-100 last:border-0 align-top">
              <td className="px-4 py-3 whitespace-nowrap text-neutral-700">
                {formatAdminDateTime(entry.createdAt)}
              </td>
              <td className="px-4 py-3 min-w-0">
                <div className="font-semibold text-neutral-900 break-words">
                  {entry.userName ?? "Removed account"}
                </div>
                {entry.userEmail && (
                  <div className="text-xs text-neutral-500 break-all">{entry.userEmail}</div>
                )}
                <div className="text-[11px] text-neutral-400">{entry.role}</div>
              </td>
              <td className="px-4 py-3">
                <span className="font-mono text-xs font-semibold text-neutral-900">{entry.method}</span>{" "}
                <span className="font-mono text-xs text-neutral-600 break-all">{entry.route}</span>
              </td>
              <td className="px-4 py-3 font-mono text-xs text-neutral-600 break-all">
                {entry.targets ? (
                  <>
                    {Object.entries(entry.targets)
                      .filter(([key]) => !EXTRA_TARGET_KEYS.includes(key))
                      .map(([key, value]) => (
                        <div key={key}>
                          {TARGET_LABELS[key] ?? key}: {value}
                        </div>
                      ))}
                    {(entry.targets.oldEmailMasked || entry.targets.newEmailMasked) && (
                      <div>
                        Email: {entry.targets.oldEmailMasked ?? "(none)"} to{" "}
                        {entry.targets.newEmailMasked ?? "(none)"}
                      </div>
                    )}
                    {entry.targets.newRole && <div>New role: {entry.targets.newRole}</div>}
                  </>
                ) : (
                  <span className="text-neutral-400">-</span>
                )}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={entry.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
