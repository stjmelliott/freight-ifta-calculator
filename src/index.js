/**
 * @exspeedite/freight-ifta-calculator
 * Zero-dependency IFTA Quarterly Fuel Tax & Canada–U.S. Metric/Imperial Reconciliation Engine.
 * Supports all 58 IFTA member jurisdictions (48 contiguous U.S. states + 10 Canadian provinces).
 * Node.js 18+ and Browser ES Module compatible.
 *
 * IMPORTANT TAX RATE NOTICE:
 * Per-jurisdiction IFTA fuel tax rates, state surcharges, and official quarterly CAD/USD
 * exchange rates change every quarter on IFTA, Inc. (https://www.iftach.org/).
 * This package provides deterministic unit conversions and reconciliation math only —
 * callers must supply current quarterly rates (`taxRatePerGallonUsd` or `taxRatePerLitreCad`)
 * and verify official figures with IFTA, Inc. and their base jurisdiction before filing.
 *
 * Live Browser Calculator: https://exspeedite.com/ifta-canada-us-km-litre-tax-calculator
 * EXSPEEDITE IFTA & Safety TMS: https://exspeedite.com/ifta
 * Public Freight MCP Server: https://exspeedite.com/freight-mcp-server
 * EXSPEEDITE Homepage: https://exspeedite.com/
 *
 * Maintained by Exspeedite LLC (a Strong Tower company; freight software since 2008).
 */

/** Exact international statute mile in kilometres (IFTA Procedures Manual standard). */
export const KM_PER_MILE = 1.609344;

/** Exact U.S. liquid gallon in litres (IFTA Procedures Manual standard). */
export const LITRES_PER_US_GALLON = 3.785411784;

/** U.S. liquid gallons per litre (1 / LITRES_PER_US_GALLON). */
export const US_GALLONS_PER_LITRE = 1 / LITRES_PER_US_GALLON;

/** Statute miles per kilometre (1 / KM_PER_MILE). */
export const MILES_PER_KM = 1 / KM_PER_MILE;

const NON_IFTA_HINTS = Object.freeze({
  AK: "Alaska is not an IFTA member jurisdiction.",
  HI: "Hawaii is not an IFTA member jurisdiction.",
  DC: "District of Columbia is not an IFTA member jurisdiction.",
  YT: "Yukon is not an IFTA member jurisdiction.",
  NT: "Northwest Territories is not an IFTA member jurisdiction.",
  NU: "Nunavut is not an IFTA member jurisdiction.",
});

