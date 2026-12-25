import { useState } from "react";
import { toast } from "sonner";
import { useMyErasure, useRequestMyErasure } from "@/hooks/useMyData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErasureBlockers } from "./ErasureBlockers";
import { ErasureStatus } from "./ErasureStatus";
import { MyDataError } from "./MyDataError";

const CONFIRM_WORD = "DELETE";

export function DeleteDataCard() {
  const { data, isLoading, error, refetch } = useMyErasure();
  const ask = useRequestMyErasure();
  const [typed, setTyped] = useState("");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (typed !== CONFIRM_WORD) return;
    ask.mutate(undefined, {
      onSuccess: () => {
        setTyped("");
        toast.success("We have received your request");
      },
    });
  };

  return (
    <section className="space-y-4 p-5 sm:p-6 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/20 shadow-sm">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[#914A8C]">Delete my data</h2>
        <p className="text-sm text-gray-700">
          We wait 7 days after you ask, and you can cancel during that time. After deletion you are
          signed out, and it cannot be undone. Download your data first if you want a copy.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 text-sm text-gray-700">
        <div>
          <h3 className="font-bold text-gray-900 mb-1">What is removed</h3>
          <ul className="list-disc pl-5 space-y-1">
            <li>Your account name, email and sign-in</li>
            <li>Saved addresses and shared book links</li>
            <li>Children&apos;s names, ages, photos and book pages</li>
            <li>Your name, street address, phone number and email on past orders</li>
          </ul>
        </div>
        <div>
          <h3 className="font-bold text-gray-900 mb-1">What is kept</h3>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              For each order: amounts, dates, bill number, coupon, payment ids, state, city, pin code
              and country
            </li>
            <li>
              The bills and receipts we issued to you (receipts, bills of supply, tax invoices, refund vouchers and credit notes),
              with the name and address printed on them, for 8 years, as the tax law requires
            </li>
            <li>A record of coupons you used</li>
            <li>The list of addresses that asked us to stop emails</li>
          </ul>
        </div>
      </div>

      <p className="text-xs text-gray-600">
        Our payment and delivery partners keep their own records. Reviews and feedback are not removed
        automatically. If your email address is not verified, books started without signing in,
        contact form messages and some email records are not covered. For any of these, write to
        support@unilakekids.com.
      </p>

      {isLoading ? (
        <Skeleton className="h-24 w-full rounded-2xl bg-[#F8E7D2]/80" />
      ) : !data ? (
        <MyDataError error={error} fallback="Could not check your request." onRetry={() => refetch()} />
      ) : data.request ? (
        <ErasureStatus request={data.request} blockers={data.blockers} />
      ) : data.blockers.length > 0 ? (
        <ErasureBlockers title="You cannot ask for deletion yet:" blockers={data.blockers} />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <Label htmlFor="confirm-delete" className="text-gray-900">
            Type {CONFIRM_WORD} to confirm
          </Label>
          <Input
            id="confirm-delete"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="h-11 sm:max-w-xs rounded-xl bg-white"
          />
          <Button
            type="submit"
            variant="destructive"
            disabled={typed !== CONFIRM_WORD || ask.isPending}
            className="w-full sm:w-auto h-11 px-5 rounded-xl font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
          >
            {ask.isPending ? "Sending…" : "Ask to delete my data"}
          </Button>
        </form>
      )}

      {ask.error && <MyDataError error={ask.error} fallback="Could not send your request." />}
    </section>
  );
}
