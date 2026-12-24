"use client";

import { useRef, useTransition, type ComponentProps, type ReactNode } from "react";
import { Loader2, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface RetryButtonProps extends Pick<ComponentProps<typeof Button>, "size" | "variant"> {
  /** What to run: `refetch()`, a reload, `router.refresh()` or `router.push()`. A returned promise is waited for. */
  onRetry: () => unknown;
  children: ReactNode;
  /** The classes the button had before, so it looks the same. */
  className?: string;
  /** Shown before the label; swapped for the spinner while working. */
  icon?: LucideIcon;
  iconClassName?: string;
  /** Draw it with the shared `Button` (the admin screens that already used it) instead of a plain button. */
  ui?: boolean;
}

/**
 * The button on an error screen that tries again. It shows a spinner and is disabled from the click until the
 * work is done, so a slow reload gives a sign and cannot be started twice.
 *
 * The work runs in a transition: a promise is waited for, and `router.refresh()` or `router.push()` keep the
 * button busy until the page has arrived, as in `useOpenPage`. A failure is left to the screen to show.
 */
export function RetryButton({
  onRetry,
  children,
  className,
  icon: Icon,
  iconClassName,
  ui = false,
  size,
  variant,
}: RetryButtonProps) {
  const [isPending, startTransition] = useTransition();
  // The click handler runs again before the next render, so this stops a second click that state alone would let in.
  const running = useRef(false);

  const handleClick = () => {
    if (running.current) return;
    running.current = true;
    startTransition(async () => {
      try {
        await onRetry();
      } catch {
        // The screen shows its own error; nothing to add here.
      } finally {
        running.current = false;
      }
    });
  };

  const sign = isPending ? (
    <Loader2
      className={
        Icon
          ? cn(iconClassName, "animate-spin")
          : cn("inline-block w-4 h-4 animate-spin align-text-bottom", !ui && "mr-2")
      }
    />
  ) : Icon ? (
    <Icon className={iconClassName} />
  ) : null;

  if (ui) {
    return (
      <Button type="button" size={size} variant={variant} onClick={handleClick} disabled={isPending} className={className}>
        {sign}
        {children}
      </Button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className={cn(className, "disabled:opacity-70 disabled:cursor-not-allowed")}
    >
      {sign}
      {children}
    </button>
  );
}
