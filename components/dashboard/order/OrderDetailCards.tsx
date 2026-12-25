"use client";

import Link from "next/link";
import { format } from "date-fns";
import { BookOpen, FileText, MapPin, Sparkles } from "lucide-react";
import type { UserOrderDetail } from "@/app/types/order";
import { formatPrice } from "@/lib/utils";
import { OrderStatusPill } from "./OrderStatusPill";
import { OrderCoverImage } from "./OrderCoverImage";
import { BillingDocumentList, BillingDocumentsError } from "./BillingDocuments";
import { useMyBillingDocuments } from "@/hooks/useBillingDocuments";
import { OrderDeletedNote, getOrderDeletion } from "./OrderDeletedNote";
import { orderCanHaveBills } from "@/lib/billingDocuments";

function Card({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="p-6 bg-white rounded-2xl border-2 border-[#914A8C]/20 shadow-sm">
      <div className="flex items-center gap-2 mb-4 text-[#914A8C]">
        {icon}
        <h2 className="font-bold text-sm">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export function OrderDetailCards({ order }: { order: UserOrderDetail }) {
  const { shipping, comic } = order;
  const { data: bills, isError: billsFailed, refetch: refetchBills } = useMyBillingDocuments();
  const documents = bills?.orders.find((group) => group.orderId === order.id)?.documents ?? [];

  const addressLines = [
    shipping.line1,
    shipping.line2,
    [shipping.city, shipping.state].filter(Boolean).join(", "),
    [shipping.zip, shipping.country].filter(Boolean).join(" "),
  ].filter(Boolean);

  const statusCode = order.publicStatus.code;
  // Automatic data deletion: no book to open for a deleted order (the note says why).
  const deletion = getOrderDeletion(order);

  // The "Your book" card - the customer's way back to their pages. Every link
  // goes to the preview page, which renders the right mode for the session on
  // its own:
  //   - AWAITING_SELECTION: still selectable, with the send-to-print section -
  //     nothing is printed until they commit it, so it must stay reachable;
  //   - PREPARING: live generation progress;
  //   - PROCESSING / SHIPPED / DELIVERED: already sent to print, so the preview
  //     is read-only - the printed variants only, no send-to-print.
  //
  // This card replaced the PDF download. The PDF is a print file for us, not a
  // customer deliverable; the read-only preview is how they see their book.
  //
  // No card for:
  //   - AWAITING_PAYMENT: the banner above these cards already links there;
  //   - CANCELLED: there is no book to return to.
  const bookCard =
    statusCode === "AWAITING_SELECTION"
      ? {
          message:
            "Almost there! Your pages are ready and waiting for you to send them to print.",
          label: "Finish your book",
          icon: BookOpen,
        }
      : statusCode === "PREPARING"
        ? {
            message:
              "We're creating the rest of your pages. You can watch them appear as they're made.",
            label: "View progress",
            icon: Sparkles,
          }
        : statusCode === "PROCESSING" || statusCode === "SHIPPED" || statusCode === "DELIVERED"
          ? {
              message: "See every page of your book, exactly as we're printing it.",
              label: "View your book",
              icon: BookOpen,
            }
          : null;

  return (
    <div className="space-y-6">
      <Card title="Your order" icon={<BookOpen className="w-4 h-4" />}>
        <div className="flex gap-5">
          {/* 107px long edge = the old 80px-wide 3:4 box's height. */}
          <OrderCoverImage
            generatedCover={order.generatedCover}
            comic={comic}
            filesDeleted={order.filesDeleted}
            longEdgePx={107}
          />
          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <h3 className="min-w-0 break-words font-bold text-gray-900 text-lg leading-tight">{comic.title}</h3>
              <OrderStatusPill status={order.publicStatus} className="max-w-full whitespace-normal" />
            </div>
            {order.refund && (
              <p className="text-sm font-medium text-gray-600">
                {order.refund.state === "FULL" ? "Refunded" : "Partly refunded"}:{" "}
                {formatPrice(order.refund.amount, order.currency)}
              </p>
            )}
            {order.shipmentIssue && (
              <p className="text-sm font-medium text-amber-800">{order.shipmentIssue.label}</p>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt className="text-gray-500">{statusCode === "AWAITING_PAYMENT" ? "Amount due" : order.cancellation ? "Amount you paid" : "Total paid"}</dt>
                <dd className="font-bold text-gray-900">
                  {formatPrice(order.amount, order.currency)}
                </dd>
                {order.couponCode && (
                  <dd className="text-xs text-gray-500 mt-0.5">
                    Coupon <span className="break-all">{order.couponCode}</span>: -{formatPrice(order.discountAmount, order.currency)}
                  </dd>
                )}
                {Number(order.previewAdvance) > 0 && (
                  <dd className="text-xs text-gray-500 mt-0.5">
                    Preview fee already paid: -{formatPrice(String(order.previewAdvance), order.currency)}
                  </dd>
                )}
                {Number(order.previewDiscount) > 0 && (
                  <dd className="text-xs text-gray-500 mt-0.5">
                    Preview discount: -{formatPrice(String(order.previewDiscount), order.currency)}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-gray-500">Cover</dt>
                <dd className="font-semibold text-gray-900 capitalize">
                  {order.coverType.toLowerCase()}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Ordered on</dt>
                <dd className="font-semibold text-gray-900">
                  {format(new Date(order.createdAt), "d MMM yyyy")}
                </dd>
              </div>
              {order.courierName && (
                <div>
                  <dt className="text-gray-500">Courier</dt>
                  <dd className="font-semibold text-gray-900">{order.courierName}</dd>
                </div>
              )}
              {order.trackingUrl && (
                <div>
                  <dt className="text-gray-500">Tracking</dt>
                  <dd>
                    <a
                      href={order.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#914A8C] underline"
                    >
                      Track your parcel
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </Card>

      {documents.length > 0 && (
        <Card title="Your bills" icon={<FileText className="w-4 h-4" />}>
          <BillingDocumentList documents={documents} />
        </Card>
      )}

      {billsFailed && !bills && orderCanHaveBills(order) && (
        <Card title="Your bills" icon={<FileText className="w-4 h-4" />}>
          <BillingDocumentsError onRetry={() => refetchBills()} />
        </Card>
      )}

      <Card title="Delivery address" icon={<MapPin className="w-4 h-4" />}>
        {shipping.name || addressLines.length ? (
          <div className="text-sm text-gray-600 space-y-1">
            {shipping.name && (
              <p className="font-bold text-gray-900 text-base">{shipping.name}</p>
            )}
            {addressLines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
            {shipping.phone && <p className="pt-1 text-gray-500">{shipping.phone}</p>}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No delivery address on this order.</p>
        )}
      </Card>

      {deletion && (
        <Card title="Your book" icon={<BookOpen className="w-4 h-4" />}>
          <p className="text-sm text-gray-600">
            <OrderDeletedNote kind={deletion} />
          </p>
        </Card>
      )}

      {bookCard && !deletion && (
        <Card title="Your book" icon={<BookOpen className="w-4 h-4" />}>
          <div className="space-y-3">
            <p className="text-sm text-gray-600">{bookCard.message}</p>
            <Link
              href={`/personalize/${order.sessionId}/preview`}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#914A8C] hover:bg-[#7a3e75] text-white font-bold text-sm rounded-xl transition-colors shadow-sm"
            >
              <bookCard.icon size={16} />
              {bookCard.label}
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
