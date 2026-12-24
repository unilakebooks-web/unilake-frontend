"use client";

import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrdersNeedingAttention, useRerunPaidSteps } from "@/hooks/useOrders";
import type {
  AttentionKey,
  AttentionOrder,
  RefundAttentionKey,
  RefundAttentionOrder,
} from "@/app/types/order";
import { formatPrice, getErrorMessage } from "@/lib/utils";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { RetryPdfButton } from "./RetryPdfButton";
import { RetryButton } from "@/components/shared/RetryButton";

const CATEGORIES: Record<AttentionKey, { title: string; help: string }> = {
  paidNotStarted: {
    title: "Paid, book not started",
    help: "The payment is recorded but the pages were never queued. Start the book again.",
  },
  bookFailed: {
    title: "Paid, book failed",
    help: "Paid pages failed, or the book fell back to the preview stage. Open the order and restart the pages.",
  },
  generationStuck: {
    title: "Pages stuck",
    help: "Paid pages have been generating for hours. Open the order and regenerate the missing ones. If none are missing, press \"Mark ready and email customer\" there.",
  },
  pdfFailed: {
    title: "Print file failed",
    help: "Every attempt to build the print file failed. Without a retry button the pages were deleted.",
  },
  printStalled: {
    title: "Printing stalled",
    help: "Sent to print but nothing has moved. Retry the print file where offered. Otherwise the file is built and the courier booking is waiting: open the order and ask the developer.",
  },
  latePayment: {
    title: "Check this payment",
    help: "Money arrived on an unpaid order, or twice on one order. The order page says whether it is refunded automatically.",
  },
  paidAfterDeletion: {
    title: "Paid after deletion",
    help: "Paid after the photo and pages were deleted, so no book can be made. Refund or ask for a new photo.",
  },
};

const REFUND_CATEGORIES: Record<RefundAttentionKey, { title: string; help: string }> = {
  cancelUnfinished: {
    title: "Cancellation not finished",
    help: "A cancellation started and did not finish. Open the order and cancel it again.",
  },
  courierBookingLive: {
    title: "Courier booking still live",
    help: "The order is cancelled but its courier booking could not be cancelled. Cancel it in the Shiprocket panel.",
  },
  refundMissing: {
    title: "Refund missing",
    help: "Cancelled and not paid back in full, or a refund failed. Open the order and refund it, or mark the failed refund as needing no further action. A failed refund of a replaced payment is refunded in Razorpay and then leaves this list.",
  },
  refundWaiting: {
    title: "Refund waiting for Razorpay",
    help: "Razorpay has not confirmed the request. It is sent again automatically; check it in Razorpay if it stays here.",
  },
  outsideRefund: {
    title: "Refunded in Razorpay",
    help: "Refunded outside this admin panel. Check that the order needs nothing more.",
  },
  disputeOpen: {
    title: "Payment disputed",
    help: "The customer's bank disputes the payment. Answer it in the Razorpay dashboard.",
  },
};

function RerunButton({ orderId }: { orderId: string }) {
  const rerun = useRerunPaidSteps(orderId);

  const handleClick = async () => {
    try {
      await rerun.mutateAsync();
      toast.success("The book has been started again.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not start the book."));
    }
  };

  return (
    <Button
      onClick={handleClick}
      disabled={rerun.isPending}
      className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold"
    >
      {rerun.isPending ? "Starting..." : "Start the book"}
    </Button>
  );
}

function Row({ kind, order }: { kind: AttentionKey; order: AttentionOrder }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/15">
      <div className="min-w-0">
        <Link
          href={`/admin/orders/${order.id}`}
          className="font-bold text-neutral-900 hover:text-[#914A8C] break-words"
        >
          {order.comicTitle}
        </Link>
        <p className="text-sm text-neutral-500">
          {format(new Date(order.createdAt), "d MMM yyyy")} · {formatPrice(order.amount, order.currency)} ·{" "}
          {order.id.slice(0, 8)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <OrderStatusBadge status={order.status} />
        {order.canRetryPdf && <RetryPdfButton orderId={order.id} />}
        {kind === "paidNotStarted" && <RerunButton orderId={order.id} />}
      </div>
    </li>
  );
}

