import { describe, expect, it } from "vitest";
import { availableActions, isUpcoming } from "./format";

const NOW = new Date(2026, 2, 4, 12);
const appt = (
  status: "requested" | "booked" | "checked_in" | "completed" | "cancelled" | "no_show",
  end = "2026-03-06T10:00:00.000Z",
) => ({
  status,
  providerId: "prov_1",
  end,
});

describe("appointment actions by role", () => {
  it("patients may only reschedule/cancel upcoming visits", () => {
    expect(availableActions("patient", appt("booked"), { now: NOW })).toEqual([
      "reschedule",
      "cancel",
    ]);
    expect(availableActions("patient", appt("completed"), { now: NOW })).toEqual([]);
    expect(
      availableActions("patient", appt("booked", "2026-03-01T10:00:00.000Z"), { now: NOW }),
    ).toEqual([]);
  });
  it("providers manage only their own schedule and can complete", () => {
    expect(availableActions("provider", appt("booked"), { providerId: "prov_1" })).toEqual([
      "check_in",
      "complete",
      "no_show",
      "reschedule",
      "cancel",
    ]);
    expect(availableActions("provider", appt("booked"), { providerId: "prov_2" })).toEqual([]);
    expect(availableActions("provider", appt("checked_in"), { providerId: "prov_1" })).toEqual([
      "complete",
      "reschedule",
      "cancel",
    ]);
  });
  it("reception checks in and moves, but cannot complete", () => {
    const a = availableActions("receptionist", appt("booked"));
    expect(a).toContain("check_in");
    expect(a).not.toContain("complete");
    expect(availableActions("receptionist", appt("requested"))).toContain("confirm");
    expect(availableActions("admin", appt("booked"))).toEqual([]);
  });
  it("classifies upcoming vs history", () => {
    expect(isUpcoming(appt("booked"), NOW)).toBe(true);
    expect(isUpcoming(appt("cancelled"), NOW)).toBe(false);
  });
});
