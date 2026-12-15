import { describe, expect, it } from "vitest";
import {
  generateSlots,
  toDateKey,
  validateWeeklyAvailability,
  weeklyHours,
  worksOnWeekday,
} from "./slots";

const prov = {
  active: true,
  appointmentDurationMin: 30,
  weeklyAvailability: [
    { dayOfWeek: 5, start: "09:00", end: "10:00" },
    { dayOfWeek: 5, start: "13:00", end: "14:00" },
  ],
};

describe("slot generation", () => {
  it("builds 30-minute windows for each working range, skipping the gap", () => {
    const slots = generateSlots(prov, "2026-03-06"); // Friday
    expect(slots).toHaveLength(4);
    const hours = slots.map(
      (s) => new Date(s.start).getHours() * 60 + new Date(s.start).getMinutes(),
    );
    expect(hours).toEqual([540, 570, 780, 810]);
  });
  it("is empty on days off and for inactive providers", () => {
    expect(generateSlots(prov, "2026-03-07")).toEqual([]);
    expect(generateSlots({ ...prov, active: false }, "2026-03-06")).toEqual([]);
    expect(worksOnWeekday(prov, 5)).toBe(true);
    expect(worksOnWeekday(prov, 1)).toBe(false);
  });
  it("does not emit a slot that would overrun the range", () => {
    expect(generateSlots({ ...prov, appointmentDurationMin: 45 }, "2026-03-06")).toHaveLength(2);
  });
  it("formats local date keys", () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("availability validation", () => {
  it("accepts valid hours and totals them", () => {
    expect(validateWeeklyAvailability(prov.weeklyAvailability)).toBeNull();
    expect(weeklyHours(prov.weeklyAvailability)).toBe(2);
  });
  it("rejects reversed and overlapping ranges", () => {
    expect(validateWeeklyAvailability([{ dayOfWeek: 1, start: "10:00", end: "09:00" }])).toMatch(
      /after start/,
    );
    expect(
      validateWeeklyAvailability([
        { dayOfWeek: 1, start: "09:00", end: "11:00" },
        { dayOfWeek: 1, start: "10:30", end: "12:00" },
      ]),
    ).toMatch(/overlap/);
  });
});
