"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChangeNotificationEmail } from "@/hooks/useOrders";
import { getErrorCode, getErrorMessage } from "@/lib/utils";

// ⚠️ A quick check only; the backend (changeNotificationEmailBodySchema in validators/order.schema.ts)
// decides, and its message is shown when it refuses.
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ChangeNotificationEmailDialog({
  orderId,
  currentEmail,
  open,
  onOpenChange,
  onOrderCancelled,
}: {
  orderId: string;
  currentEmail: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called when the backend refuses because the order changed meanwhile; the dialog closes once it resolves. */
  onOrderCancelled?: () => void | Promise<void>;
}) {
  const { mutateAsync, isPending } = useChangeNotificationEmail(orderId);
  const [email, setEmail] = useState(currentEmail ?? "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // The input is disabled while saving, which drops focus; bring it back when a save fails.
  useEffect(() => {
    if (errorMessage && !isPending) inputRef.current?.focus();
  }, [errorMessage, isPending]);
  const trimmed = email.trim();
  const invalid = !LOOKS_LIKE_EMAIL.test(trimmed);
  const unchanged = trimmed.toLowerCase() === (currentEmail ?? "").trim().toLowerCase();
  const reason = trimmed === "" ? null : invalid ? "Enter a valid email address" : unchanged ? "This is already the notification email" : null;

  const save = async () => {
    if (invalid || unchanged) return;
    setErrorMessage(null);
    try {
      await mutateAsync({ email: trimmed });
      onOpenChange(false);
      toast.success("Notification email updated");
    } catch (err) {
      // "Validation failed - email: Invalid email" reads better as just the part after the dash.
      const raw = getErrorMessage(err, "Failed to change the email");
      const afterDash = raw.split(/\s[-\u2013\u2014]\s/).slice(1).join(" ").replace(/^\w+:\s*/, "");
      const message = afterDash.trim() || raw;
      if (getErrorCode(err) === "CONFLICT") {
        // The order changed meanwhile: close and let the page decide where focus goes.
        toast.error(message);
        await onOrderCancelled?.();
        onOpenChange(false);
        return;
      }
      setErrorMessage(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={isPending ? undefined : onOpenChange}>
      <DialogContent
        showCloseButton={!isPending}
        className="sm:max-w-md bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6"
      >
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-bold text-neutral-900">
            Change notification email
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-500 font-medium">
            This changes where our emails about this order go. Emails already sent are not resent,
            and the courier keeps the address it already has.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
        <div className="space-y-1.5 mt-3">
          <Label htmlFor="notification-email" className="text-xs font-semibold text-neutral-700">
            New email address
          </Label>
          <Input
            id="notification-email"
            ref={inputRef}
            type="email"
            value={email}
            disabled={isPending}
            maxLength={254}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 rounded-xl bg-white border-neutral-200"
          />
          {reason && <p className="text-xs text-red-600 font-medium">{reason}</p>}
          {errorMessage && <p className="text-xs text-red-600 font-medium">{errorMessage}</p>}
        </div>

        <DialogFooter className="mt-4 gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
            className="rounded-xl"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isPending || invalid || unchanged}
            className="rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white font-semibold"
          >
            {isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
