import * as psgc from "psgc";

export interface PsgcBarangay {
  code: string;
  name: string;
}

export interface PsgcCity {
  code: string;
  name: string;
  zipCode: string;
  barangays: PsgcBarangay[];
}

export interface PsgcProvince {
  code: string;
  name: string;
  etaDays: string;
  cities: PsgcCity[];
}

export interface PsgcRegion {
  code: string;
  name: string;
  provinces: PsgcProvince[];
}

export const NCR_REGION_CODE = "130000000";

/**
 * Complete list of all 17 Philippine Regions and 82+ Provinces (+ NCR Metro Manila),
 * paired with live PSGC API loaders for all 1,634 cities/municipalities and 42,000+ barangays.
 */
export const PSGC_REGIONS: PsgcRegion[] = [
  {
    code: "130000000",
    name: "National Capital Region (NCR)",
    provinces: [
      {
        code: "133900000",
        name: "Metro Manila",
        etaDays: "Same-day to 2 business days",
        cities: [
          {
            code: "137404000",
            name: "Quezon City",
            zipCode: "1100",
            barangays: [
              { code: "137404001", name: "Bagumbayan" },
              { code: "137404002", name: "Diliman" },
              { code: "137404003", name: "Socorro (Cubao)" },
              { code: "137404004", name: "Loyola Heights" },
            ],
          },
          {
            code: "137602000",
            name: "Makati City",
            zipCode: "1200",
            barangays: [
              { code: "137602001", name: "Bel-Air" },
              { code: "137602002", name: "Poblacion" },
              { code: "137602003", name: "San Lorenzo" },
            ],
          },
          {
            code: "137607000",
            name: "Taguig City",
            zipCode: "1630",
            barangays: [
              { code: "137607001", name: "Fort Bonifacio (BGC)" },
              { code: "137607002", name: "Ususan" },
            ],
          },
          {
            code: "133900000",
            name: "City of Manila",
            zipCode: "1000",
            barangays: [
              { code: "133901001", name: "Ermita" },
              { code: "133901002", name: "Malate" },
            ],
          },
        ],
      },
    ],
  },
  {
    code: "140000000",
    name: "Cordillera Administrative Region (CAR)",
    provinces: [
      { code: "140100000", name: "Abra", etaDays: "3–5 business days", cities: [] },
      { code: "148100000", name: "Apayao", etaDays: "4–6 business days", cities: [] },
      { code: "141100000", name: "Benguet", etaDays: "2–4 business days", cities: [] },
      { code: "142700000", name: "Ifugao", etaDays: "3–5 business days", cities: [] },
      { code: "143200000", name: "Kalinga", etaDays: "3–5 business days", cities: [] },
      { code: "144400000", name: "Mountain Province", etaDays: "3–5 business days", cities: [] },
    ],
  },
  {
    code: "010000000",
    name: "Region I (Ilocos Region)",
    provinces: [
      { code: "012800000", name: "Ilocos Norte", etaDays: "3–5 business days", cities: [] },
      { code: "012900000", name: "Ilocos Sur", etaDays: "3–5 business days", cities: [] },
      { code: "013300000", name: "La Union", etaDays: "2–4 business days", cities: [] },
      { code: "015500000", name: "Pangasinan", etaDays: "2–4 business days", cities: [] },
    ],
  },
  {
    code: "020000000",
    name: "Region II (Cagayan Valley)",
    provinces: [
      { code: "020900000", name: "Batanes", etaDays: "5–8 business days", cities: [] },
      { code: "021500000", name: "Cagayan", etaDays: "3–5 business days", cities: [] },
      { code: "023100000", name: "Isabela", etaDays: "3–5 business days", cities: [] },
      { code: "025000000", name: "Nueva Vizcaya", etaDays: "3–5 business days", cities: [] },
      { code: "025700000", name: "Quirino", etaDays: "3–5 business days", cities: [] },
    ],
  },
  {
    code: "030000000",
    name: "Region III (Central Luzon)",
    provinces: [
      { code: "037700000", name: "Aurora", etaDays: "3–5 business days", cities: [] },
      { code: "030800000", name: "Bataan", etaDays: "2–4 business days", cities: [] },
      { code: "031400000", name: "Bulacan", etaDays: "1–3 business days", cities: [] },
      { code: "034900000", name: "Nueva Ecija", etaDays: "2–4 business days", cities: [] },
      { code: "035400000", name: "Pampanga", etaDays: "2–3 business days", cities: [] },
      { code: "036900000", name: "Tarlac", etaDays: "2–4 business days", cities: [] },
      { code: "037100000", name: "Zambales", etaDays: "2–4 business days", cities: [] },
    ],
  },
  {
    code: "040000000",
    name: "Region IV-A (CALABARZON)",
    provinces: [
      { code: "041000000", name: "Batangas", etaDays: "2–3 business days", cities: [] },
      {
        code: "042100000",
        name: "Cavite",
        etaDays: "2–3 business days",
        cities: [
          {
            code: "042103000",
            name: "Bacoor City",
            zipCode: "4102",
            barangays: [
              { code: "042103001", name: "Molino III" },
              { code: "042103002", name: "Talaba IV" },
            ],
          },
        ],
      },
      {
        code: "043400000",
        name: "Laguna",
        etaDays: "2–3 business days",
        cities: [
          {
            code: "043428000",
            name: "Santa Rosa City",
            zipCode: "4026",
            barangays: [
              { code: "043428001", name: "Balibago" },
              { code: "043428002", name: "Don Jose" },
            ],
          },
        ],
      },
      { code: "045600000", name: "Quezon", etaDays: "2–4 business days", cities: [] },
      { code: "045800000", name: "Rizal", etaDays: "1–3 business days", cities: [] },
    ],
  },
  {
    code: "170000000",
    name: "MIMAROPA Region",
    provinces: [
      { code: "174000000", name: "Marinduque", etaDays: "4–6 business days", cities: [] },
      { code: "175100000", name: "Occidental Mindoro", etaDays: "4–6 business days", cities: [] },
      { code: "175200000", name: "Oriental Mindoro", etaDays: "4–6 business days", cities: [] },
      { code: "175300000", name: "Palawan", etaDays: "4–7 business days", cities: [] },
      { code: "175900000", name: "Romblon", etaDays: "4–7 business days", cities: [] },
    ],
  },
  {
    code: "050000000",
    name: "Region V (Bicol Region)",
    provinces: [
      { code: "050500000", name: "Albay", etaDays: "3–5 business days", cities: [] },
      { code: "051600000", name: "Camarines Norte", etaDays: "3–5 business days", cities: [] },
      { code: "051700000", name: "Camarines Sur", etaDays: "3–5 business days", cities: [] },
      { code: "052000000", name: "Catanduanes", etaDays: "4–6 business days", cities: [] },
      { code: "054100000", name: "Masbate", etaDays: "4–6 business days", cities: [] },
      { code: "056200000", name: "Sorsogon", etaDays: "3–5 business days", cities: [] },
    ],
  },
  {
    code: "060000000",
    name: "Region VI (Western Visayas)",
    provinces: [
      { code: "060400000", name: "Aklan", etaDays: "3–5 business days", cities: [] },
      { code: "060600000", name: "Antique", etaDays: "3–5 business days", cities: [] },
      { code: "061900000", name: "Capiz", etaDays: "3–5 business days", cities: [] },
      { code: "067900000", name: "Guimaras", etaDays: "3–5 business days", cities: [] },
      { code: "063000000", name: "Iloilo", etaDays: "3–5 business days", cities: [] },
      { code: "064500000", name: "Negros Occidental", etaDays: "3–5 business days", cities: [] },
    ],
  },
  {
    code: "070000000",
    name: "Region VII (Central Visayas)",
    provinces: [
      { code: "071200000", name: "Bohol", etaDays: "3–5 business days", cities: [] },
      {
        code: "072200000",
        name: "Cebu",
        etaDays: "3–5 business days",
        cities: [
          {
            code: "072217000",
            name: "Cebu City",
            zipCode: "6000",
            barangays: [
              { code: "072217001", name: "Lahug" },
              { code: "072217002", name: "Mabolo" },
            ],
          },
        ],
      },
      { code: "074600000", name: "Negros Oriental", etaDays: "3–5 business days", cities: [] },
      { code: "076100000", name: "Siquijor", etaDays: "4–6 business days", cities: [] },
    ],
  },
  {
    code: "080000000",
    name: "Region VIII (Eastern Visayas)",
    provinces: [
      { code: "087800000", name: "Biliran", etaDays: "4–6 business days", cities: [] },
      { code: "082600000", name: "Eastern Samar", etaDays: "4–6 business days", cities: [] },
      { code: "083700000", name: "Leyte", etaDays: "3–5 business days", cities: [] },
      { code: "084800000", name: "Northern Samar", etaDays: "4–6 business days", cities: [] },
      { code: "086000000", name: "Samar (Western Samar)", etaDays: "4–6 business days", cities: [] },
      { code: "086400000", name: "Southern Leyte", etaDays: "4–6 business days", cities: [] },
    ],
  },
  {
    code: "090000000",
    name: "Region IX (Zamboanga Peninsula)",
    provinces: [
      { code: "097200000", name: "Zamboanga del Norte", etaDays: "4–6 business days", cities: [] },
      { code: "097300000", name: "Zamboanga del Sur", etaDays: "4–6 business days", cities: [] },
      { code: "098300000", name: "Zamboanga Sibugay", etaDays: "4–6 business days", cities: [] },
    ],
  },
  {
    code: "100000000",
    name: "Region X (Northern Mindanao)",
    provinces: [
      { code: "101300000", name: "Bukidnon", etaDays: "4–6 business days", cities: [] },
      { code: "101800000", name: "Camiguin", etaDays: "5–7 business days", cities: [] },
      { code: "103500000", name: "Lanao del Norte", etaDays: "4–6 business days", cities: [] },
      { code: "104200000", name: "Misamis Occidental", etaDays: "4–6 business days", cities: [] },
      { code: "104300000", name: "Misamis Oriental", etaDays: "4–6 business days", cities: [] },
    ],
  },
  {
    code: "110000000",
    name: "Region XI (Davao Region)",
    provinces: [
      { code: "118200000", name: "Davao de Oro", etaDays: "4–6 business days", cities: [] },
      { code: "112300000", name: "Davao del Norte", etaDays: "4–6 business days", cities: [] },
      {
        code: "112400000",
        name: "Davao del Sur",
        etaDays: "4–6 business days",
        cities: [
          {
            code: "112402000",
            name: "Davao City",
            zipCode: "8000",
            barangays: [
              { code: "112402001", name: "Buhangin" },
              { code: "112402002", name: "Talomo" },
            ],
          },
        ],
      },
      { code: "118600000", name: "Davao Occidental", etaDays: "5–7 business days", cities: [] },
      { code: "112500000", name: "Davao Oriental", etaDays: "4–6 business days", cities: [] },
    ],
  },
  {
    code: "120000000",
    name: "Region XII (SOCCSKSARGEN)",
    provinces: [
      { code: "124700000", name: "Cotabato (North Cotabato)", etaDays: "4–6 business days", cities: [] },
      { code: "128000000", name: "Sarangani", etaDays: "4–6 business days", cities: [] },
      { code: "126300000", name: "South Cotabato", etaDays: "4–6 business days", cities: [] },
      { code: "126500000", name: "Sultan Kudarat", etaDays: "4–6 business days", cities: [] },
    ],
  },
  {
    code: "160000000",
    name: "Region XIII (Caraga)",
    provinces: [
      { code: "160200000", name: "Agusan del Norte", etaDays: "4–6 business days", cities: [] },
      { code: "160300000", name: "Agusan del Sur", etaDays: "4–6 business days", cities: [] },
      { code: "168500000", name: "Dinagat Islands", etaDays: "5–7 business days", cities: [] },
      { code: "166700000", name: "Surigao del Norte", etaDays: "4–6 business days", cities: [] },
      { code: "166800000", name: "Surigao del Sur", etaDays: "4–6 business days", cities: [] },
    ],
  },
  {
    code: "150000000",
    name: "Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)",
    provinces: [
      { code: "150700000", name: "Basilan", etaDays: "5–8 business days", cities: [] },
      { code: "153600000", name: "Lanao del Sur", etaDays: "5–7 business days", cities: [] },
      { code: "153800000", name: "Maguindanao", etaDays: "5–7 business days", cities: [] },
      { code: "156600000", name: "Sulu", etaDays: "5–8 business days", cities: [] },
      { code: "157000000", name: "Tawi-Tawi", etaDays: "6–9 business days", cities: [] },
    ],
  },
];

