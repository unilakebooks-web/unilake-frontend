"use client";

import { useRef, useState } from "react";
import {
  CalendarClock,
  Copy,
  Eye,
  Loader2,
  Mail,
  Save,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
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
import { formatAdminDateTime } from "@/lib/utils";
import { Field, card, inputClass } from "./EmailField";
import { BROADCAST_PREHEADER_MAX, BROADCAST_SUBJECT_MAX } from "./emailConfig";
import { BlockEditor, Thumb } from "./BlockEditor";
import { AudiencePicker, CapacityNotice } from "./AudiencePicker";
import { CampaignPreview } from "./CampaignPreview";
import { CampaignResults } from "./CampaignResults";
import { EmailErrorBoundary } from "./EmailErrorBoundary";
import {
  EMPTY_FORM,
  STATUS_STYLE,
  STATUS_TEXT,
  fromBroadcast,
  problemsOf,
  toPayload,
  type CampaignForm,
  emailErrorMessage,
  plainSentence,
} from "./campaignModel";
import {
  useBroadcast,
  useBroadcastDraftAudience,
  useBroadcastSender,
  useCancelBroadcast,
  useCreateBroadcast,
  useDeleteBroadcast,
  useDuplicateBroadcast,
  useReminderSettings,
  useScheduleBroadcast,
  useSendBroadcastTest,
  useStartBroadcast,
  useUpdateBroadcast,
} from "@/hooks/useEmails";
import type { BroadcastStatus } from "@/app/types/email";
import { RetryButton } from "@/components/shared/RetryButton";

const MIN_AHEAD_MS = 10 * 60 * 1000;
const MAX_AHEAD_MS = 30 * 24 * 60 * 60 * 1000;

/** A date and a time typed as India time, as the moment they mean. */
const istMoment = (date: string, time: string): Date => new Date(`${date}T${time}:00+05:30`);

const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Why a chosen time cannot be used, in plain words, or null. The server checks again. */
function scheduleProblem(date: string, time: string, startHour: number, endHour: number): string | null {
  if (!date || !time) return "Choose a date and a time.";
  const at = istMoment(date, time);
  if (Number.isNaN(at.getTime())) return "Choose a valid date and time.";
  const ahead = at.getTime() - Date.now();
  if (ahead < MIN_AHEAD_MS) return "Choose a time at least 10 minutes from now.";
  if (ahead > MAX_AHEAD_MS) return "Choose a time within the next 30 days.";
  const hour = Number(time.slice(0, 2));
  if (startHour < endHour && (hour < startHour || hour >= endHour))
    return `Choose a time inside the sending window, ${hourLabel(startHour)} to ${hourLabel(endHour)} India time.`;
  return null;
}

function CancelReason({ reason }: { reason: string | null }) {
  if (!reason) return null;
  return (
    <p role="status" className="text-sm rounded-2xl border border-red-200 bg-red-50 text-red-800 p-3">
      <strong>Cancelled automatically:</strong> {reason}
    </p>
  );
}

export function CampaignEditor({
  id,
  onClose,
  onOpen,
}: {
  id: string | null;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const detail = useBroadcast(id);
  const create = useCreateBroadcast();
  const update = useUpdateBroadcast();
  const remove = useDeleteBroadcast();
  const duplicate = useDuplicateBroadcast();
  const test = useSendBroadcastTest();
  const start = useStartBroadcast();
  const schedule = useScheduleBroadcast();
  const cancel = useCancelBroadcast();
  const sender = useBroadcastSender();
  const reminders = useReminderSettings();

  const [form, setForm] = useState<CampaignForm>(EMPTY_FORM);
  const [seededFor, setSeededFor] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  // A fast double click runs the handler twice before the pending state shows; these stop the second run.
  const sending = useRef(false);
  const copying = useRef(false);
  const cancelling = useRef(false);
  const [shown, setShown] = useState<string[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [testNote, setTestNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // Seed the form once the saved broadcast arrives (set during render, not in an effect, so there is no flash).
  const saved = detail.data;
  if (saved && seededFor !== saved.id) {
    setSeededFor(saved.id);
    setForm(fromBroadcast(saved));
  }

  const status: BroadcastStatus = saved?.status ?? "DRAFT";
  const editable = status === "DRAFT";
  const dirty = saved
    ? JSON.stringify(toPayload(form, true)) !== JSON.stringify(toPayload(fromBroadcast(saved), true))
    : true;
  const draftAudience = useBroadcastDraftAudience(id, editable && !dirty);

  if (id !== null && detail.isLoading)
    return <Skeleton className="h-64 w-full rounded-3xl bg-[#F8E7D2]/60" />;
  // A saved broadcast that did not load must not show an empty form that could be saved over it.
  if (id !== null && !saved) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600">
          {emailErrorMessage(detail.error, "Failed to load this broadcast")}
        </p>
        <div className="flex gap-2">
          <RetryButton ui variant="outline" onRetry={() => detail.refetch()} className="rounded-xl">
            Try again
          </RetryButton>
          <Button variant="ghost" onClick={onClose} className="rounded-xl">
            Back to list
          </Button>
        </div>
      </div>
    );
  }

  const waitingReason =
    plainSentence(saved?.progress?.waitingReason) ?? plainSentence(saved?.waitingReason);
  const count = draftAudience.data?.count;
  const warning = draftAudience.data?.warning ?? null;
  const blocked = warning === "NO_ROOM" || warning === "OVER_KEEP_LIMIT";
  const senderLine = sender.data ? `${sender.data.fromName} <${sender.data.fromAddress}>` : "…";
  const startHour = reminders.data?.windowStartHour ?? 0;
  const endHour = reminders.data?.windowEndHour ?? 24;
  const busy = create.isPending || update.isPending;

  const onSave = async () => {
    const found = problemsOf(form);
    setShown(found);
    setServerError(null);
    if (found.length > 0) return;
    try {
      if (id === null) {
        const created = await create.mutateAsync(toPayload(form, false));
        toast.success("Draft saved");
        onOpen(created.id);
      } else {
        await update.mutateAsync({ id, payload: toPayload(form, true) });
        toast.success("Draft saved");
      }
    } catch (err: unknown) {
      setServerError(emailErrorMessage(err, "Could not save the draft."));
    }
  };

  const onTest = async () => {
    if (id === null) return;
    setTestNote(null);
    try {
      const result = await test.mutateAsync(id);
      setTestNote(
        result.sent
          ? { ok: true, text: "Test sent to your own login email. It can take a minute to arrive; the subject starts with [Test]." }
          : { ok: false, text: `The test was not sent: ${plainSentence(result.reason) ?? "the server gave no reason."}` },
      );
    } catch (err: unknown) {
      setTestNote({ ok: false, text: emailErrorMessage(err, "Could not send the test.") });
    }
  };

  const onSend = async () => {
    if (id === null || count === undefined || sending.current) return;
    sending.current = true;
    try {
      await start.mutateAsync({ id, count });
      setConfirmOpen(false);
      toast.success("Sending started. It goes out in small batches during sending hours.");
    } catch (err: unknown) {
      setConfirmOpen(false);
      toast.error(emailErrorMessage(err, "Could not start sending."));
    } finally {
      sending.current = false;
    }
  };

  const onSchedule = async () => {
    if (id === null || count === undefined) return;
    const problem = scheduleProblem(date, time, startHour, endHour);
    setScheduleError(problem);
    if (problem) return;
    try {
      await schedule.mutateAsync({
        id,
        scheduledAt: istMoment(date, time).toISOString(),
        count,
      });
      setScheduleOpen(false);
      toast.success("Scheduled. Nothing goes out before that time.");
    } catch (err: unknown) {
      setScheduleError(emailErrorMessage(err, "Could not schedule."));
    }
  };

  const onCancel = async () => {
    if (id === null || cancelling.current) return;
    cancelling.current = true;
    try {
      await cancel.mutateAsync(id);
      setCancelOpen(false);
      toast.success(
        status === "SCHEDULED"
          ? "Schedule cancelled. Nothing will be sent."
          : "Broadcast cancelled. Nothing more will be sent.",
      );
    } catch (err: unknown) {
      setCancelOpen(false);
      toast.error(emailErrorMessage(err, "Could not cancel."));
    } finally {
      cancelling.current = false;
    }
  };

  const onDuplicate = async () => {
    if (id === null || copying.current) return;
    copying.current = true;
    try {
      const copy = await duplicate.mutateAsync(id);
      toast.success("Copied to a new draft");
      onOpen(copy.id);
    } catch (err: unknown) {
      toast.error(emailErrorMessage(err, "Could not copy."));
    } finally {
      copying.current = false;
    }
  };

  const onDelete = async () => {
    if (id === null) return;
    try {
      await remove.mutateAsync(id);
      setDeleteOpen(false);
      toast.success("Draft deleted");
      onClose();
    } catch (err: unknown) {
      setDeleteOpen(false);
      toast.error(emailErrorMessage(err, "Could not delete."));
    }
  };

  const people = (n: number | undefined) => `${n ?? "…"} ${n === 1 ? "person" : "people"}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-neutral-900">{id === null ? "New campaign" : "Campaign"}</h2>
        <div className="flex items-center gap-2">
          {saved ? (
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLE[status]}`}>
              {STATUS_TEXT[status]}
            </span>
          ) : null}
          {id !== null ? (
            <Button
              variant="outline"
              onClick={onDuplicate}
              disabled={duplicate.isPending}
              className="rounded-xl"
            >
              {duplicate.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Copy className="w-4 h-4 mr-2" />
              )}
              Duplicate
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose} className="rounded-xl">
            Back to list
          </Button>
        </div>
      </div>

      {status === "CANCELLED" ? <CancelReason reason={plainSentence(saved?.cancelReason)} /> : null}

      {status === "SCHEDULED" && saved?.scheduledAt ? (
        <section className={`${card} border-blue-200`}>
          <h3 className="font-bold text-neutral-900">Scheduled</h3>
          <p className="text-sm text-neutral-700 mt-1">
            Sending starts on <strong>{formatAdminDateTime(saved.scheduledAt)}</strong> (India time). The
            people it goes to are fixed at that moment, so anyone who unsubscribes before then is left out.
          </p>
          <Button
            onClick={() => setCancelOpen(true)}
            disabled={cancel.isPending}
            variant="outline"
            className="mt-3 rounded-xl text-red-700 border-red-200"
          >
            {cancel.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <XCircle className="w-4 h-4 mr-2" />
            )}
            Cancel schedule
          </Button>
        </section>
      ) : null}

      <section className={card}>
        <fieldset disabled={!editable} className="space-y-4 min-w-0">
          <Field label="Subject" hint={`One line. Shown in the inbox. ${form.subject.length} / ${BROADCAST_SUBJECT_MAX}`}>
            <Input
              value={form.subject}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              className={inputClass}
              maxLength={BROADCAST_SUBJECT_MAX}
            />
          </Field>
          <Field
            label="Preview line (optional)"
            hint={`The grey line some inboxes show beside the subject. ${form.preheader.length} / ${BROADCAST_PREHEADER_MAX}`}
          >
            <Input
              value={form.preheader}
              onChange={(e) => setForm((f) => ({ ...f, preheader: e.target.value }))}
              className={inputClass}
              maxLength={BROADCAST_PREHEADER_MAX}
            />
          </Field>
          <Field
            label="Header picture (optional)"
            hint="A plain https:// address of a picture shown at the top of the email."
          >
            <Input
              value={form.headerImageUrl}
              onChange={(e) => setForm((f) => ({ ...f, headerImageUrl: e.target.value }))}
              className={inputClass}
              placeholder="https://…"
            />
          </Field>
          <Thumb
            url={form.headerImageUrl}
            className="max-h-36 max-w-full rounded-xl border border-neutral-200 bg-neutral-50 object-contain"
          />
        </fieldset>
      </section>

      <section className={card}>
        <fieldset disabled={!editable} className="space-y-3 min-w-0">
          <legend className="text-sm font-semibold text-neutral-900 mb-2">Content</legend>
          <BlockEditor blocks={form.blocks} onChange={(blocks) => setForm((f) => ({ ...f, blocks }))} />
        </fieldset>
      </section>

      <section className={card}>
        <fieldset disabled={!editable} className="min-w-0">
          <AudiencePicker
            value={form.audience}
            comicId={form.comicId}
            onChange={(audience, comicId) => setForm((f) => ({ ...f, audience, comicId }))}
            savedId={id}
            saveNeeded={dirty}
            wentTo={editable || status === "SCHEDULED" ? null : (saved?.recipientCount ?? 0)}
          />
        </fieldset>
      </section>

      {shown.length > 0 ? (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700 space-y-1"
        >
          {shown.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      ) : null}
      {serverError ? (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700">
          {serverError}
        </div>
      ) : null}

      {saved && status !== "DRAFT" && status !== "SCHEDULED" ? (
        <>
          <section className={card}>
            <h3 className="font-bold text-neutral-900">Progress</h3>
            <p className="text-sm text-neutral-700 mt-1">
              {saved.sentCount} sent, {saved.failedCount} refused, {saved.progress.pending} waiting, out of{" "}
              {saved.recipientCount} at the start.
              {saved.recipientCount > saved.sentCount + saved.failedCount + saved.progress.pending
                ? " The rest unsubscribed since, or are still being sent."
                : ""}
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              Created by {saved.createdByEmail}
              {saved.sendStartedAt ? `, started ${formatAdminDateTime(saved.sendStartedAt)}` : ""}
              {saved.finishedAt ? `, finished ${formatAdminDateTime(saved.finishedAt)}` : ""}.
            </p>
            {status === "SENDING" && waitingReason ? (
              <p role="status" className="text-sm rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 p-3 mt-3">
                <strong>Waiting:</strong> {waitingReason}
              </p>
            ) : null}
            {status === "SENDING" ? (
              <Button
                onClick={() => setCancelOpen(true)}
                disabled={cancel.isPending}
                variant="outline"
                className="mt-3 rounded-xl text-red-700 border-red-200"
              >
                {cancel.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <XCircle className="w-4 h-4 mr-2" />
                )}
                Cancel sending
              </Button>
            ) : null}
          </section>
          <EmailErrorBoundary>
            <CampaignResults id={saved.id} sending={status === "SENDING"} showWaiting={!waitingReason} />
          </EmailErrorBoundary>
        </>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {editable ? (
          <Button
            onClick={onSave}
            disabled={!dirty || busy}
            className="rounded-xl h-10 bg-[#914A8C] hover:bg-[#7d3f79] text-white"
          >
            {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save draft
          </Button>
        ) : null}
        {id !== null ? (
          <Button
            variant="outline"
            onClick={() => setShowPreview((v) => !v)}
            disabled={dirty && editable}
            className="rounded-xl h-10"
          >
            <Eye className="w-4 h-4 mr-2" /> {showPreview ? "Hide preview" : "Preview"}
          </Button>
        ) : null}
        {editable && id !== null ? (
          <>
            <Button
              variant="outline"
              onClick={onTest}
              disabled={dirty || test.isPending}
              className="rounded-xl h-10"
            >
              {test.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Mail className="w-4 h-4 mr-2" />
              )}
              Send test to me
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setScheduleError(null);
                setScheduleOpen(true);
              }}
              disabled={dirty || !count || blocked}
              className="rounded-xl h-10"
            >
              <CalendarClock className="w-4 h-4 mr-2" /> Schedule…
            </Button>
            <Button
              onClick={() => setConfirmOpen(true)}
              disabled={dirty || !count || blocked}
              className="rounded-xl h-10 bg-green-700 hover:bg-green-800 text-white"
            >
              <Send className="w-4 h-4 mr-2" /> Send now…
            </Button>
            <Button
              variant="ghost"
              onClick={() => setDeleteOpen(true)}
              disabled={remove.isPending}
              className="rounded-xl h-10 text-red-700"
            >
              <Trash2 className="w-4 h-4 mr-2" /> Delete draft
            </Button>
          </>
        ) : null}
      </div>
      {testNote ? (
        <p
          role="status"
          className={`text-sm rounded-2xl border p-3 ${
            testNote.ok
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {testNote.text}
        </p>
      ) : null}
      {editable && dirty && id !== null ? (
        <p className="text-xs text-neutral-500">
          Save the draft before previewing, testing, scheduling or sending.
        </p>
      ) : null}
      {editable && id !== null && !dirty && count === 0 ? (
        <p className="text-xs text-neutral-500">
          Nobody is in this audience yet, so there is nothing to send.
        </p>
      ) : null}
      {editable && !dirty ? <CapacityNotice audience={draftAudience.data} /> : null}

      {showPreview && id !== null ? <CampaignPreview id={id} /> : null}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send this campaign now?</DialogTitle>
            <DialogDescription>
              It will go to {people(count)}, from {senderLine}. It goes out in small batches during sending
              hours and shares the daily budget with reminders
              {draftAudience.data && draftAudience.data.daysToFinish > 1
                ? `; at the current limit that is about ${draftAudience.data.daysToFinish} days`
                : ""}
              . You can cancel while it is sending, but emails already sent cannot be taken back.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)} className="rounded-xl">
              Not yet
            </Button>
            <Button
              onClick={onSend}
              disabled={start.isPending}
              className="rounded-xl bg-green-700 hover:bg-green-800 text-white"
            >
              {start.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Send className="w-4 h-4 mr-2" />
              )}
              Yes, send to {count ?? "…"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule this campaign</DialogTitle>
            <DialogDescription>
              It will go to {people(count)}, from {senderLine}. Times are India time. Sending hours are{" "}
              <strong>
                {hourLabel(startHour)} to {hourLabel(endHour)}
              </strong>
              : pick a time inside them, between 10 minutes and 30 days from now. The people it goes to are
              worked out when it starts.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="schedule-date" className="text-sm font-semibold text-neutral-900">
                Date
              </label>
              <Input
                id="schedule-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="schedule-time" className="text-sm font-semibold text-neutral-900">
                Time (India)
              </label>
              <Input
                id="schedule-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          {scheduleError ? (
            <p role="alert" className="text-sm text-red-700">
              {scheduleError}
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setScheduleOpen(false)} className="rounded-xl">
              Not yet
            </Button>
            <Button
              onClick={onSchedule}
              disabled={schedule.isPending}
              className="rounded-xl bg-[#914A8C] hover:bg-[#7d3f79] text-white"
            >
              {schedule.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CalendarClock className="w-4 h-4 mr-2" />
              )}
              Schedule for {count ?? "…"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{status === "SCHEDULED" ? "Cancel this schedule?" : "Cancel sending?"}</DialogTitle>
            <DialogDescription>
              {status === "SCHEDULED"
                ? "Nothing will be sent. To send it later, copy it with Duplicate and schedule the copy."
                : "No more emails will go out. Emails already sent cannot be taken back, and this cannot be restarted."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCancelOpen(false)} className="rounded-xl">
              {status === "SCHEDULED" ? "Keep it" : "Keep sending"}
            </Button>
            <Button
              onClick={onCancel}
              disabled={cancel.isPending}
              className="rounded-xl bg-red-600 hover:bg-red-700 text-white"
            >
              {cancel.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <XCircle className="w-4 h-4 mr-2" />}
              {status === "SCHEDULED" ? "Cancel schedule" : "Cancel sending"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this draft?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)} className="rounded-xl">
              Keep it
            </Button>
            <Button
              onClick={onDelete}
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
