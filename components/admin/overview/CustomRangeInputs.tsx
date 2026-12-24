"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { customRangeProblem, formatCustomRange, istDay, type CustomRange } from "@/lib/statsRange";
import { cn } from "@/lib/utils";

/**
 * The two date boxes of the Custom range: India days, both included.
 *
 * `value` is the window the page is using. It only changes to a pair that
 * passes `customRangeProblem`, so a box that is cleared or half typed (a date
 * box can pass through year 0002 on the way to 2027) never reaches the server:
 * the last good window stays on screen and the reason is written underneath.
 */
export function CustomRangeInputs({
  value,
  onChange,
}: {
  value: CustomRange;
  onChange: (range: CustomRange) => void;
}) {
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState(value.to);
  const today = istDay();
  const problem = customRangeProblem(from, to, today);

  function change(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    if (!customRangeProblem(nextFrom, nextTo, today)) {
      onChange({ from: nextFrom, to: nextTo });
    }
  }

  return (
    <div className="lg:text-right">
      <div className="flex items-center gap-2 lg:justify-end">
        <Input
          type="date"
          value={from}
          min="2000-01-01"
          max={to && to <= today ? to : today}
          onChange={(e) => change(e.target.value, to)}
          aria-label="From date"
          aria-invalid={!!problem}
          className="h-10 w-auto min-w-0 flex-1 sm:flex-none rounded-xl bg-white border-neutral-200"
        />
        <span className="text-sm text-neutral-500">to</span>
        <Input
          type="date"
          value={to}
          min={from || "2000-01-01"}
          max={today}
          onChange={(e) => change(from, e.target.value)}
          aria-label="To date"
          aria-invalid={!!problem}
          className="h-10 w-auto min-w-0 flex-1 sm:flex-none rounded-xl bg-white border-neutral-200"
        />
      </div>
      <p
        className={cn(
          "text-[11px] mt-1",
          problem ? "text-red-600 font-semibold" : "text-neutral-500"
        )}
      >
        {problem
          ? `${problem}. The page still shows ${formatCustomRange(value)}.`
          : "Dates are Indian time (IST), both days included"}
      </p>
    </div>
  );
}
