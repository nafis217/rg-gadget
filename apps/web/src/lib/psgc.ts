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

/**
 * Maintained Philippine Standard Geographic Code (PSGC) hierarchy
 * Covering Metro Manila (NCR), Luzon, Visayas, and Mindanao key hubs.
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
              { code: "137404003", name: "Cubao (Socorro)" },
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
        ],
      },
    ],
  },
  {
    code: "040000000",
    name: "Region IV-A (CALABARZON)",
    provinces: [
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
    ],
  },
  {
    code: "070000000",
    name: "Region VII (Central Visayas)",
    provinces: [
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
    ],
  },
  {
    code: "110000000",
    name: "Region XI (Davao Region)",
    provinces: [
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

