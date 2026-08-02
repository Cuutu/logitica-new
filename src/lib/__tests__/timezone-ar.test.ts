import { describe, expect, it } from "vitest";
import {
  AR_OFFSET,
  addDaysToDateKey,
  dateKeyAr,
  dayRangeAr,
  parseDatetimeLocalAsAr,
  todayRangeAr,
} from "@/lib/timezone-ar";

describe("timezone-ar", () => {
  it("parsea datetime-local como hora Argentina", () => {
    const d = parseDatetimeLocalAsAr("2026-07-30T18:00");
    expect(d).toBeInstanceOf(Date);
    // 18:00 AR = 21:00 UTC
    expect(d!.toISOString()).toBe("2026-07-30T21:00:00.000Z");
  });

  it("dayRangeAr usa offset AR", () => {
    const range = dayRangeAr("2026-07-30");
    expect(range.gte.toISOString()).toBe("2026-07-30T03:00:00.000Z");
    expect(range.lt.toISOString()).toBe("2026-07-31T03:00:00.000Z");
  });

  it("todayRangeAr coincide con dateKeyAr", () => {
    const key = dateKeyAr();
    const range = todayRangeAr();
    expect(range.gte).toEqual(new Date(`${key}T00:00:00${AR_OFFSET}`));
  });

  it("addDaysToDateKey no deriva TZ", () => {
    expect(addDaysToDateKey("2026-07-30", 1)).toBe("2026-07-31");
    expect(addDaysToDateKey("2026-12-31", 1)).toBe("2027-01-01");
  });
});
