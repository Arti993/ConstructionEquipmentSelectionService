import { it, expect } from "vitest";
import { expiryDate } from "./validity.ts";
it("keeps the expiry calendar date stable across timezone and month boundaries", () => {
  expect(expiryDate("2026-09-28T23:30:00Z", 14)).toBe("2026-10-12");
  expect(expiryDate("2026-09-29T02:30:00+03:00", 14)).toBe("2026-10-12");
  expect(expiryDate("2026-12-31T23:59:00Z", 1)).toBe("2027-01-01");
});
it("rejects fractional and invalid validity periods", () => {
  for (const days of [0, -1, 1.5, 91, NaN])
    expect(() => expiryDate("2026-09-28T00:00:00Z", days)).toThrow();
});
