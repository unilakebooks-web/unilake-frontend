"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateDataRequest } from "@/hooks/useDataRequests";
import { getErrorMessage } from "@/lib/utils";
import type { DataRequestType } from "@/app/types/dataRequest";

const TYPE_LABELS: Record<DataRequestType, string> = {
  EXPORT: "A copy of their data",
  ERASE: "Delete their data",
};

/** For someone who wrote to us. Mounted only while open, so it always starts empty. */
export function CreateRequestDialog({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [type, setType] = useState<DataRequestType>("EXPORT");
  const [confirmed, setConfirmed] = useState(false);
  const create = useCreateDataRequest();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await create.mutateAsync({ email: email.trim(), type, confirmedControl: true });
      toast.success("Request recorded");
      onClose();
    } catch {
      // Shown in the dialog from create.error.
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !create.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New data request</DialogTitle>
          <DialogDescription>
            Record a request from a customer who wrote to us. It is due in 30
            days. Nothing is deleted at this step.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3 text-sm">
          <div className="space-y-1.5">
            <label htmlFor="data-request-email" className="font-semibold text-neutral-900">
              Customer email
            </label>
            <Input
              id="data-request-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
              className="h-10 rounded-xl bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <span className="font-semibold text-neutral-900">They asked for</span>
            <Select value={type} onValueChange={(value) => setType((value as DataRequestType) ?? "EXPORT")}>
              <SelectTrigger aria-label="Request type" className="w-full h-10 rounded-xl bg-white">
                <SelectValue>{(value: DataRequestType) => TYPE_LABELS[value]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EXPORT">{TYPE_LABELS.EXPORT}</SelectItem>
                <SelectItem value="ERASE">{TYPE_LABELS.ERASE}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <label className="flex items-start gap-2 text-neutral-700">
            <input
              type="checkbox"
              required
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I replied to this address and got an answer from it, so the person
              controls it.
            </span>
          </label>

          {create.error ? (
            <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-red-700 break-words">
              {getErrorMessage(create.error, "Failed to record the request")}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={create.isPending} className="rounded-xl">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!email.trim() || !confirmed || create.isPending}
              className="rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white"
            >
              {create.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Record request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
