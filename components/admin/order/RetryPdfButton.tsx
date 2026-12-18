"use client";

import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRetryPdf } from "@/hooks/useOrders";
import { getErrorMessage } from "@/lib/utils";

export function RetryPdfButton({ orderId }: { orderId: string }) {
  const retry = useRetryPdf(orderId);

  const handleClick = async () => {
    try {
      await retry.mutateAsync();
      toast.success("The print file is being built again.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not retry the print file."));
    }
  };

  return (
    <Button
      onClick={handleClick}
      disabled={retry.isPending}
      className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold h-11 px-6 shadow-sm"
    >
      {retry.isPending ? (
        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
      ) : (
        <RotateCcw className="w-4 h-4 mr-2" />
      )}
      Retry print file
    </Button>
  );
}
