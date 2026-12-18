"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { StaffActivityFilters, StaffActivityStaff } from "@/app/types/staffActivityLog";

type Filters = Omit<StaffActivityFilters, "page" | "pageSize">;

function staffLabel(person?: StaffActivityStaff) {
  return person ? person.name || person.email || "Removed account" : "Staff member";
}

// The staff list comes with the log itself: loading the account list here would add rows to the log
// every time the page is opened.
export function ActivityLogFilters({
  staff,
  onFiltersChange,
}: {
  staff: StaffActivityStaff[];
  onFiltersChange: (filters: Filters) => void;
}) {
  const [userId, setUserId] = useState("ALL");
  const [route, setRoute] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Debounced like the other admin lists: the route box hits the server on every keystroke otherwise.
  useEffect(() => {
    const handler = setTimeout(() => {
      onFiltersChange({
        userId: userId === "ALL" ? undefined : userId,
        route: route.trim() || undefined,
        from: from || undefined,
        to: to || undefined,
      });
    }, 400);
    return () => clearTimeout(handler);
  }, [userId, route, from, to, onFiltersChange]);

  const hasActiveFilters = userId !== "ALL" || route !== "" || from !== "" || to !== "";

  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 items-center bg-white/60 backdrop-blur-sm p-3 rounded-2xl border border-[#914A8C]/15 shadow-sm">
      <Select value={userId} onValueChange={(value) => setUserId(value ?? "ALL")}>
        <SelectTrigger className="w-full sm:w-[220px] h-10 rounded-xl bg-white border-neutral-200 font-medium">
          <SelectValue>
            {(value: string) =>
              value === "ALL"
                ? "All staff"
                : staffLabel(staff.find((person) => person.id === value))
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All staff</SelectItem>
          {staff.map((person) => (
            <SelectItem key={person.id} value={person.id}>
              {staffLabel(person)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        value={route}
        onChange={(e) => setRoute(e.target.value)}
        placeholder="Route, e.g. /orders/:orderId/shipping-address"
        aria-label="Route"
        className="h-10 w-full sm:w-[300px] rounded-xl bg-white border-neutral-200"
      />

      <div className="w-full sm:w-auto">
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
            aria-label="From date"
            className="h-10 rounded-xl bg-white border-neutral-200"
          />
          <span className="text-sm text-neutral-500">to</span>
          <Input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
            aria-label="To date"
            className="h-10 rounded-xl bg-white border-neutral-200"
          />
        </div>
        <p className="text-[11px] text-neutral-500 mt-1">Dates are Indian time (IST)</p>
      </div>

      {hasActiveFilters && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setUserId("ALL");
            setRoute("");
            setFrom("");
            setTo("");
          }}
          className="h-10 rounded-xl text-neutral-600"
        >
          <X className="w-4 h-4 mr-1" /> Clear
        </Button>
      )}
    </div>
  );
}