const RAW_JURISDICTIONS = [
  // 10 Canadian IFTA Member Provinces
  ["AB", "CA-AB", "Alberta", "CA"],
  ["BC", "CA-BC", "British Columbia", "CA"],
  ["MB", "CA-MB", "Manitoba", "CA"],
  ["NB", "CA-NB", "New Brunswick", "CA"],
  ["NL", "CA-NL", "Newfoundland and Labrador", "CA"],
  ["NS", "CA-NS", "Nova Scotia", "CA"],
  ["ON", "CA-ON", "Ontario", "CA"],
  ["PE", "CA-PE", "Prince Edward Island", "CA"],
  ["QC", "CA-QC", "Quebec", "CA"],
  ["SK", "CA-SK", "Saskatchewan", "CA"],

  // 48 Contiguous U.S. IFTA Member States (excludes AK, HI, DC)
  ["AL", "US-AL", "Alabama", "US"],
  ["AR", "US-AR", "Arkansas", "US"],
  ["AZ", "US-AZ", "Arizona", "US"],
  ["CA", "US-CA", "California", "US"],
  ["CO", "US-CO", "Colorado", "US"],
  ["CT", "US-CT", "Connecticut", "US"],
  ["DE", "US-DE", "Delaware", "US"],
  ["FL", "US-FL", "Florida", "US"],
  ["GA", "US-GA", "Georgia", "US"],
  ["IA", "US-IA", "Iowa", "US"],
  ["ID", "US-ID", "Idaho", "US"],
  ["IL", "US-IL", "Illinois", "US"],
  ["IN", "US-IN", "Indiana", "US"],
  ["KS", "US-KS", "Kansas", "US"],
  ["KY", "US-KY", "Kentucky", "US"],
  ["LA", "US-LA", "Louisiana", "US"],
  ["MA", "US-MA", "Massachusetts", "US"],
  ["MD", "US-MD", "Maryland", "US"],
  ["ME", "US-ME", "Maine", "US"],
  ["MI", "US-MI", "Michigan", "US"],
  ["MN", "US-MN", "Minnesota", "US"],
  ["MO", "US-MO", "Missouri", "US"],
  ["MS", "US-MS", "Mississippi", "US"],
  ["MT", "US-MT", "Montana", "US"],
  ["NC", "US-NC", "North Carolina", "US"],
  ["ND", "US-ND", "North Dakota", "US"],
  ["NE", "US-NE", "Nebraska", "US"],
  ["NH", "US-NH", "New Hampshire", "US"],
  ["NJ", "US-NJ", "New Jersey", "US"],
  ["NM", "US-NM", "New Mexico", "US"],
  ["NV", "US-NV", "Nevada", "US"],
  ["NY", "US-NY", "New York", "US"],
  ["OH", "US-OH", "Ohio", "US"],
  ["OK", "US-OK", "Oklahoma", "US"],
  ["OR", "US-OR", "Oregon", "US"],
  ["PA", "US-PA", "Pennsylvania", "US"],
  ["RI", "US-RI", "Rhode Island", "US"],
  ["SC", "US-SC", "South Carolina", "US"],
  ["SD", "US-SD", "South Dakota", "US"],
  ["TN", "US-TN", "Tennessee", "US"],
  ["TX", "US-TX", "Texas", "US"],
  ["UT", "US-UT", "Utah", "US"],
  ["VA", "US-VA", "Virginia", "US"],
  ["VT", "US-VT", "Vermont", "US"],
  ["WA", "US-WA", "Washington", "US"],
  ["WI", "US-WI", "Wisconsin", "US"],
  ["WV", "US-WV", "West Virginia", "US"],
  ["WY", "US-WY", "Wyoming", "US"],
];

const jurisdictionDirectory = {};
for (const [code, isoCode, name, country] of RAW_JURISDICTIONS) {
  jurisdictionDirectory[code] = Object.freeze({
    code,
    isoCode,
    name,
    country,
    defaultDistanceUnit: country === "CA" ? "km" : "mi",
    defaultFuelUnit: country === "CA" ? "L" : "gal",
    defaultCurrency: country === "CA" ? "CAD" : "USD",
  });
}

/**
 * Frozen dictionary of all 58 IFTA member jurisdictions:
 * 48 contiguous U.S. states and 10 Canadian provinces.
 */
export const IFTA_JURISDICTIONS = Object.freeze(jurisdictionDirectory);

function assertNonNegativeFinite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
  if (value < 0) {
    throw new RangeError(`${name} cannot be negative (received ${value}).`);
  }
}

function assertPositiveFinite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
  if (value <= 0) {
    throw new RangeError(`${name} must be greater than zero (received ${value}).`);
  }
}

