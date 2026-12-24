"use client";

import { format } from "date-fns";
import { useOpenPage } from "@/hooks/useOpenPage";
import { PackageSearch } from "lucide-react";
import type { AdminOrderRow } from "@/app/types/order";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { twoDecimals } from "@/lib/utils";

export function OrderListTable({ orders }: { orders: AdminOrderRow[] }) {
  const { open, pendingHref } = useOpenPage();

  if (orders.length === 0) {
    return (
      <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 p-12 text-center flex flex-col items-center shadow-sm">
        <div className="w-16 h-16 rounded-full bg-[#F8E7D2] flex items-center justify-center mb-4">
          <PackageSearch className="w-8 h-8 text-[#914A8C]" />
        </div>
        <h3 className="text-xl font-bold text-neutral-900 mb-2">No orders found</h3>
        <p className="text-neutral-500 max-w-md">
          Nothing matches these filters. Try clearing the search or picking a different status.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#914A8C]/5 text-[#914A8C] font-semibold border-b border-[#914A8C]/10 uppercase text-[11px] tracking-wider">
            <tr>
              <th className="px-6 py-4 rounded-tl-3xl">Order</th>
              <th className="px-6 py-4 hidden md:table-cell">Customer</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 hidden lg:table-cell">Shipment</th>
              <th className="px-6 py-4 text-right">Amount</th>
              <th className="px-6 py-4 hidden sm:table-cell rounded-tr-3xl">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-neutral-700">
            {orders.map((order) => (
              <tr
                key={order.id}
                onClick={() => open(`/admin/orders/${order.id}`)}
                style={pendingHref === `/admin/orders/${order.id}` ? { opacity: 0.6, cursor: "wait" } : undefined}
                className="hover:bg-white/60 transition-colors cursor-pointer"
              >
                <td className="px-6 py-3">
                  <div className="flex items-center gap-3">
                    {/*
                      The generated page-1 cover. object-contain rather than
                      object-cover because page artwork has no fixed aspect
                      ratio - cropping a landscape cover to a portrait box would
                      cut the child's face out of the one image that exists to
                      show it. pointer-events-none keeps the whole row clickable.
                    */}
                    <div className="w-10 h-14 rounded-md overflow-hidden bg-neutral-100 border border-neutral-200 shrink-0 flex items-center justify-center">
                      {order.coverImageUrl ? (
                        <img
                          src={order.coverImageUrl}
                          alt=""
                          // 20 rows × ~250KB is 5MB if every one loads eagerly.
                          loading="lazy"
                          className="w-full h-full object-contain pointer-events-none"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-neutral-900 truncate max-w-[220px]">
                        {order.comicTitle}
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        {order.childName ? `for ${order.childName} · ` : ""}
                        <span className="font-mono">{order.id.slice(0, 8)}</span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-3 hidden md:table-cell">
                  <div className="font-semibold text-neutral-900 truncate max-w-[180px]">
                    {order.customerName ?? "-"}
                  </div>
                  <div className="text-xs text-neutral-500 truncate max-w-[180px]">
                    {order.customerEmail ?? order.customerPhone ?? "-"}
                  </div>
                </td>
                <td className="px-6 py-3">
                  <OrderStatusBadge status={order.status} courierOutcome={order.courierOutcome} courierDelivered={order.courierDelivered} />
                  {order.cancelPending && (
                    <span className="mt-1 block text-xs font-semibold text-red-700">
                      Cancellation not finished
                    </span>
                  )}
                  {order.refundState && order.refundState !== "NONE" && (
                    <span className="mt-1 block text-xs font-semibold text-amber-800">
                      {order.refundState === "FULL"
                        ? "Refunded"
                        : `Partly refunded (${order.currency} ${twoDecimals(order.refundedAmount)})`}
                    </span>
                  )}
                  {order.paidAfterDeletion && (
                    <span className="mt-1 block text-xs font-semibold text-red-700">
                      Paid after deletion
                    </span>
                  )}
                  {order.needsPaymentCheck && (
                    <span className="mt-1 block text-xs font-semibold text-red-700">
                      Check payment in Razorpay
                    </span>
                  )}
                  {order.sentToPrinterAt && (
                    <span className="mt-1 block text-xs text-neutral-500">
                      Sent to printer, {format(new Date(order.sentToPrinterAt), "MMM d, yyyy")}
                    </span>
                  )}
                </td>
                <td className="px-6 py-3 hidden lg:table-cell">
                  {order.awbNumber ? (
                    <div>
                      <div className="font-mono text-xs font-semibold text-neutral-900">
                        {order.awbNumber}
                      </div>
                      <div className="text-xs text-neutral-500 truncate max-w-[150px]">
                        {order.courierName ?? "-"}
                      </div>
                    </div>
                  ) : (
                    <span className="text-neutral-400">-</span>
                  )}
                </td>
                <td className="px-6 py-3 text-right whitespace-nowrap font-semibold text-neutral-900">
                  {order.currency} {twoDecimals(order.amount)}
                  {order.couponCode && (
                    <span className="block text-xs font-normal text-neutral-500">
                      {order.couponCode}
                    </span>
                  )}
                </td>
                <td className="px-6 py-3 hidden sm:table-cell whitespace-nowrap text-xs text-neutral-500">
                  {format(new Date(order.createdAt), "MMM d, yyyy")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
