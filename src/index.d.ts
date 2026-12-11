/**
 * TypeScript declarations for @exspeedite/freight-ifta-calculator
 * Zero-dependency IFTA Quarterly Fuel Tax & Canada–U.S. Metric/Imperial Reconciliation Engine.
 */

export type IftaCountry = "US" | "CA";
export type DistanceUnit = "mi" | "km";
export type FuelUnit = "gal" | "L";
export type IftaCurrency = "USD" | "CAD";

export type CanadianIftaProvinceCode =
  | "AB"
  | "BC"
  | "MB"
  | "NB"
  | "NL"
  | "NS"
  | "ON"
  | "PE"
  | "QC"
  | "SK";

export type UsIftaStateCode =
  | "AL"
  | "AR"
  | "AZ"
  | "CA"
  | "CO"
  | "CT"
  | "DE"
  | "FL"
  | "GA"
  | "IA"
  | "ID"
  | "IL"
  | "IN"
  | "KS"
  | "KY"
  | "LA"
  | "MA"
  | "MD"
  | "ME"
  | "MI"
  | "MN"
  | "MO"
  | "MS"
  | "MT"
  | "NC"
  | "ND"
  | "NE"
  | "NH"
  | "NJ"
  | "NM"
  | "NV"
  | "NY"
  | "OH"
  | "OK"
  | "OR"
  | "PA"
  | "RI"
  | "SC"
  | "SD"
  | "TN"
  | "TX"
  | "UT"
  | "VA"
  | "VT"
  | "WA"
  | "WI"
  | "WV"
  | "WY";

export type IftaJurisdictionCode = CanadianIftaProvinceCode | UsIftaStateCode;

export interface IftaJurisdictionInfo {
  readonly code: IftaJurisdictionCode;
  readonly isoCode: string;
  readonly name: string;
  readonly country: IftaCountry;
  readonly defaultDistanceUnit: DistanceUnit;
  readonly defaultFuelUnit: FuelUnit;
  readonly defaultCurrency: IftaCurrency;
}

export interface IftaTripEntry {
  /** 2-letter IFTA code (e.g. "ON", "MN") or ISO 3166-2 code (e.g. "CA-ON", "US-MN"). */
  jurisdiction: IftaJurisdictionCode | (string & {});
  /** Distance driven in this jurisdiction (defaults to 0 when omitted for fuel-only rows). */
  distance?: number;
  /** Distance unit: 'mi' or 'km' (defaults to jurisdiction's standard unit). */
  distanceUnit?: DistanceUnit;
  /** Tax-paid fuel purchased in this jurisdiction (defaults to 0 when omitted for mileage-only rows). */
  fuelPurchased?: number;
  /** Fuel volume unit: 'gal' or 'L' (defaults to jurisdiction's standard unit). */
  fuelUnit?: FuelUnit;
  /** Current quarterly IFTA fuel tax rate in USD per U.S. gallon (verify at https://www.iftach.org/). */
  taxRatePerGallonUsd?: number;
  /** Current quarterly IFTA fuel tax rate in CAD per litre (verify at https://www.iftach.org/). */
  taxRatePerLitreCad?: number;
  /** Alias for taxRatePerGallonUsd. */
  ratePerGalUsd?: number;
  /** Alias for taxRatePerLitreCad. */
  ratePerLitreCad?: number;
}

export interface CalculateIftaReturnOptions {
  /** Non-empty array of jurisdiction trip and/or fuel purchase rows. Duplicate jurisdictions are aggregated automatically. */
  trips: IftaTripEntry[];
  /** Quarterly IFTA exchange rate expressed as CAD per 1 USD (default: 1.38). Confirm quarterly at https://www.iftach.org/. */
  cadPerUsdRate?: number;
  /** Base jurisdiction filing currency: 'USD' or 'CAD' (default: 'USD'). */
  currency?: IftaCurrency;
  /** Decimal rounding precision (integer 0–6, default: 2). */
  precision?: number;
}

export interface IftaJurisdictionResult {
  jurisdiction: IftaJurisdictionCode;
  isoCode: string;
  name: string;
  country: IftaCountry;
  entryCount: number;
  miles: number;
  km: number;
  taxPaidGallons: number;
  taxPaidLitres: number;
  taxableGallons: number;
  taxableLitres: number;
  netTaxableGallons: number;
  netTaxableLitres: number;
  taxRatePerGallonUsd: number;
  taxRatePerLitreCad: number;
  taxDueOrCreditUsd: number;
  taxDueOrCreditCad: number;
  taxDueOrCredit: number;
}

export interface IftaReturnResult {
  currency: IftaCurrency;
  cadPerUsdRate: number;
  precision: number;
  fleetTotalMiles: number;
  fleetTotalKm: number;
  fleetTotalGallons: number;
  fleetTotalLitres: number;
  fleetMpg: number;
  fleetKmPerLitre: number;
  fleetLitresPer100Km: number;
  netReturnTotalUsd: number;
  netReturnTotalCad: number;
  netReturnTotal: number;
  jurisdictionCount: number;
  tripEntryCount: number;
  jurisdictions: IftaJurisdictionResult[];
  warnings: string[];
  disclaimer: string;
}

/** Exact statute mile in kilometres (1.609344). */
export declare const KM_PER_MILE: 1.609344;

/** Exact U.S. liquid gallon in litres (3.785411784). */
export declare const LITRES_PER_US_GALLON: 3.785411784;

/** U.S. liquid gallons per litre (1 / LITRES_PER_US_GALLON). */
export declare const US_GALLONS_PER_LITRE: number;

/** Statute miles per kilometre (1 / KM_PER_MILE). */
export declare const MILES_PER_KM: number;

/** Frozen directory of all 58 IFTA member jurisdictions (48 contiguous U.S. states + 10 Canadian provinces). */
export declare const IFTA_JURISDICTIONS: Readonly<Record<IftaJurisdictionCode, IftaJurisdictionInfo>>;

export declare function getIftaJurisdiction(code: string): IftaJurisdictionInfo | null;
export declare function isIftaJurisdiction(code: string): boolean;

export declare function kmToMiles(km: number): number;
export declare function milesToKm(miles: number): number;
export declare function litresToUsGallons(litres: number): number;
export declare function usGallonsToLitres(gallons: number): number;
export declare function convertCadPerLitreToUsdPerGallon(
  cadPerLitre: number,
  cadPerUsdRate: number
): number;
export declare function convertUsdPerGallonToCadPerLitre(
  usdPerGallon: number,
  cadPerUsdRate: number
): number;

export declare function calculateIftaReturn(options: CalculateIftaReturnOptions): IftaReturnResult;
