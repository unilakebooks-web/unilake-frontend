"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRefuseDataRequest } from "@/hooks/useDataRequests";
import { getErrorMessage } from "@/lib/utils";
import type { DataRequest } from "@/app/types/dataRequest";

export function RefuseDialog({
  request,
  onClose,
}: {
  request: DataRequest;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const refuse = useRefuseDataRequest();

  const submit = async () => {
    try {
      await refuse.mutateAsync({ id: request.id, reason: reason.trim() });
      toast.success("Request refused");
      onClose();
    } catch {
      // Shown in the dialog from refuse.error.
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !refuse.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Refuse this request</DialogTitle>
          <DialogDescription className="break-words">
            An email with your reason is sent to {request.emailAtRequest}.
          </DialogDescription>
        </DialogHeader>

        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          aria-label="Reason"
          placeholder="Reason, as the customer will read it"
          className="rounded-xl bg-white"
        />

        {refuse.error ? (
          <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700 break-words">
            {getErrorMessage(refuse.error, "Failed to refuse the request")}
          </p>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={refuse.isPending} className="rounded-xl">
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={!reason.trim() || refuse.isPending}
            className="rounded-xl bg-red-700 hover:bg-red-800 text-white"
          >
            {refuse.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            Refuse request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
