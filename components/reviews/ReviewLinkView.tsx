"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader2, RefreshCw } from "lucide-react";
import { chauPhilomeneOne, hankenGrotesk } from "@/app/fonts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RetryButton } from "@/components/shared/RetryButton";
import StarPicker from "@/components/reviews/StarPicker";
import { useReviewLink, useSubmitBookReview } from "@/hooks/useBookReviews";
import { BOOK_REVIEW_TEXT_MAX, BOOK_REVIEW_TEXT_MIN } from "@/app/types/bookReview";
import { toImageUrl } from "@/lib/imageUrl";
import { getErrorCode, getErrorMessage } from "@/lib/utils";

const GENERIC_ERROR = "Something went wrong. Please try again.";

const Frame = ({ children }: { children: React.ReactNode }) => (
  <main className="min-h-screen bg-[#F8E7D2] flex items-start sm:items-center justify-center px-4 py-8 sm:py-12">
    <div
      className={`${hankenGrotesk.className} w-full max-w-lg bg-white rounded-3xl border border-[#914A8C]/15 shadow-sm p-5 sm:p-8`}
    >
      {children}
    </div>
  </main>
);

const Heading = ({ children }: { children: React.ReactNode }) => (
  <h1 className={`${chauPhilomeneOne.className} text-2xl sm:text-3xl text-[#914A8C] text-center`}>{children}</h1>
);

/**
 * The page a parent reaches from the review request email. The link names the order, so the book and the parent's
 * first name come from the server; there is nothing to sign in to and nothing to choose except stars and words.
 */
export default function ReviewLinkView({ token }: { token: string }) {
  const { data: info, isLoading, error, refetch } = useReviewLink(token);
  const submit = useSubmitBookReview(token);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<{ field: "rating" | "text"; message: string } | null>(null);

  if (isLoading) {
    return (
      <Frame>
        <div role="status" className="py-10">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#914A8C]" />
          <span className="sr-only">Loading</span>
        </div>
      </Frame>
    );
  }

  // A link that is unknown, expired or already used (also the one just used, below) is a final answer: no retry.
  if (getErrorCode(error) === "NOT_FOUND" || (submit.error && getErrorCode(submit.error) === "NOT_FOUND")) {
    return (
      <Frame>
        <Heading>This link cannot be used</Heading>
        <p className="text-sm sm:text-base text-neutral-600 mt-4 text-center">
          {getErrorMessage(submit.error ?? error, "This review link has expired or has already been used.")}
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center h-11 px-6 rounded-xl bg-[#914A8C] hover:bg-[#7d3f79] text-white text-sm font-semibold"
          >
            Go to UniLake Kids
          </Link>
        </div>
      </Frame>
    );
  }

  if (error || !info) {
    return (
      <Frame>
        <Heading>We could not open this page</Heading>
        <p className="text-sm sm:text-base text-neutral-600 mt-4 text-center">
          {getErrorMessage(error, GENERIC_ERROR)}
        </p>
        <div className="mt-6 flex justify-center">
          <RetryButton
            onRetry={() => refetch()}
            icon={RefreshCw}
            iconClassName="w-4 h-4"
            className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#914A8C] hover:bg-[#7d3f79] text-white text-sm font-semibold cursor-pointer"
          >
            Try Again
          </RetryButton>
        </div>
      </Frame>
    );
  }

  if (submit.isSuccess) {
    return (
      <Frame>
        <Heading>Thank you, {info.displayName}</Heading>
        <p className="text-sm sm:text-base text-neutral-600 mt-4 text-center" role="status">
          Your review has been received. Our team reads every review before it appears on the website, so it may take
          a little while to show.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center h-11 px-6 rounded-xl bg-[#914A8C] hover:bg-[#7d3f79] text-white text-sm font-semibold"
          >
            Back to UniLake Kids
          </Link>
        </div>
      </Frame>
    );
  }

  const length = text.trim().length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submit.isPending) return;
    if (rating < 1) {
      setProblem({ field: "rating", message: "Please choose a rating." });
      return;
    }
    if (length < BOOK_REVIEW_TEXT_MIN) {
      setProblem({ field: "text", message: `Please write at least ${BOOK_REVIEW_TEXT_MIN} characters.` });
      return;
    }
    setProblem(null);
    submit.mutate({ rating, text: text.trim() });
  };

  const cover = toImageUrl(info.coverUrl);

  return (
    <Frame>
      <Heading>How did you like the book?</Heading>

      <div className="mt-6 flex items-center gap-4">
        {cover && (
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-xl overflow-hidden border-2 border-neutral-200 bg-neutral-100">
            <Image src={cover} alt="" fill sizes="96px" className="object-cover" />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Your book</p>
          <p className="text-lg sm:text-xl font-extrabold text-neutral-900 break-words">{info.bookTitle}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <div>
          <StarPicker
            value={rating}
            onChange={(next) => {
              setRating(next);
              if (problem?.field === "rating") setProblem(null);
            }}
            invalid={problem?.field === "rating"}
            describedBy={problem?.field === "rating" ? "review-rating-error" : undefined}
          />
          {problem?.field === "rating" && (
            <p id="review-rating-error" role="alert" className="text-sm text-red-600 mt-1">
              {problem.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="review-text" className="block text-sm font-bold text-neutral-900 mb-2">
            Your review
          </label>
          <Textarea
            id="review-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (problem?.field === "text") setProblem(null);
            }}
            maxLength={BOOK_REVIEW_TEXT_MAX}
            rows={5}
            placeholder="What did your child think? What did you like most?"
            aria-invalid={problem?.field === "text" || undefined}
            aria-describedby={`review-text-hint${problem?.field === "text" ? " review-text-error" : ""}`}
            className="min-h-32 rounded-xl border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-900"
          />
          <div className="mt-1 flex items-start justify-between gap-3 text-xs text-neutral-500">
            <span id="review-text-hint">At least {BOOK_REVIEW_TEXT_MIN} characters.</span>
            <span aria-hidden="true" className="shrink-0 tabular-nums">
              {text.length} / {BOOK_REVIEW_TEXT_MAX}
            </span>
          </div>
          {problem?.field === "text" && (
            <p id="review-text-error" role="alert" className="text-sm text-red-600 mt-1">
              {problem.message}
            </p>
          )}
        </div>

        <p className="text-sm text-neutral-600 bg-[#F8E7D2]/60 rounded-xl px-4 py-3">
          Only your first name, <span className="font-bold text-neutral-900">{info.displayName}</span>, will be shown
          with your review. Our team reads it before it goes on the website.
        </p>

        {submit.isError && (
          <p role="alert" className="text-sm text-red-600">
            {getErrorMessage(submit.error, GENERIC_ERROR)}
          </p>
        )}

        <Button
          type="submit"
          disabled={submit.isPending}
          className="w-full h-12 rounded-xl bg-[#914A8C] hover:bg-[#7d3f79] text-white text-base font-semibold cursor-pointer"
        >
          {submit.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Sending...
            </>
          ) : (
            "Send My Review"
          )}
        </Button>
      </form>
    </Frame>
  );
}
