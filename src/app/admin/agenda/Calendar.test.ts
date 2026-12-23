import { it, expect } from "vitest";
import { monthCells, monthStart } from "./Calendar";
import { date } from "./plan";
it("respeta años bisiestos, semanas completas y cambio de año", () => {
  expect(monthStart("2026-12-31", 1)).toBe("2027-01-01");
  expect(monthStart("2027-01-31", -1)).toBe("2026-12-01");
  expect(monthCells("2028-02-01")).toContain("2028-02-29");
  for (let m = 0; m < 36; m++) {
    const first = monthStart("2026-01-01", m),
      days = monthCells(first);
    expect(date(days[0]).getUTCDay()).toBe(1);
    expect(date(days[days.length - 1]).getUTCDay()).toBe(0);
    expect(days.filter((x) => x.startsWith(first.slice(0, 7))).length).toBe(
      new Date(+date(monthStart(first, 1)) - 86400000).getUTCDate(),
    );
  }
});
