"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { hankenGrotesk } from "@/app/fonts";
import type { NewsletterAgeBand } from "@/app/types/email";
import { useSubscribeNewsletter } from "@/hooks/useEmails";
import { getErrorMessage } from "@/lib/utils";

const AGE_BANDS: { value: NewsletterAgeBand; label: string }[] = [
  { value: "0-2", label: "0 to 2 years" },
  { value: "3-5", label: "3 to 5 years" },
  { value: "6-8", label: "6 to 8 years" },
  { value: "9-12", label: "9 to 12 years" },
  { value: "13+", label: "13 or older" },
];

type Variant = "footer" | "section";
/** Where the form sits; stored with the consent. */
type Source = "footer" | "home" | "blog";

/**
 * The newsletter signup. "footer" is the compact form on the purple footer (email first, the two optional
 * fields behind a link); "section" is the fuller block for the home page and the end of a blog post.
 *
 * The sentence next to the button is the consent the subscriber gives, stored on the server with a wording
 * version (newsletter-v1): ⚠️ if the text changes, change the newsletter wording version in the backend (config/newsletter.ts).
 * Nothing is subscribed by this form alone: the server emails a link and the person is only subscribed
 * after opening it, so the copy says so. Spam protections are the contact form's: a hidden field a person
 * never sees and the time the form had been open.
 */
