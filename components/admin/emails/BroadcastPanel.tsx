"use client";

import { useRef, useState } from "react";
import { Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatAdminDate, formatAdminDateTime } from "@/lib/utils";
import { card } from "./EmailField";
import { CampaignEditor } from "./CampaignEditor";
import { EmailErrorBoundary } from "./EmailErrorBoundary";
import { STATUS_STYLE, STATUS_TEXT, emailErrorMessage, plainSentence } from "./campaignModel";
import {
  useBroadcasts,
  useDeleteBroadcast,
  useDuplicateBroadcast,
} from "@/hooks/useEmails";

function Help() {
  return (
    <details className={`${card} text-sm text-neutral-700`}>
      <summary className="font-semibold text-neutral-900 cursor-pointer">
        What people receive and what unsubscribe does
      </summary>
      <ul className="list-disc pl-5 mt-3 space-y-1.5">
        <li>
          Each person gets one email from the sender set on the Sender tab, with your content, the business
          address and a line saying why they are getting it.
        </li>
        <li>
          Every email has an unsubscribe link, and mail apps show their own unsubscribe button. Choosing it
          stops offers, news and promotions to that address at once. Order emails still arrive.
        </li>
        <li>
          Addresses that bounce or report a mail as spam are stopped automatically. People who sign up on
          the site confirm by email first, so everyone on the list has said yes.
        </li>
        <li>Opens are not tracked. Clicks are counted, so results show which links people used.</li>
        <li>
          Send a test to yourself first, check the preview on desktop and phone, then send now or schedule
          it for a time inside the sending hours.
        </li>
      </ul>
    </details>
  );
}

export function BroadcastPanel() {
  const list = useBroadcasts();
  const duplicate = useDuplicateBroadcast();
  const remove = useDeleteBroadcast();
  // null = the list; "new" = a blank editor; anything else = a saved campaign.
  const [open, setOpen] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  // A fast double click runs the handler twice before the busy state shows; this stops the second run.
  const copying = useRef(false);

  if (open !== null) {
    return (
      <EmailErrorBoundary key={open} onBack={() => setOpen(null)}>
        <CampaignEditor
          id={open === "new" ? null : open}
          onClose={() => setOpen(null)}
          onOpen={setOpen}
        />
      </EmailErrorBoundary>
    );
  }

  const onDuplicate = async (id: string) => {
    if (copying.current) return;
    copying.current = true;
    setBusyId(id);
    try {
      const copy = await duplicate.mutateAsync(id);
      toast.success("Copied to a new draft");
      setOpen(copy.id);
    } catch (err: unknown) {
      toast.error(emailErrorMessage(err, "Could not copy."));
    } finally {
      copying.current = false;
      setBusyId(null);
    }
  };

  const onDelete = async (id: string) => {
    setBusyId(id);
    try {
      await remove.mutateAsync(id);
      toast.success("Draft deleted");
    } catch (err: unknown) {
      toast.error(emailErrorMessage(err, "Could not delete."));
    } finally {
      setDeleteId(null);
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-600 max-w-prose">
          Write an email and send it to people who chose to hear from you, now or at a time you pick.
          Reminders always go first.
        </p>
        <Button
          onClick={() => setOpen("new")}
          className="rounded-xl h-10 bg-[#914A8C] hover:bg-[#7d3f79] text-white shrink-0"
        >
          <Plus className="w-4 h-4 mr-1" /> New campaign
        </Button>
      </div>

      <Help />

      {list.isLoading ? (
        <Skeleton className="h-32 w-full rounded-3xl bg-[#F8E7D2]/60" />
      ) : list.isError ? (
        <p className="text-sm text-red-600">
          {emailErrorMessage(list.error, "Failed to load broadcasts")}
        </p>
      ) : list.data && list.data.length > 0 ? (
        <ul className="space-y-2">
          {list.data.map((b) => (
            <li key={b.id} className={`${card} flex flex-col sm:flex-row sm:items-center gap-3`}>
              <button
                type="button"
                onClick={() => setOpen(b.id)}
                className="flex-1 min-w-0 text-left hover:opacity-80 transition-opacity"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-neutral-900 truncate">{b.subject}</span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${STATUS_STYLE[b.status]}`}
                  >
                    {STATUS_TEXT[b.status]}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  {b.status === "DRAFT"
                    ? "Not sent yet"
                    : b.status === "SCHEDULED"
                      ? `Starts ${formatAdminDateTime(b.scheduledAt)}`
                      : `${b.sentCount} sent of ${b.recipientCount}${
                          b.failedCount > 0 ? `, ${b.failedCount} refused` : ""
                        }`}{" "}
                  · {b.createdByEmail} · {formatAdminDate(b.createdAt)}
                </p>
                {b.status === "CANCELLED" && plainSentence(b.cancelReason) ? (
                  <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-2.5 py-1.5 mt-2">
                    Cancelled automatically: {plainSentence(b.cancelReason)}
                  </p>
                ) : null}
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="outline"
                  onClick={() => onDuplicate(b.id)}
                  disabled={busyId === b.id}
                  className="rounded-xl"
                  aria-label={`Duplicate ${b.subject}`}
                >
                  {busyId === b.id ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Copy className="w-4 h-4 mr-2" />
                  )}
                  Duplicate
                </Button>
                {b.status === "DRAFT" ? (
                  <Button
                    variant="ghost"
                    onClick={() => setDeleteId(b.id)}
                    disabled={busyId === b.id}
                    className="rounded-xl text-red-700"
                    aria-label={`Delete draft ${b.subject}`}
                  >
                    <Trash2 className="w-4 h-4 mr-2" /> Delete
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-neutral-500">No campaigns yet.</p>
      )}

      <Dialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this draft?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteId(null)} className="rounded-xl">
              Keep it
            </Button>
            <Button
              onClick={() => deleteId && onDelete(deleteId)}
              disabled={remove.isPending}
              className="rounded-xl bg-red-600 hover:bg-red-700 text-white"
            >
              {remove.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Delete draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
