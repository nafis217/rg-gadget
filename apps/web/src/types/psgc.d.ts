declare module "psgc" {
  export interface RawRegion {
    name: string;
    designation: string;
    provinces: { name: string; region: string }[];
  }
  export interface RawMunicipality {
    name: string;
    province: string;
    city: boolean;
  }
  export interface RawProvince {
    name: string;
    region: string;
    municipalities: RawMunicipality[];
  }
  export interface RawBarangay {
    code: string;
    name: string;
    citymun: string;
  }

  export const regions: { all: () => RawRegion[] };
  export const provinces: { all: () => RawProvince[] };
  export const municipalities: { all: () => RawMunicipality[] };
  export const barangays: { all: () => RawBarangay[] };
}