function RefundRow({ order }: { order: RefundAttentionOrder }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/15">
      <div className="min-w-0">
        <Link
          href={`/admin/orders/${order.id}`}
          className="font-bold text-neutral-900 hover:text-[#914A8C] break-words"
        >
          {order.comicTitle}
        </Link>
        <p className="text-sm text-neutral-500">
          {format(new Date(order.createdAt), "d MMM yyyy")} · {formatPrice(order.amount, order.currency)} · refunded{" "}
          {formatPrice(order.refundedAmount, order.currency)} · {order.id.slice(0, 8)}
        </p>
      </div>
      <OrderStatusBadge status={order.status} />
    </li>
  );
}

export function AttentionList() {
  const { data, isLoading, error, refetch } = useOrdersNeedingAttention();

  if (isLoading) return <Skeleton className="h-24 w-full rounded-2xl bg-[#F8E7D2]/80" />;

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-3xl p-8 text-center text-red-800">
        <p className="mb-4">{getErrorMessage(error, "Failed to load the orders.")}</p>
        <RetryButton ui onRetry={() => refetch()} className="rounded-xl bg-red-600 hover:bg-red-700 text-white">
          Try Again
        </RetryButton>
      </div>
    );
  }

  const categories = (data?.categories ?? []).filter((category) => category.total > 0);
  const refundCategories = (data?.refundCategories ?? []).filter((category) => category.total > 0);
  const paidPreviews = data?.paidPreviews ?? [];
  if (categories.length === 0 && refundCategories.length === 0 && paidPreviews.length === 0) {
    return <p className="text-sm text-neutral-500">No orders are stuck.</p>;
  }

  return (
    <div className="space-y-6">
      {paidPreviews.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold text-neutral-900">Paid previews ({paidPreviews.length})</h2>
          <p className="text-sm text-neutral-500">
            Some extra pages failed, or a refund of the preview fee has not gone through. Open the book to
            see the pages; check a refund in Razorpay.
          </p>
          <ul className="space-y-2">
            {paidPreviews.map((preview) => (
              <li
                key={preview.id}
                className="p-4 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/15"
              >
                <Link
                  href={`/personalize/${preview.orderSessionId}/preview?view=admin`}
                  className="font-bold text-neutral-900 hover:text-[#914A8C] break-words"
                >
                  {preview.comicTitle}
                </Link>
                <p className="text-sm text-neutral-500">
                  {preview.paidAt ? `${format(new Date(preview.paidAt), "d MMM yyyy")} · ` : ""}
                  {formatPrice(preview.fee, "INR")} · {preview.status === "PAID" ? "failed pages or a stuck refund" : "stuck refund"} ·{" "}
                  {preview.id.slice(0, 8)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {refundCategories.map((category) => (
        <section key={category.key} className="space-y-2">
          <h2 className="font-bold text-neutral-900">
            {REFUND_CATEGORIES[category.key].title} ({category.total})
          </h2>
          <p className="text-sm text-neutral-500">{REFUND_CATEGORIES[category.key].help}</p>
          <ul className="space-y-2">
            {category.orders.map((order) => (
              <RefundRow key={order.id} order={order} />
            ))}
          </ul>
          {category.total > category.orders.length && (
            <p className="text-sm text-neutral-500">
              Showing the newest {category.orders.length} of {category.total}.
            </p>
          )}
        </section>
      ))}
      {categories.map((category) => (
        <section key={category.key} className="space-y-2">
          <h2 className="font-bold text-neutral-900">
            {CATEGORIES[category.key].title} ({category.total})
          </h2>
          <p className="text-sm text-neutral-500">{CATEGORIES[category.key].help}</p>
          <ul className="space-y-2">
            {category.orders.map((order) => (
              <Row key={order.id} kind={category.key} order={order} />
            ))}
          </ul>
          {category.total > category.orders.length && (
            <p className="text-sm text-neutral-500">
              Showing the newest {category.orders.length} of {category.total}.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
