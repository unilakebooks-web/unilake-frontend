"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useSavePaidPreviewSettings } from "@/hooks/usePaidPreview";
import { formatMoney, getErrorMessage } from "@/lib/utils";
import type { PaidPreviewSettings } from "@/app/types/paidPreview";
import {
  paidPreviewFormSchema,
  UNUSUAL_GST_RATE,
  toFormValues,
  toPayload,
  type PaidPreviewFormValues,
} from "./paidPreviewFormSchema";
import { PaidPreviewExample } from "./PaidPreviewExample";

const PLACEHOLDERS = [
  ["{price}", "the preview fee"],
  ["{percent}", "how much of the book the preview shows"],
  ["{softcoverOff}", "the amount taken off the softcover"],
  ["{hardcoverOff}", "the amount taken off the hardcover"],
  ["{days}", "how many days the credit is valid"],
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 shadow-sm p-6 sm:p-8">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
        <p className="text-sm text-neutral-500 mt-0.5">{description}</p>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-neutral-900">{label}</span>
      {children}
      {error ? (
        <span className="block text-xs font-semibold text-red-600">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-neutral-500">{hint}</span>
      ) : null}
    </label>
  );
}

const FIELD_WORDS: Record<string, string> = {
  heading: "Heading",
  description: "Description",
  buttonLabel: "Button label",
  termsText: "Terms",
  gstin: "GSTIN",
  sacCode: "SAC code",
  gstRatePercent: "GST rate",
  fee: "Fee",
  softcoverAdjustment: "Softcover adjustment",
  hardcoverAdjustment: "Hardcover adjustment",
  previewPercent: "Preview percent",
  validDays: "Valid for (days)",
};

/** "Validation failed - description: ..." as a sentence a person can read. */
function readableSaveError(message: string): string {
  const text = message.replace(/^Validation failed\s*-\s*/i, "");
  return text.replace(/(^|, )([A-Za-z]+): /g, (match, lead: string, key: string, offset: number) => {
    const word = FIELD_WORDS[key];
    if (!word) return match;
    // The sentence already names the field ("The heading is required"): no prefix.
    return /^(The |A |GST )/.test(text.slice(offset + match.length)) ? lead : `${lead}${word}: `;
  });
}

const inputClass = "h-11 rounded-xl bg-white";
const fixedInputClass = "h-11 rounded-xl bg-neutral-100 text-neutral-600";

/** The rule, and how much the offer gives beyond the fee already paid (the fee is part of what is taken off). */
function offerHint(fee: string, adjustment: string): string {
  const extra = Number(adjustment) - Number(fee);
  if (!(Number(fee) > 0) || !Number.isFinite(extra) || extra < 0) return "Not less than the fee.";
  return `Not less than the fee. Extra discount beyond the fee: ${formatMoney(extra.toFixed(2), "INR")}.`;
}

