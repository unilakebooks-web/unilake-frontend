"use client";

import { useAuth } from "@/app/hooks/useAuth";
import { UserRole } from "@/app/types/auth";
import { BillingDocumentsLedger } from "@/components/admin/billing/BillingDocumentsLedger";

export default function BillingDocumentsAdminPage() {
  const { user } = useAuth();
  const isMaster = user?.role === UserRole.ADMIN;

  return (
    <div className="space-y-6 max-w-6xl mx-auto py-2">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Bills and receipts</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Every Bill of Supply, Receipt Voucher, Tax Invoice, Refund Voucher and Credit Note, with its number,
          the customer and the state it was issued for.
        </p>
      </div>
      {isMaster ? (
        <BillingDocumentsLedger />
      ) : (
        <p className="text-sm text-neutral-500">Only the main admin can see the bills and receipts.</p>
      )}
    </div>
  );
}
