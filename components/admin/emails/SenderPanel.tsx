"use client";

import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBroadcastSender, useSaveBroadcastSender } from "@/hooks/useEmails";

import { Field, card, inputClass } from "./EmailField";
import { emailErrorMessage } from "./campaignModel";
import { SENDER_NAME_MAX } from "./emailConfig";
import type { BroadcastSender } from "@/app/types/email";

function SenderForm({ sender }: { sender: BroadcastSender }) {
  const save = useSaveBroadcastSender();
  const [fromAddress, setFromAddress] = useState(sender.fromAddress);
  const [fromName, setFromName] = useState(sender.fromName);
  const [error, setError] = useState<string | null>(null);
  const dirty = fromAddress.trim() !== sender.fromAddress || fromName.trim() !== sender.fromName;

  const onSave = async () => {
    setError(null);
    if (/[<>"\r\n]/.test(fromName)) {
      setError("The name cannot contain < > \" or line breaks.");
      return;
    }
    try {
      await save.mutateAsync({ fromAddress: fromAddress.trim(), fromName: fromName.trim() });
      toast.success("Sender saved");
    } catch (err: unknown) {
      // A refused address names the allowed domains, so the message is shown as it comes.
      setError(emailErrorMessage(err, "Could not save the sender."));
    }
  };

  return (
    <section className={card}>
      <div className="space-y-4">
        <Field
          label="From address"
          hint={`Must be on a domain verified with the email provider${
            sender.verifiedDomains.length ? ": " + sender.verifiedDomains.join(", ") : ""
          }.`}
        >
          <Input
            type="email"
            value={fromAddress}
            onChange={(e) => setFromAddress(e.target.value)}
            className={inputClass}
            autoComplete="off"
          />
        </Field>
        <Field label="From name" hint="What the inbox shows as the sender.">
          <Input
            value={fromName}
            onChange={(e) => setFromName(e.target.value)}
            className={inputClass}
            maxLength={SENDER_NAME_MAX}
          />
        </Field>
        {sender.isDefault ? (
          <p className="text-xs text-neutral-500">These are the built-in defaults; nothing has been saved yet.</p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-3">
            {error}
          </p>
        ) : null}
        <Button
          onClick={onSave}
          disabled={!dirty || save.isPending}
          className="rounded-xl h-10 bg-[#914A8C] hover:bg-[#7d3f79] text-white"
        >
          {save.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          Save sender
        </Button>
      </div>
    </section>
  );
}

/** Who campaign emails come from. Order and reminder emails always keep their own sender. */
export function SenderPanel() {
  const sender = useBroadcastSender();
  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-600">
        The name and address that campaigns are sent from. It applies to every campaign sent after you change
        it. Order emails and reminders keep their own sender and are not affected.
      </p>
      {sender.isLoading ? (
        <Skeleton className="h-48 w-full rounded-3xl bg-[#F8E7D2]/60" />
      ) : sender.data ? (
        <SenderForm sender={sender.data} />
      ) : (
        <p className="text-sm text-red-600">{emailErrorMessage(sender.error, "Failed to load the sender")}</p>
      )}
    </div>
  );
}
