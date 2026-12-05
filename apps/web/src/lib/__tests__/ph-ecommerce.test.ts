import { describe, it, expect } from "vitest";
import { formatPhp, formatInstallment } from "../currency";
import { isValidPhMobile, normalizePhMobile } from "../phone";
import { getProvinceEta, PSGC_REGIONS } from "../psgc";

describe("Philippine E-Commerce Utilities", () => {
  it("formats PHP currency with peso sign and commas", () => {
    expect(formatPhp(94990)).toBe("₱94,990");
    expect(formatInstallment(94990, 12)).toContain("₱7,916/mo");
  });

  it("validates and normalizes +63 9XX XXX XXXX numbers", () => {
    expect(isValidPhMobile("+63 917 555 0199")).toBe(true);
    expect(isValidPhMobile("+639175550199")).toBe(true);
    expect(isValidPhMobile("08175550199")).toBe(false);
    expect(isValidPhMobile("0917 555 0199")).toBe(true);
    expect(isValidPhMobile("12345")).toBe(false);
    expect(normalizePhMobile("09175550199")).toBe("+63 917 555 0199");
  });

  it("provides PSGC regions and province delivery estimates", () => {
    expect(PSGC_REGIONS.length).toBeGreaterThanOrEqual(4);
    expect(getProvinceEta("Metro Manila")).toContain("Same-day");
    expect(getProvinceEta("Cebu")).toContain("business days");
  });
});

