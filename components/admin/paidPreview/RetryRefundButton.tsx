"use client";

import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/app/hooks/useAuth";
import { UserRole } from "@/app/types/auth";
import { useRetryPaidPreviewRefund } from "@/hooks/usePaidPreview";
import { getErrorMessage } from "@/lib/utils";

/** Starts the refund of a fee again after the payment provider gave up on it. Master admin only. */
export function RetryRefundButton({ previewId }: { previewId: string }) {
  const { user } = useAuth();
  const { mutateAsync, isPending } = useRetryPaidPreviewRefund();
  if (user?.role !== UserRole.ADMIN) return null;

  const retry = async () => {
    try {
      await mutateAsync(previewId);
      toast.success("The refund is being sent again.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not retry the refund"));
    }
  };

  return (
    <Button type="button" size="sm" variant="outline" disabled={isPending} onClick={retry} className="rounded-lg">
      {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
      Retry refund
    </Button>
  );
}