export function getProvinceEta(provinceName: string): string {
  for (const r of PSGC_REGIONS) {
    const found = r.provinces.find((p) => p.name === provinceName);
    if (found) return found.etaDays;
  }
  return "3–7 business days nationwide";
}

const PROVINCE_NAME_ALIASES: Record<string, string> = {
  "Cotabato (North Cotabato)": "Cotabato",
  "Samar (Western Samar)": "Samar",
};

/**
 * Resolve all cities/municipalities for any Philippine province 100% locally via the `psgc` dataset.
 */
export function getLocalCities(regionCode: string, provinceCode: string, provinceName: string): PsgcCity[] {
  const localRegion = PSGC_REGIONS.find((r) => r.code === regionCode);
  const localProvince = localRegion?.provinces.find((p) => p.code === provinceCode);
  const seeded = localProvince?.cities ?? [];

  const lookupName = (PROVINCE_NAME_ALIASES[provinceName] ?? provinceName).toLowerCase();
  const matchedProvince = psgc.provinces
    .all()
    .find((p) => p.name.toLowerCase() === lookupName);

  if (!matchedProvince || matchedProvince.municipalities.length === 0) {
    return seeded;
  }

  return matchedProvince.municipalities
    .map((m, idx) => {
      const displayName = m.city && !m.name.toLowerCase().includes("city") && !m.name.toLowerCase().includes("manila")
        ? `${m.name} City`
        : m.name;
      const seedMatch = seeded.find(
        (s) =>
          s.name.toLowerCase() === m.name.toLowerCase() ||
          s.name.toLowerCase() === displayName.toLowerCase() ||
          s.name.toLowerCase().includes(m.name.toLowerCase())
      );
      return {
        code: seedMatch?.code ?? `${provinceCode.slice(0, 4)}${String(idx + 1).padStart(2, "0")}000`,
        name: seedMatch?.name ?? displayName,
        zipCode: seedMatch?.zipCode ?? "",
        barangays: seedMatch?.barangays ?? [],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Resolve all barangays for a Philippine city/municipality 100% locally via the `psgc` dataset.
 */
export function getLocalBarangays(
  regionCode: string,
  provinceCode: string,
  cityName: string,
  fallback: PsgcBarangay[] = []
): PsgcBarangay[] {
  if (!cityName) return fallback;
  const normalizeCityName = (val: string) =>
    val
      .replace(/^City of\s+/i, "")
      .replace(/\s+(City\s+)?Capital$/i, "")
      .replace(/\s+City$/i, "")
      .trim()
      .toLowerCase();

  const cleanCity = normalizeCityName(cityName);
  const regionPrefix = regionCode.slice(0, 2);
  const provincePrefix = provinceCode.slice(0, 4);
  const all = psgc.barangays.all();

  let matches = all.filter((b) => {
    const code = String(b.code ?? "");
    const citymun = normalizeCityName(String(b.citymun ?? ""));
    return code.startsWith(provincePrefix) && citymun === cleanCity;
  });

  if (matches.length === 0) {
    matches = all.filter((b) => {
      const code = String(b.code ?? "");
      const citymun = normalizeCityName(String(b.citymun ?? ""));
      return code.startsWith(regionPrefix) && citymun === cleanCity;
    });
  }

  if (matches.length === 0) {
    matches = all.filter((b) => normalizeCityName(String(b.citymun ?? "")) === cleanCity);
  }

  if (matches.length === 0) return fallback;

  return matches
    .map((b, idx) => ({ code: String(b.code ?? `${provincePrefix}${idx}`), name: b.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
