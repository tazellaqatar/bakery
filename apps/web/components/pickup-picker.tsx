"use client";

import { useMemo } from "react";
import { generatePickupSlots, groupSlotsByDay } from "@bakery/shared";
import { useHydrated } from "@/lib/use-hydrated";

interface PickupPickerProps {
  value: string;
  onChange: (slotId: string) => void;
}

export function PickupPicker({ value, onChange }: PickupPickerProps) {
  const hydrated = useHydrated();
  const groups = useMemo(
    () => (hydrated ? groupSlotsByDay(generatePickupSlots()) : []),
    [hydrated]
  );

  if (!hydrated) {
    return (
      <div className="h-24 animate-pulse rounded-xl border border-line bg-paper" />
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.dayLabel}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-cocoa-soft">
            {group.dayLabel}
          </p>
          <div className="flex flex-wrap gap-2">
            {group.slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => onChange(slot.id)}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  value === slot.id
                    ? "border-cocoa bg-cocoa text-cream"
                    : "border-line bg-paper text-cocoa-soft hover:border-cocoa/50"
                }`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        </div>
      ))}
      {groups.length === 0 && (
        <p className="text-sm text-cocoa-soft">
          No pickup slots left today — check back tomorrow morning.
        </p>
      )}
    </div>
  );
}