function roundTo(value, precision = 2) {
  if (!Number.isFinite(value) || value === 0) return 0;
  const factor = 10 ** precision;
  const sign = value < 0 ? -1 : 1;
  const rounded = (sign * Math.round(Math.abs(value) * factor * (1 + Number.EPSILON))) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function normalizeJurisdictionCode(input) {
  if (typeof input !== "string") return "";
  const cleaned = input.trim().toUpperCase();
  if (/^(US|CA)-[A-Z]{2}$/.test(cleaned)) {
    return cleaned.slice(3);
  }
  return cleaned;
}

/**
 * Looks up metadata for an IFTA member jurisdiction by 2-letter code (e.g. "ON", "MN")
 * or ISO 3166-2 code (e.g. "CA-ON", "US-MN"). Returns null if not an IFTA member.
 *
 * @param {string} code
 */
export function getIftaJurisdiction(code) {
  const normalized = normalizeJurisdictionCode(code);
  return IFTA_JURISDICTIONS[normalized] || null;
}

/**
 * Returns true if the supplied jurisdiction code is one of the 58 IFTA member jurisdictions.
 *
 * @param {string} code
 */
export function isIftaJurisdiction(code) {
  return getIftaJurisdiction(code) !== null;
}

/**
 * Converts kilometres to U.S. statute miles (`km / 1.609344`).
 *
 * @param {number} km
 * @returns {number}
 */
export function kmToMiles(km) {
  assertNonNegativeFinite(km, "km");
  return km / KM_PER_MILE;
}

/**
 * Converts U.S. statute miles to kilometres (`miles * 1.609344`).
 *
 * @param {number} miles
 * @returns {number}
 */
export function milesToKm(miles) {
  assertNonNegativeFinite(miles, "miles");
  return miles * KM_PER_MILE;
}

/**
 * Converts litres to U.S. liquid gallons (`litres / 3.785411784`).
 *
 * @param {number} litres
 * @returns {number}
 */
export function litresToUsGallons(litres) {
  assertNonNegativeFinite(litres, "litres");
  return litres / LITRES_PER_US_GALLON;
}

/**
 * Converts U.S. liquid gallons to litres (`gallons * 3.785411784`).
 *
 * @param {number} gallons
 * @returns {number}
 */
export function usGallonsToLitres(gallons) {
  assertNonNegativeFinite(gallons, "gallons");
  return gallons * LITRES_PER_US_GALLON;
}

/**
 * Converts a Canadian fuel tax rate in CAD per litre to USD per U.S. gallon:
 * `(cadPerLitre * LITRES_PER_US_GALLON) / cadPerUsdRate`.
 *
 * @param {number} cadPerLitre - Tax rate in Canadian dollars per litre (from iftach.org).
 * @param {number} cadPerUsdRate - Quarterly IFTA FX rate expressed as CAD per 1 USD (e.g. 1.38).
 * @returns {number}
 */
export function convertCadPerLitreToUsdPerGallon(cadPerLitre, cadPerUsdRate) {
  assertNonNegativeFinite(cadPerLitre, "cadPerLitre");
  assertPositiveFinite(cadPerUsdRate, "cadPerUsdRate");
  return (cadPerLitre * LITRES_PER_US_GALLON) / cadPerUsdRate;
}

/**
 * Converts a U.S. fuel tax rate in USD per U.S. gallon to CAD per litre:
 * `(usdPerGallon * cadPerUsdRate) / LITRES_PER_US_GALLON`.
 *
 * @param {number} usdPerGallon - Tax rate in U.S. dollars per U.S. gallon (from iftach.org).
 * @param {number} cadPerUsdRate - Quarterly IFTA FX rate expressed as CAD per 1 USD (e.g. 1.38).
 * @returns {number}
 */
export function convertUsdPerGallonToCadPerLitre(usdPerGallon, cadPerUsdRate) {
  assertNonNegativeFinite(usdPerGallon, "usdPerGallon");
  assertPositiveFinite(cadPerUsdRate, "cadPerUsdRate");
  return (usdPerGallon * cadPerUsdRate) / LITRES_PER_US_GALLON;
}

function normalizeDistanceUnit(unit, defaultUnit, index) {
  if (unit === undefined || unit === null) return defaultUnit;
  if (typeof unit !== "string") {
    throw new TypeError(`trips[${index}].distanceUnit must be 'mi' or 'km'.`);
  }
  const lower = unit.trim().toLowerCase();
  if (lower === "mi" || lower === "km") return lower;
  throw new RangeError(
    `Unknown distanceUnit '${unit}' at trips[${index}]. Expected 'mi' or 'km'.`
  );
}

function normalizeFuelUnit(unit, defaultUnit, index) {
  if (unit === undefined || unit === null) return defaultUnit;
  if (typeof unit !== "string") {
    throw new TypeError(`trips[${index}].fuelUnit must be 'gal' or 'L'.`);
  }
  const lower = unit.trim().toLowerCase();
  if (lower === "gal") return "gal";
  if (lower === "l") return "L";
  throw new RangeError(
    `Unknown fuelUnit '${unit}' at trips[${index}]. Expected 'gal' or 'L'.`
  );
}

/**
 * Calculates a multi-jurisdiction quarterly IFTA fuel tax return across U.S. states
 * and Canadian provinces, aggregating duplicate jurisdiction rows and reconciling
 * mixed mi/km distances, gal/L fuel purchases, and USD/CAD tax rates.
 *
 * Tax rates change quarterly on IFTA, Inc. (https://www.iftach.org/) — always pass
 * current quarterly rates (`taxRatePerGallonUsd` or `taxRatePerLitreCad`) and the
 * official quarterly FX rate (`cadPerUsdRate`) before filing official returns.
 *
 * @param {object} options
 * @param {Array<{
 *   jurisdiction: string,
 *   distance?: number,
 *   distanceUnit?: 'mi' | 'km',
 *   fuelPurchased?: number,
 *   fuelUnit?: 'gal' | 'L',
 *   taxRatePerGallonUsd?: number,
 *   taxRatePerLitreCad?: number,
 *   ratePerGalUsd?: number,
 *   ratePerLitreCad?: number
 * }>} options.trips
 * @param {number} [options.cadPerUsdRate=1.38] - Exchange rate expressed as CAD per 1 USD.
 * @param {'USD' | 'CAD'} [options.currency='USD'] - Base jurisdiction filing currency.
 * @param {number} [options.precision=2] - Decimal precision (integer 0–6) for rounded outputs.
 */
export function calculateIftaReturn(options) {
  if (!options || typeof options !== "object" || Array.isArray(options)) {
    throw new TypeError("calculateIftaReturn requires an options object with a trips array.");
  }

  const {
    trips,
    cadPerUsdRate = 1.38,
    currency = "USD",
    precision = 2,
  } = options;

  if (!Array.isArray(trips) || trips.length === 0) {
    throw new RangeError("trips must be a non-empty array of jurisdiction trip entries.");
  }

  assertPositiveFinite(cadPerUsdRate, "cadPerUsdRate");

  if (typeof currency !== "string") {
    throw new TypeError("currency must be 'USD' or 'CAD'.");
  }
  const normalizedCurrency = currency.trim().toUpperCase();
  if (normalizedCurrency !== "USD" && normalizedCurrency !== "CAD") {
    throw new RangeError(`Unknown currency '${currency}'. Expected 'USD' or 'CAD'.`);
  }

  if (!Number.isInteger(precision) || precision < 0 || precision > 6) {
    throw new RangeError(
      `precision must be an integer between 0 and 6 (received ${precision}).`
    );
  }

  const aggregated = new Map();

  for (let i = 0; i < trips.length; i++) {
    const entry = trips[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new TypeError(`trips[${i}] must be a trip entry object.`);
    }

    const rawCode = normalizeJurisdictionCode(entry.jurisdiction);
    const meta = IFTA_JURISDICTIONS[rawCode];
    if (!meta) {
      const hint = NON_IFTA_HINTS[rawCode] ? ` ${NON_IFTA_HINTS[rawCode]}` : "";
      throw new RangeError(
        `Unknown or non-IFTA jurisdiction '${entry.jurisdiction}' at trips[${i}].${hint} Expected one of the 58 IFTA member codes (48 contiguous U.S. states or 10 Canadian provinces).`
      );
    }

    const distance = entry.distance === undefined ? 0 : entry.distance;
    const fuelPurchased = entry.fuelPurchased === undefined ? 0 : entry.fuelPurchased;
    assertNonNegativeFinite(distance, `trips[${i}].distance`);
    assertNonNegativeFinite(fuelPurchased, `trips[${i}].fuelPurchased`);

    const distanceUnit = normalizeDistanceUnit(
      entry.distanceUnit,
      meta.defaultDistanceUnit,
      i
    );
    const fuelUnit = normalizeFuelUnit(entry.fuelUnit, meta.defaultFuelUnit, i);

    const usdRateInput =
      entry.taxRatePerGallonUsd !== undefined && entry.taxRatePerGallonUsd !== null
        ? entry.taxRatePerGallonUsd
        : entry.ratePerGalUsd;
    const cadRateInput =
      entry.taxRatePerLitreCad !== undefined && entry.taxRatePerLitreCad !== null
        ? entry.taxRatePerLitreCad
        : entry.ratePerLitreCad;

    const hasUsdRate = usdRateInput !== undefined && usdRateInput !== null;
    const hasCadRate = cadRateInput !== undefined && cadRateInput !== null;

    if (hasUsdRate && hasCadRate) {
      throw new RangeError(
        `trips[${i}] (${meta.code}) specifies both taxRatePerGallonUsd and taxRatePerLitreCad; supply only one rate basis per entry.`
      );
    }

    let rowRateUsdPerGal = null;
    let rowRateCadPerLitre = null;
    if (hasUsdRate) {
      assertNonNegativeFinite(usdRateInput, `trips[${i}].taxRatePerGallonUsd`);
      rowRateUsdPerGal = usdRateInput;
      rowRateCadPerLitre = convertUsdPerGallonToCadPerLitre(usdRateInput, cadPerUsdRate);
    } else if (hasCadRate) {
      assertNonNegativeFinite(cadRateInput, `trips[${i}].taxRatePerLitreCad`);
      rowRateCadPerLitre = cadRateInput;
      rowRateUsdPerGal = convertCadPerLitreToUsdPerGallon(cadRateInput, cadPerUsdRate);
    }

    const miles = distanceUnit === "km" ? kmToMiles(distance) : distance;
    const km = distanceUnit === "mi" ? milesToKm(distance) : distance;
    const gallons = fuelUnit === "L" ? litresToUsGallons(fuelPurchased) : fuelPurchased;
    const litres = fuelUnit === "gal" ? usGallonsToLitres(fuelPurchased) : fuelPurchased;

    let bucket = aggregated.get(meta.code);
    if (!bucket) {
      bucket = {
        meta,
        miles: 0,
        km: 0,
        gallons: 0,
        litres: 0,
        entryCount: 0,
        rateUsdPerGal: null,
        rateCadPerLitre: null,
      };
      aggregated.set(meta.code, bucket);
    }

    bucket.miles += miles;
    bucket.km += km;
    bucket.gallons += gallons;
    bucket.litres += litres;
    bucket.entryCount += 1;

    if (rowRateUsdPerGal !== null) {
      if (
        bucket.rateUsdPerGal !== null &&
        Math.abs(bucket.rateUsdPerGal - rowRateUsdPerGal) > 1e-6
      ) {
        throw new RangeError(
          `Conflicting tax rates specified for jurisdiction '${meta.code}' across duplicate trip rows.`
        );
      }
      bucket.rateUsdPerGal = rowRateUsdPerGal;
      bucket.rateCadPerLitre = rowRateCadPerLitre;
    }
  }

  let exactFleetTotalMiles = 0;
  let exactFleetTotalKm = 0;
  let exactFleetTotalGallons = 0;
  let exactFleetTotalLitres = 0;

  for (const bucket of aggregated.values()) {
    exactFleetTotalMiles += bucket.miles;
    exactFleetTotalKm += bucket.km;
    exactFleetTotalGallons += bucket.gallons;
    exactFleetTotalLitres += bucket.litres;
  }

  if (exactFleetTotalGallons <= 0) {
    throw new RangeError(
      "Total fuel purchased across all trips must be greater than zero to compute Fleet MPG."
    );
  }
  if (exactFleetTotalMiles <= 0) {
    throw new RangeError(
      "Total fleet distance across all trips must be greater than zero to compute Fleet MPG."
    );
  }

  const exactFleetMpg = exactFleetTotalMiles / exactFleetTotalGallons;
  const exactFleetKmPerLitre = exactFleetTotalKm / exactFleetTotalLitres;
  const exactFleetLitresPer100Km = (exactFleetTotalLitres / exactFleetTotalKm) * 100;

  const ratePrecision = Math.max(precision, 4);
  const warnings = [];
  const jurisdictions = [];
  let netReturnTotalUsdSum = 0;
  let netReturnTotalCadSum = 0;

  for (const bucket of aggregated.values()) {
    let effectiveRateUsdPerGal = bucket.rateUsdPerGal;
    let effectiveRateCadPerLitre = bucket.rateCadPerLitre;

    if (effectiveRateUsdPerGal === null) {
      effectiveRateUsdPerGal = 0;
      effectiveRateCadPerLitre = 0;
      warnings.push(
        `No quarterly tax rate supplied for ${bucket.meta.code} (${bucket.meta.name}); defaulted to 0. Confirm current quarterly rates at https://www.iftach.org/.`
      );
    }

    const exactTaxableGallons = bucket.miles / exactFleetMpg;
    const exactTaxableLitres = exactTaxableGallons * LITRES_PER_US_GALLON;
    const exactNetTaxableGallons = exactTaxableGallons - bucket.gallons;
    const exactNetTaxableLitres = exactTaxableLitres - bucket.litres;

    const exactTaxDueUsd = exactNetTaxableGallons * effectiveRateUsdPerGal;
    const exactTaxDueCad = exactTaxDueUsd * cadPerUsdRate;

    const taxDueOrCreditUsd = roundTo(exactTaxDueUsd, precision);
    const taxDueOrCreditCad = roundTo(exactTaxDueCad, precision);

    netReturnTotalUsdSum += taxDueOrCreditUsd;
    netReturnTotalCadSum += taxDueOrCreditCad;

    jurisdictions.push({
      jurisdiction: bucket.meta.code,
      isoCode: bucket.meta.isoCode,
      name: bucket.meta.name,
      country: bucket.meta.country,
      entryCount: bucket.entryCount,
      miles: roundTo(bucket.miles, precision),
      km: roundTo(bucket.km, precision),
      taxPaidGallons: roundTo(bucket.gallons, precision),
      taxPaidLitres: roundTo(bucket.litres, precision),
      taxableGallons: roundTo(exactTaxableGallons, precision),
      taxableLitres: roundTo(exactTaxableLitres, precision),
      netTaxableGallons: roundTo(exactNetTaxableGallons, precision),
      netTaxableLitres: roundTo(exactNetTaxableLitres, precision),
      taxRatePerGallonUsd: roundTo(effectiveRateUsdPerGal, ratePrecision),
      taxRatePerLitreCad: roundTo(effectiveRateCadPerLitre, ratePrecision),
      taxDueOrCreditUsd,
      taxDueOrCreditCad,
      taxDueOrCredit:
        normalizedCurrency === "CAD" ? taxDueOrCreditCad : taxDueOrCreditUsd,
    });
  }

  const netReturnTotalUsd = roundTo(netReturnTotalUsdSum, precision);
  const netReturnTotalCad = roundTo(netReturnTotalCadSum, precision);

  return {
    currency: normalizedCurrency,
    cadPerUsdRate,
    precision,
    fleetTotalMiles: roundTo(exactFleetTotalMiles, precision),
    fleetTotalKm: roundTo(exactFleetTotalKm, precision),
    fleetTotalGallons: roundTo(exactFleetTotalGallons, precision),
    fleetTotalLitres: roundTo(exactFleetTotalLitres, precision),
    fleetMpg: roundTo(exactFleetMpg, precision),
    fleetKmPerLitre: roundTo(exactFleetKmPerLitre, precision),
    fleetLitresPer100Km: roundTo(exactFleetLitresPer100Km, precision),
    netReturnTotalUsd,
    netReturnTotalCad,
    netReturnTotal:
      normalizedCurrency === "CAD" ? netReturnTotalCad : netReturnTotalUsd,
    jurisdictionCount: jurisdictions.length,
    tripEntryCount: trips.length,
    jurisdictions,
    warnings,
    disclaimer:
      "IFTA fuel tax rates, state surcharges, and official quarterly CAD/USD exchange rates change every quarter. Always verify published rates at https://www.iftach.org/ and your base jurisdiction tax portal before official filing.",
  };
}
