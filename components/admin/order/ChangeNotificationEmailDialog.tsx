"use client";

import { useState } from "react";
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
import { getErrorMessage } from "@/lib/utils";

// ⚠️ A quick check only; the backend (changeNotificationEmailBodySchema in validators/order.schema.ts)
// decides, and its message is shown when it refuses.
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ChangeNotificationEmailDialog({
  orderId,
  currentEmail,
  open,
  onOpenChange,
}: {
  orderId: string;
  currentEmail: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { mutateAsync, isPending } = useChangeNotificationEmail(orderId);
  const [email, setEmail] = useState(currentEmail ?? "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const invalid = !LOOKS_LIKE_EMAIL.test(email.trim());

  const save = async () => {
    setErrorMessage(null);
    try {
      await mutateAsync({ email: email.trim() });
      onOpenChange(false);
      toast.success("Notification email updated");
    } catch (err) {
      setErrorMessage(getErrorMessage(err, "Failed to change the email"));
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
            Order emails (confirmation, shipping, tracking) will go to this address from now on.
            Emails already sent are not resent. The change is recorded in the activity log with
            your name.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5 mt-3">
          <Label htmlFor="notification-email" className="text-xs font-semibold text-neutral-700">
            New email address
          </Label>
          <Input
            id="notification-email"
            type="email"
            value={email}
            disabled={isPending}
            maxLength={254}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 rounded-xl bg-white border-neutral-200"
          />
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
            type="button"
            disabled={isPending || invalid}
            onClick={save}
            className="rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white font-semibold"
          >
            {isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
