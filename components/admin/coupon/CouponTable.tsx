"use client";

import { useState } from "react";
import type { Coupon, CouponBatch, CouponListItem } from "@/app/types/coupon";
import { ChevronDown, ChevronRight, Copy, Layers, Loader2, Pencil, Ticket, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { couponStatus, describeDiscount, describeValidity, type CouponStatus } from "./couponFormat";
import { useCouponBatch } from "@/hooks/useCoupons";
import { getErrorMessage } from "@/lib/utils";

const STATUS_STYLES: Record<CouponStatus, string> = {
  active: "bg-green-100 text-green-700 border-green-200",
  off: "bg-neutral-100 text-neutral-600 border-neutral-200",
  expired: "bg-red-100 text-red-700 border-red-200",
  scheduled: "bg-blue-100 text-blue-700 border-blue-200",
  "used up": "bg-amber-100 text-amber-800 border-amber-200",
};

async function copyCode(code: string) {
  try {
    await navigator.clipboard.writeText(code);
    toast.success(`Code ${code} copied`);
  } catch {
    toast.error("Could not copy the code");
  }
}

function StatusBadge({ coupon }: { coupon: Coupon }) {
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-bold uppercase tracking-wide whitespace-nowrap ${STATUS_STYLES[couponStatus(coupon)]}`}
    >
      {couponStatus(coupon)}
    </span>
  );
}

function usedText(coupon: Coupon) {
  return `${coupon.usage.redeemed}${coupon.usageLimit !== null ? ` / ${coupon.usageLimit}` : ""}`;
}

/**
 * "expired" when every code that is not used up is past its end date; "scheduled" when the batch's
 * start date (set for all its codes) is still ahead. Shown whatever is switched on.
 */
function batchDateStatus(batch: CouponBatch, now: Date = new Date()): "expired" | "scheduled" | null {
  // Counted over every code by the server, so one code edited on its own does not mark the whole batch.
  if (batch.expiredCount > 0 && batch.usedUpCount + batch.expiredCount === batch.codeCount) return "expired";
  if (batch.sample.startsAt && new Date(batch.sample.startsAt) > now) return "scheduled";
  return null;
}

/** "12 of 100 on": a batch has no single status, so it shows how many of its codes are switched on. */
function BatchOnCount({ batch }: { batch: CouponBatch }) {
  const dates = batchDateStatus(batch);
  const style =
    dates === "expired"
      ? STATUS_STYLES.expired
      : batch.activeCount === 0
        ? STATUS_STYLES.off
        : batch.activeCount === batch.codeCount && !dates
          ? STATUS_STYLES.active
          : STATUS_STYLES.scheduled; // the blue badge, borrowed for "some codes on" and "not started yet"
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-bold uppercase tracking-wide whitespace-nowrap ${style}`}
    >
      {dates === "expired" ? "expired" : `${dates === "scheduled" ? "scheduled, " : ""}${batch.activeCount} of ${batch.codeCount} on`}
    </span>
  );
}

/**
 * One button that switches every code of the batch off while any is on, and on when
 * all are off. Turning on leaves used-up and expired codes off (the server skips them);
 * an expired or fully used-up batch has no button.
 */
