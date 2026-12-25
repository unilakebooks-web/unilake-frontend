import { z } from "zod";
import type { PaidPreviewSettings, PaidPreviewSettingsInput } from "@/app/types/paidPreview";

/** An amount in rupees as typed, up to two decimals. */
const amount = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter an amount such as 49 or 49.50")
  .refine((v) => Number(v) >= 1, { message: "Must be at least 1" });

/** The words a text may put in curly brackets; the server checks the same list. */
export const ALLOWED_PLACEHOLDERS = ["price", "percent", "softcoverOff", "hardcoverOff", "days"];

/** Above this a GST rate is allowed but shows a gentle warning. */
export const UNUSUAL_GST_RATE = 40;

const text = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`)
    .refine((v) => !/<\/?[a-z!][^>]*>/i.test(v), { message: `${label} must be plain text, without HTML tags` })
    .superRefine((value, ctx) => {
      const unknown = [...value.matchAll(/\{([^{}]*)\}/g)]
        .map((m) => m[1]!)
        .filter((name) => !ALLOWED_PLACEHOLDERS.includes(name));
      if (unknown.length > 0) {
        ctx.addIssue({
          code: "custom",
          message: `${label} has unknown ${[...new Set(unknown)].map((n) => `{${n}}`).join(", ")}. Allowed: ${ALLOWED_PLACEHOLDERS.map((n) => `{${n}}`).join(", ")}`,
        });
      }
    });

export const paidPreviewFormSchema = z
  .object({
    enabled: z.boolean(),
    fee: amount,
    softcoverAdjustment: amount,
    hardcoverAdjustment: amount,
    previewPercent: z
      .string()
      .trim()
      .refine((v) => /^\d+$/.test(v) && Number(v) >= 50 && Number(v) <= 90, {
        message: "Enter a whole number from 50 to 90",
      }),
    // Empty only when the backend does not know the setting (the field is then not shown).
    validDays: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 90), {
        message: "Enter a whole number from 1 to 90",
      }),
    heading: text("Heading", 200),
    description: text("Description", 1000),
    buttonLabel: text("Button label", 80),
    termsText: text("Terms", 2000),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === "" || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), {
        message: "Not a valid GSTIN (15 characters, for example 09ABCDE1234F1Z5). Clear the box to send plain receipts.",
      }),
    sacCode: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d{4,8}$/.test(v), { message: "A SAC code has 4 to 8 digits" }),
    gstRatePercent: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) <= 100), {
        message: "GST rate must be between 0 and 100",
      }),
  })
  .superRefine((values, ctx) => {
    // Each adjustment includes the fee already paid, so it can never be smaller than it.
    for (const key of ["softcoverAdjustment", "hardcoverAdjustment"] as const) {
      if (Number(values[key]) < Number(values.fee)) {
        ctx.addIssue({ code: "custom", path: [key], message: "Cannot be less than the fee" });
      }
    }
    // A tax invoice names its SAC code.
    if (values.gstin !== "" && Number(values.gstRatePercent) > 0 && values.sacCode === "") {
      ctx.addIssue({ code: "custom", path: ["sacCode"], message: "Needed on a tax invoice" });
    }
  });

export type PaidPreviewFormValues = z.infer<typeof paidPreviewFormSchema>;

export function toFormValues(settings: PaidPreviewSettings): PaidPreviewFormValues {
  return {
    enabled: settings.enabled,
    fee: String(Number(settings.fee)),
    softcoverAdjustment: String(Number(settings.softcoverAdjustment)),
    hardcoverAdjustment: String(Number(settings.hardcoverAdjustment)),
    previewPercent: String(settings.previewPercent),
    validDays: settings.validDays !== undefined ? String(settings.validDays) : "",
    heading: settings.heading,
    description: settings.description,
    buttonLabel: settings.buttonLabel,
    termsText: settings.termsText,
    gstin: settings.gstin ?? "",
    sacCode: settings.sacCode ?? "",
    gstRatePercent: settings.gstRatePercent ? String(Number(settings.gstRatePercent)) : "",
  };
}

/** `taxFixed`: the three tax settings are not sent, so a stored value that fails the checks cannot block the save. */
export function toPayload(values: PaidPreviewFormValues, taxFixed = false): PaidPreviewSettingsInput {
  const payload: PaidPreviewSettingsInput = {
    ...values,
    fee: Number(values.fee),
    softcoverAdjustment: Number(values.softcoverAdjustment),
    hardcoverAdjustment: Number(values.hardcoverAdjustment),
    previewPercent: Number(values.previewPercent),
    validDays: values.validDays ? Number(values.validDays) : undefined,
    gstin: values.gstin || null,
    sacCode: values.sacCode || null,
    gstRatePercent: values.gstRatePercent ? Number(values.gstRatePercent) : null,
  };
  if (taxFixed) {
    delete payload.gstin;
    delete payload.sacCode;
    delete payload.gstRatePercent;
  }
  return payload;
}
