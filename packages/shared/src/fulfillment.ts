import type { FulfillmentSlot } from "./types";

const OPEN_HOUR = 11;
const CLOSE_HOUR = 20;
const SLOT_MINUTES = 30;
const LEAD_MINUTES = 45;

function formatTime(date: Date): string {
  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const suffix = hours >= 12 ? "PM" : "AM";
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return `${display}:${minutes} ${suffix}`;
}

function dayLabelFor(date: Date, now: Date): string {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  return date.toLocaleDateString("en-US", { weekday: "long" });
}

export function formatFulfillmentLabel(date: Date, now: Date = new Date()): string {
  return `${dayLabelFor(date, now)} · ${formatTime(date)}`;
}

/**
 * Upcoming pickup / delivery slots, every 30 minutes during opening hours.
 * Skips Mondays (closed) and slots less than 45 minutes away.
 */
export function generateFulfillmentSlots(from: Date = new Date(), daysAhead = 3): FulfillmentSlot[] {
  const slots: FulfillmentSlot[] = [];
  const earliest = new Date(from.getTime() + LEAD_MINUTES * 60_000);

  for (let day = 0; day < daysAhead; day++) {
    const dayStart = new Date(from.getFullYear(), from.getMonth(), from.getDate() + day, OPEN_HOUR, 0, 0, 0);
    if (dayStart.getDay() === 1) continue; // Mondays closed

    const lastSlot = new Date(dayStart);
    lastSlot.setHours(CLOSE_HOUR - 1, 30, 0, 0); // last slot 30 min before close

    for (let slot = new Date(dayStart); slot <= lastSlot; slot = new Date(slot.getTime() + SLOT_MINUTES * 60_000)) {
      if (slot < earliest) continue;
      slots.push({
        id: slot.toISOString(),
        startsAt: slot.toISOString(),
        label: formatTime(slot),
        dayLabel: dayLabelFor(slot, from),
      });
    }
  }

  return slots;
}

export function groupSlotsByDay(slots: FulfillmentSlot[]): { dayLabel: string; slots: FulfillmentSlot[] }[] {
  const groups: { dayLabel: string; slots: FulfillmentSlot[] }[] = [];
  for (const slot of slots) {
    const group = groups.find((g) => g.dayLabel === slot.dayLabel);
    if (group) group.slots.push(slot);
    else groups.push({ dayLabel: slot.dayLabel, slots: [slot] });
  }
  return groups;
}
