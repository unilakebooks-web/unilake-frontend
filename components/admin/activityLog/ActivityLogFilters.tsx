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
import { UserRole } from "@/app/types/auth";
import { useAdminUsers } from "@/hooks/useAdminUsers";
import type { StaffActivityFilters } from "@/app/types/staffActivityLog";

type Filters = Omit<StaffActivityFilters, "page" | "pageSize">;

// The staff list for the dropdown: Master admins and sub-admins (the only roles that can appear in the log).
const STAFF_PAGE = 100;

export function ActivityLogFilters({
  onFiltersChange,
}: {
  onFiltersChange: (filters: Filters) => void;
}) {
  const [userId, setUserId] = useState("ALL");
  const [route, setRoute] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const admins = useAdminUsers({ role: UserRole.ADMIN, pageSize: STAFF_PAGE });
  const subAdmins = useAdminUsers({ role: UserRole.SUB_ADMIN, pageSize: STAFF_PAGE });
  const staff = [...(admins.data?.users ?? []), ...(subAdmins.data?.users ?? [])];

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
                : (staff.find((person) => person.id === value)?.name ?? "Staff member")
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All staff</SelectItem>
          {staff.map((person) => (
            <SelectItem key={person.id} value={person.id}>
              {person.name || person.email}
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

      <div className="flex items-center gap-2 w-full sm:w-auto">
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
