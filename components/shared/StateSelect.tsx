"use client";

import type { Ref } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GST_STATES, gstStateByName } from "@/lib/gstStates";

interface StateSelectProps {
  /** The state as the form holds it: the text of a state, or anything older that no list entry matches. */
  value: string;
  onChange: (state: string) => void;
  id?: string;
  disabled?: boolean;
  /** Also given by FormControl, with aria-describedby, when the select sits inside a form field. */
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  className?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  placeholder?: string;
}

/**
 * The state or union territory picker for Indian addresses: the 36 names, spelled as the pincode data spells them.
 * A value that is a known alias (Orissa, UP) shows as its proper name and stays as it is until the customer picks
 * another one; a value nothing matches shows empty, so a choice is asked for.
 */
export function StateSelect({
  value,
  onChange,
  id,
  disabled,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
  className,
  triggerRef,
  placeholder = "Choose your state",
}: StateSelectProps) {
  const match = gstStateByName(value);
  return (
    <Select
      value={match?.name ?? null}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        ref={triggerRef}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={className ?? "w-full"}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      {/* As wide as the longest name (never wider than the screen), so a narrow field does not cut it. */}
      <SelectContent
        alignItemWithTrigger={false}
        className="max-h-72 w-auto min-w-(--anchor-width) max-w-[calc(100vw-1.5rem)]"
      >
        {GST_STATES.map((state) => (
          <SelectItem key={state.code} value={state.name}>
            {state.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * The note under a state field whose text no list entry matches (an address saved before the list, such as
 * "Bangalore"): the picker shows empty for it, and this says why and what to do.
 */
export function StateNotInListHint({ value }: { value: string }) {
  if (value.trim() === "" || gstStateByName(value)) return null;
  return (
    <p className="text-xs font-medium text-amber-800 break-words">
      Choose your state from the list. This address was saved with &ldquo;{value}&rdquo;, which is not on it.
    </p>
  );
}
