import { describe, it, expect } from "vitest";
import { formatPhp, formatInstallment } from "../currency";
import { isValidPhMobile, normalizePhMobile } from "../phone";
import { getProvinceEta, getLocalCities, getLocalBarangays, PSGC_REGIONS } from "../psgc";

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

  it("provides all 17 Philippine regions, 80+ provinces, local cities & barangays", () => {
    expect(PSGC_REGIONS.length).toBe(17);
    const totalProvinces = PSGC_REGIONS.reduce((sum, r) => sum + r.provinces.length, 0);
    expect(totalProvinces).toBeGreaterThanOrEqual(82);
    expect(getProvinceEta("Metro Manila")).toContain("Same-day");
    expect(getProvinceEta("Cebu")).toContain("business days");
    expect(getProvinceEta("Palawan")).toContain("business days");

    const palawanCities = getLocalCities("170000000", "175300000", "Palawan");
    expect(palawanCities.length).toBeGreaterThan(10);
    const cebuBrgys = getLocalBarangays("070000000", "072200000", "Cebu City");
    expect(cebuBrgys.length).toBeGreaterThan(20);
  });
});