export function PaidPreviewSettingsForm({ settings }: { settings: PaidPreviewSettings }) {
  const save = useSavePaidPreviewSettings();
  // The new bills use their own SAC, rate and GSTIN: the three boxes stay as they were saved and cannot be edited.
  const taxFixed = settings.taxFixedByBilling === true;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    trigger,
    formState: { errors, isDirty },
  } = useForm<PaidPreviewFormValues>({
    // The three tax boxes cannot be edited then, so they are not checked: an old saved value must not block the rest.
    resolver: async (values, context, options) => {
      const result = await zodResolver(paidPreviewFormSchema)(
        taxFixed ? { ...values, gstin: "", sacCode: "", gstRatePercent: "" } : values,
        context,
        options
      );
      return taxFixed && Object.keys(result.errors).length === 0 ? { values, errors: {} } : result;
    },
    defaultValues: toFormValues(settings),
  });

  // A refetch brings the saved values; edits in progress are kept.
  useEffect(() => {
    reset(toFormValues(settings), { keepDirtyValues: true });
  }, [settings, reset]);

  const enabled = useWatch({ control, name: "enabled" });
  const [fee, softcoverAdjustment, hardcoverAdjustment] = useWatch({
    control,
    name: ["fee", "softcoverAdjustment", "hardcoverAdjustment"],
  });
  const gstRate = useWatch({ control, name: "gstRatePercent" });

  // Saved values that no longer pass the checks show their message at once, so they can be fixed.
  useEffect(() => {
    void trigger();
  }, [settings, trigger]);

  const onSubmit = async (values: PaidPreviewFormValues) => {
    try {
      await save.mutateAsync(toPayload(values, taxFixed));
      reset(values);
      toast.success("Paid preview settings saved");
    } catch (err) {
      toast.error("Failed to save: " + readableSaveError(getErrorMessage(err, "Server error")));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <Section
        title="Offer"
        description="Customers in India can pay a small fee to see more of the book before buying it."
      >
        <div className="flex items-start justify-between gap-6">
          <p className="text-sm text-neutral-700">
            {enabled
              ? "On: the paid preview is offered to customers."
              : "Off: nothing new is offered. Purchases already made keep working."}
          </p>
          <Switch
            checked={enabled}
            onCheckedChange={(checked: boolean) => setValue("enabled", checked, { shouldDirty: true })}
            aria-label="Offer the paid preview"
          />
        </div>
      </Section>

      <Section
        title="Amounts"
        description="In rupees. Each amount taken off the book includes the fee already paid."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field label="Preview fee" error={errors.fee?.message}>
            <Input {...register("fee")} inputMode="decimal" className={inputClass} />
          </Field>
          <Field
            label="Preview size (percent of the book)"
            hint="50 to 90, counting the free pages."
            error={errors.previewPercent?.message}
          >
            <Input {...register("previewPercent")} inputMode="numeric" className={inputClass} />
          </Field>
          <Field
            label="Taken off the softcover"
            hint={offerHint(fee, softcoverAdjustment)}
            error={errors.softcoverAdjustment?.message}
          >
            <Input {...register("softcoverAdjustment")} inputMode="decimal" className={inputClass} />
          </Field>
          <Field
            label="Taken off the hardcover"
            hint={offerHint(fee, hardcoverAdjustment)}
            error={errors.hardcoverAdjustment?.message}
          >
            <Input {...register("hardcoverAdjustment")} inputMode="decimal" className={inputClass} />
          </Field>
          {/* Shown only when the backend knows the setting. */}
          {settings.validDays !== undefined && (
            <Field
              label="Valid for (days)"
              hint="How long an unused fee can be used on a book, from the day it is paid. 1 to 90. New purchases only: a fee already paid keeps the days it was promised."
              error={errors.validDays?.message}
            >
              <Input {...register("validDays")} inputMode="numeric" className={inputClass} />
            </Field>
          )}
        </div>
      </Section>

      <Section
        title="Wording"
        description="Plain text. These placeholders are replaced with the values above:"
      >
        <ul className="text-xs text-neutral-600 space-y-1 break-words">
          {PLACEHOLDERS.map(([name, meaning]) => (
            <li key={name}>
              <code className="font-semibold text-[#914A8C]">{name}</code> {meaning}
            </li>
          ))}
        </ul>
        <Field label="Heading" error={errors.heading?.message}>
          <Input {...register("heading")} className={inputClass} />
        </Field>
        <Field label="Description" error={errors.description?.message}>
          <Textarea {...register("description")} rows={3} className="rounded-xl bg-white" />
        </Field>
        <Field label="Button label" error={errors.buttonLabel?.message}>
          <Input {...register("buttonLabel")} className={inputClass} />
        </Field>
        <Field label="Terms" hint="Shown under the button." error={errors.termsText?.message}>
          <Textarea {...register("termsText")} rows={4} className="rounded-xl bg-white" />
        </Field>
      </Section>

      <Section
        title="What the customer sees"
        description="An example with the values and wording above, before you save. Shown only while the offer is on, to customers in India."
      >
        <PaidPreviewExample control={control} />
      </Section>

      <Section
        title="Tax invoice"
        description={
          taxFixed
            ? "Used when the book is not bought in time. While the new billing is on, tax invoices always use SAC 998391 at 18% GST and the seller's GSTIN. The boxes below are not used and cannot be changed now."
            : "Used when the book is not bought in time. Clear the GSTIN, or set the rate to 0, to send a plain receipt with no tax lines. The rate is included in the fee. A change applies to new purchases only: earlier purchases keep what they were promised."
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          <Field label="GSTIN" error={errors.gstin?.message}>
            <Input {...register("gstin")} readOnly={taxFixed} className={taxFixed ? fixedInputClass : inputClass} />
          </Field>
          <Field label="SAC code" error={errors.sacCode?.message}>
            <Input
              {...register("sacCode")}
              inputMode="numeric"
              readOnly={taxFixed}
              className={taxFixed ? fixedInputClass : inputClass}
            />
          </Field>
          <Field
            label="GST rate (percent)"
            error={errors.gstRatePercent?.message}
            hint={
              !taxFixed && Number(gstRate) > UNUSUAL_GST_RATE
                ? "This rate is unusually high. Check it with your accountant."
                : undefined
            }
          >
            <Input
              {...register("gstRatePercent")}
              inputMode="decimal"
              readOnly={taxFixed}
              className={taxFixed ? fixedInputClass : inputClass}
            />
          </Field>
        </div>
      </Section>

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={!isDirty || save.isPending}
          className="rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white font-semibold"
        >
          {save.isPending ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Save
        </Button>
      </div>
    </form>
  );
}