export default function NewsletterSignup({
  variant = "section",
  source = "footer",
}: {
  variant?: Variant;
  source?: Source;
}) {
  const pathname = usePathname();
  const uid = useId();
  const subscribe = useSubscribeNewsletter();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);

  const footer = variant === "footer";

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (subscribe.isPending) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    // Honeypot: stays indistinguishable from success so a bot learns nothing, but is logged, because a false
    // positive would silently drop a real signup (same approach as the contact form).
    if (formData.get("confirm_ref")) {
      console.warn(
        "Newsletter form: honeypot tripped, submission was NOT sent. If you are a real user, this is a bug.",
      );
      setDone(true);
      return;
    }

    const firstName = String(formData.get("firstName") ?? "").trim();
    const ageBand = String(formData.get("ageBand") ?? "");
    setError(null);
    subscribe.mutate(
      {
        email: String(formData.get("email") ?? "").trim(),
        ...(firstName && { firstName }),
        ...(ageBand && { ageBand: ageBand as NewsletterAgeBand }),
        // The footer is on every page: on a blog post it says so, so a signup there counts for the post.
        sourcePage:
          source === "footer" && pathname.startsWith("/blog/")
            ? "blog"
            : source,
        confirm_ref: "",
        formAgeMs: Math.round(performance.now() - openedAt.current),
      },
      {
        onSuccess: () => {
          setDone(true);
          form.reset();
        },
        onError: (err) =>
          setError(
            getErrorMessage(
              err,
              "We could not sign you up. Please try again.",
            ),
          ),
      },
    );
  };

  const inputClass = `${hankenGrotesk.className} w-full rounded-xl px-4 py-3 text-sm sm:text-base font-medium outline-none transition-all bg-white border border-[#E5E7EB] text-[#222222] placeholder-[#6B6B6B] focus:ring-2 focus:ring-[#FDC700] focus:border-[#914B8C]`;
  const labelClass = footer
    ? "block text-sm font-medium text-white mb-1"
    : "block text-sm font-medium text-neutral-800 mb-1";
  const linkClass = footer
    ? "underline underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FDC700]"
    : "text-[#914B8C] underline underline-offset-2";

  const optionalFields = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label htmlFor={`${uid}-name`} className={labelClass}>
          First name <span className="font-normal opacity-80">(optional)</span>
        </label>
        <input
          id={`${uid}-name`}
          name="firstName"
          type="text"
          maxLength={60}
          autoComplete="given-name"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={`${uid}-age`} className={labelClass}>
          Child&apos;s age <span className="font-normal opacity-80">(optional)</span>
        </label>
        <select
          id={`${uid}-age`}
          name="ageBand"
          defaultValue=""
          className={inputClass}
        >
          <option value="">Prefer not to say</option>
          {AGE_BANDS.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  if (done) {
    return (
      <div
        role="status"
        className={`${hankenGrotesk.className} flex items-start gap-3 rounded-2xl p-5 ${
          footer
            ? "bg-white/10 text-white"
            : "bg-white text-neutral-800 border border-[#E5E7EB]"
        }`}
      >
        <CheckCircle2
          className={`w-6 h-6 shrink-0 ${footer ? "text-[#FDC700]" : "text-green-600"}`}
          aria-hidden="true"
        />
        <div>
          <p className="font-bold text-lg">Check your inbox</p>
          <p className={`text-sm mt-1 ${footer ? "text-white/90" : "text-neutral-600"}`}>
            If this address can get our emails, a message with a link is on its
            way. Open the link to finish signing up. You are not subscribed
            until you do. It can take a few minutes; please look in spam too.
          </p>
          <button
            type="button"
            onClick={() => setDone(false)}
            className={`mt-3 text-sm underline underline-offset-2 cursor-pointer ${
              footer ? "text-white" : "text-[#914B8C]"
            }`}
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={`${uid}-title`}
      className={`${hankenGrotesk.className} ${footer ? "text-white" : "text-neutral-800"}`}
    >
      {/* Honeypot, hidden with display none (not moved off screen) so browser autofill skips it. */}
      <div style={{ display: "none" }} aria-hidden="true">
        <label htmlFor={`${uid}-ref`}>Leave this field empty</label>
        <input
          id={`${uid}-ref`}
          type="text"
          name="confirm_ref"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <h2
        id={`${uid}-title`}
        className={
          footer
            ? "text-xl font-medium uppercase tracking-wide mb-2"
            : "text-2xl sm:text-3xl font-bold text-[#914B8C] mb-2"
        }
      >
        {footer ? "Stay in the loop" : "Stories, offers and news in your inbox"}
      </h2>
      <p className={`text-sm sm:text-base mb-4 ${footer ? "text-white/90" : "text-neutral-600"}`}>
        {footer
          ? "New books, offers and news, now and then."
          : "New books, offers and news from Unilake, now and then. We email a link to confirm, and you can unsubscribe at any time."}
      </p>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 mb-3 bg-red-50 text-red-700 rounded-lg text-sm"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      <div className={footer ? "flex flex-col sm:flex-row gap-3 sm:items-end" : "flex flex-col gap-3"}>
        <div className="flex-1">
          <label htmlFor={`${uid}-email`} className={labelClass}>
            Email
          </label>
          <input
            id={`${uid}-email`}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>
        {footer ? (
          <SubmitButton pending={subscribe.isPending} footer />
        ) : null}
      </div>

      {footer ? (
        <details className="mt-3 group">
          <summary className="text-sm underline underline-offset-2 cursor-pointer w-fit focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FDC700]">
            Add your name or your child&apos;s age (optional)
          </summary>
          <div className="mt-3">{optionalFields}</div>
        </details>
      ) : (
        <div className="mt-3">{optionalFields}</div>
      )}

      <p className={`text-xs mt-3 leading-relaxed ${footer ? "text-white/80" : "text-neutral-500"}`}>
        By subscribing you agree to get occasional emails from Unilake about
        new books, offers and news. We will email you a link to confirm; you
        are subscribed only after you open it. Unsubscribe at any time. See our{" "}
        <Link href="/privacy" className={linkClass}>
          Privacy Policy
        </Link>
        .
      </p>

      {!footer ? (
        <div className="mt-4">
          <SubmitButton pending={subscribe.isPending} />
        </div>
      ) : null}
    </form>
  );
}

function SubmitButton({
  pending,
  footer = false,
}: {
  pending: boolean;
  footer?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl font-semibold text-sm sm:text-base transition-colors cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
        footer
          ? "bg-[#FDC700] text-black hover:bg-[#FFCB05] focus-visible:outline-white"
          : "w-full sm:w-auto bg-[#914B8C] text-white hover:bg-[#7d3f79] focus-visible:outline-[#914B8C]"
      }`}
    >
      {pending ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          Sending...
        </>
      ) : (
        "Subscribe"
      )}
    </button>
  );
}

/** The full block for a page: the same form on a card, spaced to sit between page sections. */
export function NewsletterSection({ source }: { source: Source }) {
  return (
    <section
      id="newsletter"
      aria-label="Newsletter"
      className="max-w-3xl mx-auto scroll-mt-24 px-4 sm:px-6 my-12 lg:my-16"
    >
      <div className="bg-[#F9E7D3] rounded-3xl p-6 sm:p-10 border border-[#914B8C]/15 shadow-[0_4px_25px_rgba(0,0,0,0.03)]">
        <NewsletterSignup variant="section" source={source} />
      </div>
    </section>
  );
}