function BatchSwitchButton({
  batch,
  table,
  className,
}: {
  batch: CouponBatch;
  table: BatchTableProps;
  className: string;
}) {
  const turnOn = batch.activeCount === 0;
  // An expired or fully used-up batch cannot be used again; switching it on would change nothing.
  if (turnOn && batch.usedUpCount + batch.expiredCount === batch.codeCount) return null;
  return (
    <Button
      variant="outline"
      onClick={() => table.onBatchStatus(batch, turnOn)}
      disabled={table.batchBusyId === batch.id}
      className={`rounded-lg text-xs font-bold whitespace-nowrap text-[#914A8C] border-[#914A8C]/30 hover:bg-[#914A8C]/10 ${className}`}
      aria-label={`${turnOn ? "Turn all on" : "Turn all off"}: every code of ${batch.name}`}
    >
      {table.batchBusyId === batch.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      {turnOn ? "Turn all on" : "Turn all off"}
    </Button>
  );
}

/** The search, lower-cased, when it matched the batch by a code rather than by its name; otherwise null. */
function codeSearch(batch: CouponBatch, search: string | undefined): string | null {
  const term = search?.trim().toLowerCase();
  return term && !batch.name.toLowerCase().includes(term) ? term : null;
}

/** A new code search remounts the batch row, so a row already on screen opens on the codes searched for. */
function batchKey(batch: CouponBatch, search: string | undefined): string {
  return `${batch.id}:${codeSearch(batch, search) ?? ""}`;
}

/** The codes of an opened batch, loaded only once it is opened, listed with the same cards and rows as any coupon. */
function BatchCodes({ batch, table }: { batch: CouponBatch; table: BatchTableProps }) {
  const { data, isLoading, error } = useCouponBatch(batch.id);
  if (isLoading) {
    return (
      <span className="flex items-center gap-2 text-sm text-neutral-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading codes...
      </span>
    );
  }
  if (error || !data) {
    return <span className="text-sm text-red-600">{getErrorMessage(error, "Could not load the codes")}</span>;
  }
  // Found by one of its codes: list only the codes that match, so the one searched for is not lost among the rest.
  const term = codeSearch(batch, table.search);
  const coupons = term
    ? data.coupons.filter(
        (coupon) => coupon.code.toLowerCase().includes(term) || coupon.name.toLowerCase().includes(term)
      )
    : data.coupons;
  return (
    <>
      {term && (
        <p className="mb-2 text-xs font-semibold text-neutral-600">
          {coupons.length} of {batch.codeCount} codes match &ldquo;{table.search}&rdquo;
        </p>
      )}
      {coupons.length > 0 && (
        <CouponTable
          {...table}
          items={coupons.map((coupon) => ({ type: "coupon" as const, coupon }))}
          filtered={false}
        />
      )}
    </>
  );
}

/** When the batch was made, in Indian time: tells apart batches made with the same name and rules. */
function madeAt(batch: CouponBatch): string {
  return new Date(batch.createdAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function BatchTitle({ batch, open }: { batch: CouponBatch; open: boolean }) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <span className="min-w-0">
      <span className="flex items-start gap-1.5 font-bold text-neutral-800">
        <Chevron className="w-4 h-4 shrink-0 mt-0.5" />
        <Layers className="w-4 h-4 shrink-0 mt-0.5 text-[#914A8C]" />
        <span className="break-words">{batch.name}</span>
      </span>
      <span className="block pl-[2.6rem] text-xs text-neutral-600 font-medium">
        {batch.codeCount} codes · single use · made {madeAt(batch)}
      </span>
    </span>
  );
}

/** Phones: a batch is one card that opens to its codes. */
function BatchCard({ batch, table }: { batch: CouponBatch; table: BatchTableProps }) {
  // Opened at once when a search found the batch by one of its codes.
  const [open, setOpen] = useState(() => codeSearch(batch, table.search) !== null);
  return (
    <li className="bg-white/80 backdrop-blur-md rounded-2xl border border-[#914A8C]/25 shadow-sm p-4 space-y-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full flex flex-wrap items-start justify-between gap-x-3 gap-y-2 text-left cursor-pointer"
      >
        {/* The badge moves under a long name on narrow phones instead of squeezing it to one word a line. */}
        <span className="min-w-[12rem] flex-1">
          <BatchTitle batch={batch} open={open} />
        </span>
        <BatchOnCount batch={batch} />
      </button>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <div className="col-span-2">
          <dt className="text-[13px] font-bold uppercase tracking-wide text-neutral-600">Discount</dt>
          <dd className="font-semibold text-neutral-800">{describeDiscount(batch.sample)}</dd>
        </div>
        <div>
          <dt className="text-[13px] font-bold uppercase tracking-wide text-neutral-600">Valid</dt>
          <dd className="text-neutral-700">{describeValidity(batch.sample)}</dd>
        </div>
        <div>
          <dt className="text-[13px] font-bold uppercase tracking-wide text-neutral-600">Used</dt>
          <dd className="font-semibold text-neutral-800">
            {batch.redeemed} / {batch.codeCount}
            {batch.reserved > 0 && (
              <span className="block text-xs font-medium text-amber-700">{batch.reserved} in checkout</span>
            )}
          </dd>
        </div>
      </dl>
      <div className="flex items-center justify-end border-t border-[#914A8C]/10 pt-3">
        <BatchSwitchButton batch={batch} table={table} className="h-10" />
      </div>
      {open && (
        <div className="border-t border-[#914A8C]/10 pt-3">
          <BatchCodes batch={batch} table={table} />
        </div>
      )}
    </li>
  );
}

/** Wider screens: a batch is one row; opened, the row below lists its codes. */
function BatchRows({ batch, table }: { batch: CouponBatch; table: BatchTableProps }) {
  // Opened at once when a search found the batch by one of its codes.
  const [open, setOpen] = useState(() => codeSearch(batch, table.search) !== null);
  return (
    <>
      <tr className="border-b border-[#914A8C]/10 bg-[#914A8C]/[0.03] hover:bg-[#F8E7D2]/10 transition-colors">
        <td className="p-4 max-w-[16rem]">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="text-left cursor-pointer hover:text-[#914A8C]"
          >
            <BatchTitle batch={batch} open={open} />
          </button>
        </td>
        <td className="p-4 text-sm font-semibold text-neutral-700">{describeDiscount(batch.sample)}</td>
        <td className="p-4 text-sm text-neutral-600">{describeValidity(batch.sample)}</td>
        <td className="p-4 text-sm font-semibold text-neutral-700">
          {batch.redeemed} / {batch.codeCount}
          {batch.reserved > 0 && (
            <span className="block text-xs font-medium text-amber-700">{batch.reserved} in checkout</span>
          )}
        </td>
        <td className="p-4">
          <BatchOnCount batch={batch} />
        </td>
        <td className="p-4" colSpan={2}>
          <div className="flex justify-end">
            <BatchSwitchButton batch={batch} table={table} className="h-8" />
          </div>
        </td>
      </tr>
      {open && (
        <tr className="border-b border-[#914A8C]/10 bg-[#F8E7D2]/20">
          <td className="p-2" colSpan={7}>
            <BatchCodes batch={batch} table={table} />
          </td>
        </tr>
      )}
    </>
  );
}

interface CouponTableProps {
  items: CouponListItem[];
  /** The batch whose codes are being switched on or off, if any. */
  batchBusyId: string | null;
  onBatchStatus: (batch: CouponBatch, isActive: boolean) => void;
  togglingId: string | null;
  onEdit: (coupon: Coupon) => void;
  onDelete: (coupon: Coupon) => void;
  onToggle: (coupon: Coupon) => void;
  onAddFirst: () => void;
  /** True when a search or filter is active, so an empty list means no match. */
  filtered: boolean;
  /** The search typed, so a batch found by one of its codes can open on those codes. */
  search?: string;
}

/** What a batch passes on to the list of its codes: everything but the rows themselves. */
type BatchTableProps = Omit<CouponTableProps, "items" | "filtered">;

export function CouponTable({
  items,
  search,
  batchBusyId,
  onBatchStatus,
  togglingId,
  onEdit,
  onDelete,
  onToggle,
  onAddFirst,
  filtered,
}: CouponTableProps) {
  if (items.length === 0 && filtered) {
    return (
      <div className="bg-white/80 backdrop-blur-md rounded-3xl border-2 border-dashed border-[#914A8C]/25 p-10 text-center shadow-sm">
        <h3 className="text-lg font-bold text-neutral-800 mb-1">No coupons match</h3>
        <p className="text-sm text-neutral-500 font-medium">
          Try a different search, or choose All statuses.
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-white/80 backdrop-blur-md rounded-3xl border-2 border-dashed border-[#914A8C]/25 p-12 text-center shadow-sm flex flex-col items-center justify-center min-h-[360px]">
        <div className="w-16 h-16 rounded-full bg-[#914A8C]/10 flex items-center justify-center text-[#914A8C] mb-4 shadow-inner">
          <Ticket className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-neutral-800 tracking-wide mb-2">
          No Coupons Found
        </h3>
        <p className="text-sm text-neutral-500 max-w-sm mx-auto mb-6 font-medium leading-relaxed">
          Create a coupon code that customers can apply at checkout.
        </p>
        <button
          onClick={onAddFirst}
          className="px-6 py-3 rounded-xl bg-[#914A8C] hover:bg-[#914A8C]/90 text-white font-bold text-sm shadow-md transition-all duration-200 hover:scale-[1.02] cursor-pointer"
        >
          + Add Coupon
        </button>
      </div>
    );
  }

  const toggleLabel = (coupon: Coupon) => `${coupon.isActive ? "Deactivate" : "Activate"} ${coupon.code}`;

  // A batch renders its own card or row; `coupon` is set for it only so the coupon markup below keeps reading `coupon`.
  const table: BatchTableProps = { batchBusyId, onBatchStatus, togglingId, onEdit, onDelete, onToggle, onAddFirst, search };
  const rows = items.map((item) =>
    item.type === "batch" ? { coupon: item.batch.sample, batch: item.batch } : { coupon: item.coupon, batch: null }
  );

  return (
    <>
      {/* Phones: one card per coupon, so nothing sits off-screen. */}
      <ul className="sm:hidden space-y-3">
        {rows.map(({ coupon, batch }) => batch ? <BatchCard key={batchKey(batch, search)} batch={batch} table={table} /> : (
          <li
            key={coupon.id}
            className="bg-white/80 backdrop-blur-md rounded-2xl border border-[#914A8C]/15 shadow-sm p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1 font-mono font-bold text-neutral-800">
                  <span className="break-all" title={coupon.code}>{coupon.code}</span>
                  <button
                    type="button"
                    onClick={() => copyCode(coupon.code)}
                    aria-label={`Copy code ${coupon.code}`}
                    title="Copy code"
                    className="shrink-0 h-10 w-10 -my-2 flex items-center justify-center rounded text-neutral-500 hover:text-[#914A8C] hover:bg-[#914A8C]/10 transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </p>
                <p className="text-sm text-neutral-600 font-medium break-words" title={coupon.name}>
                  {coupon.name}
                  {coupon.kind === "SINGLE_USE" ? " · single use" : ""}
                </p>
                {coupon.showAtCheckout && <p className="text-xs font-semibold text-[#914A8C]">Shown at checkout</p>}
                {coupon.firstOrderOnly && <p className="text-xs font-semibold text-[#914A8C]">First orders only</p>}
              </div>
              <StatusBadge coupon={coupon} />
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <div className="col-span-2">
                <dt className="text-[13px] font-bold uppercase tracking-wide text-neutral-600">Discount</dt>
                <dd className="font-semibold text-neutral-800">{describeDiscount(coupon)}</dd>
              </div>
              <div>
                <dt className="text-[13px] font-bold uppercase tracking-wide text-neutral-600">Valid</dt>
                <dd className="text-neutral-700">{describeValidity(coupon)}</dd>
              </div>
              <div>
                <dt className="text-[13px] font-bold uppercase tracking-wide text-neutral-600">Used</dt>
                <dd className="font-semibold text-neutral-800">
                  {usedText(coupon)}
                  {coupon.usage.reserved > 0 && (
                    <span className="block text-xs font-medium text-amber-700">
                      {coupon.usage.reserved} in checkout
                    </span>
                  )}
                </dd>
              </div>
            </dl>
            <div className="flex items-center justify-between gap-3 border-t border-[#914A8C]/10 pt-3">
              <label className="flex items-center gap-2 min-h-10 text-sm font-semibold text-neutral-700 cursor-pointer">
                <Switch
                  checked={coupon.isActive}
                  onCheckedChange={() => onToggle(coupon)}
                  disabled={togglingId === coupon.id}
                  className="data-[state=checked]:bg-[#914A8C]"
                  aria-label={toggleLabel(coupon)}
                />
                {coupon.isActive ? "On" : "Off"}
              </label>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => onEdit(coupon)}
                  className="h-10 w-10 rounded-lg text-neutral-600 hover:text-[#914A8C] hover:border-[#914A8C] transition-colors"
                  title="Edit Coupon"
                  aria-label={`Edit coupon ${coupon.code}`}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => onDelete(coupon)}
                  className="h-10 w-10 rounded-lg text-neutral-600 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                  title="Delete Coupon"
                  aria-label={`Delete coupon ${coupon.code}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden sm:block bg-white/80 backdrop-blur-md rounded-2xl border border-[#914A8C]/15 shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[860px]">
          <thead>
            <tr className="bg-[#F8E7D2]/40 border-b border-[#914A8C]/15 text-[#914A8C] text-[13px] uppercase tracking-wider font-bold">
              <th className="p-4">Code</th>
              <th className="p-4">Discount</th>
              <th className="p-4">Valid</th>
              <th className="p-4">Used</th>
              <th className="p-4">Status</th>
              <th className="p-4">On/off</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ coupon, batch }) => batch ? <BatchRows key={batchKey(batch, search)} batch={batch} table={table} /> : (
              <tr
                key={coupon.id}
                className="border-b border-[#914A8C]/10 hover:bg-[#F8E7D2]/10 transition-colors"
              >
                <td className="p-4 max-w-[16rem]">
                  <p className="flex items-center gap-1.5 font-mono font-bold text-neutral-800">
                    <span className="break-all" title={coupon.code}>{coupon.code}</span>
                    <button
                      type="button"
                      onClick={() => copyCode(coupon.code)}
                      aria-label={`Copy code ${coupon.code}`}
                      title="Copy code"
                      className="shrink-0 p-1 rounded text-neutral-400 hover:text-[#914A8C] hover:bg-[#914A8C]/10 transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </p>
                  <p className="text-xs text-neutral-600 font-medium break-words" title={coupon.name}>
                    {coupon.name}
                    {coupon.kind === "SINGLE_USE" ? " · single use" : ""}
                  </p>
                  {coupon.showAtCheckout && <p className="text-xs font-semibold text-[#914A8C]">Shown at checkout</p>}
                  {coupon.firstOrderOnly && <p className="text-xs font-semibold text-[#914A8C]">First orders only</p>}
                </td>
                <td className="p-4 text-sm font-semibold text-neutral-700">
                  {describeDiscount(coupon)}
                </td>
                <td className="p-4 text-sm text-neutral-600">{describeValidity(coupon)}</td>
                <td className="p-4 text-sm font-semibold text-neutral-700">
                  {usedText(coupon)}
                  {coupon.usage.reserved > 0 && (
                    <span className="block text-xs font-medium text-amber-700">
                      {coupon.usage.reserved} in checkout
                    </span>
                  )}
                </td>
                <td className="p-4">
                  <StatusBadge coupon={coupon} />
                </td>
                <td className="p-4">
                  <Switch
                    checked={coupon.isActive}
                    onCheckedChange={() => onToggle(coupon)}
                    disabled={togglingId === coupon.id}
                    className="data-[state=checked]:bg-[#914A8C]"
                    aria-label={toggleLabel(coupon)}
                  />
                </td>
                <td className="p-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => onEdit(coupon)}
                      className="h-8 w-8 rounded-lg text-neutral-600 hover:text-[#914A8C] hover:border-[#914A8C] transition-colors"
                      title="Edit Coupon"
                      aria-label={`Edit coupon ${coupon.code}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => onDelete(coupon)}
                      className="h-8 w-8 rounded-lg text-neutral-600 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                      title="Delete Coupon"
                      aria-label={`Delete coupon ${coupon.code}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
