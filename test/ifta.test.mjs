import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  KM_PER_MILE,
  LITRES_PER_US_GALLON,
  US_GALLONS_PER_LITRE,
  MILES_PER_KM,
  IFTA_JURISDICTIONS,
  getIftaJurisdiction,
  isIftaJurisdiction,
  kmToMiles,
  milesToKm,
  litresToUsGallons,
  usGallonsToLitres,
  convertCadPerLitreToUsdPerGallon,
  convertUsdPerGallonToCadPerLitre,
  calculateIftaReturn,
} from "../src/index.js";

describe("@exspeedite/freight-ifta-calculator — Constants & 58-Jurisdiction Directory", () => {
  it("exports exact IFTA metric/imperial conversion constants", () => {
    assert.equal(KM_PER_MILE, 1.609344);
    assert.equal(LITRES_PER_US_GALLON, 3.785411784);
    assert.ok(Math.abs(US_GALLONS_PER_LITRE - 1 / 3.785411784) < 1e-15);
    assert.ok(Math.abs(MILES_PER_KM - 1 / 1.609344) < 1e-15);
  });

  it("includes all 58 IFTA member jurisdictions (48 contiguous U.S. states + 10 Canadian provinces)", () => {
    const all = Object.values(IFTA_JURISDICTIONS);
    const us = all.filter((j) => j.country === "US");
    const ca = all.filter((j) => j.country === "CA");

    assert.equal(all.length, 58);
    assert.equal(us.length, 48);
    assert.equal(ca.length, 10);

    // Non-IFTA jurisdictions must NOT be present
    for (const nonIfta of ["AK", "HI", "DC", "YT", "NT", "NU"]) {
      assert.equal(isIftaJurisdiction(nonIfta), false);
      assert.equal(getIftaJurisdiction(nonIfta), null);
    }

    // Verify metadata and ISO 3166-2 lookup
    const on = getIftaJurisdiction("CA-ON");
    assert.deepEqual(on, {
      code: "ON",
      isoCode: "CA-ON",
      name: "Ontario",
      country: "CA",
      defaultDistanceUnit: "km",
      defaultFuelUnit: "L",
      defaultCurrency: "CAD",
    });

    const mn = getIftaJurisdiction("us-mn");
    assert.equal(mn.code, "MN");
    assert.equal(mn.isoCode, "US-MN");
    assert.equal(mn.defaultDistanceUnit, "mi");
    assert.equal(mn.defaultFuelUnit, "gal");
  });
});

describe("Unit & Tax Rate Converters", () => {
  it("converts km <-> miles and litres <-> US gallons accurately", () => {
    assert.equal(milesToKm(1000), 1609.344);
    assert.equal(kmToMiles(1609.344), 1000);
    assert.equal(usGallonsToLitres(100), 378.5411784);
    assert.equal(litresToUsGallons(378.5411784), 100);
    assert.equal(kmToMiles(0), 0);
    assert.equal(litresToUsGallons(0), 0);
  });

  it("converts CAD/L <-> USD/gal symmetrically using quarterly FX rate", () => {
    const cadPerUsd = 1.38;
    const onCadPerLitre = 0.143;
    const usdPerGal = convertCadPerLitreToUsdPerGallon(onCadPerLitre, cadPerUsd);
    // (0.143 * 3.785411784) / 1.38 = 0.3922564384869565
    assert.ok(Math.abs(usdPerGal - 0.3922564385) < 1e-8);

    const roundTripCad = convertUsdPerGallonToCadPerLitre(usdPerGal, cadPerUsd);
    assert.ok(Math.abs(roundTripCad - onCadPerLitre) < 1e-12);
  });

  it("rejects negative values, NaN, and non-positive FX rates in converters", () => {
    assert.throws(() => kmToMiles(-1), RangeError);
    assert.throws(() => milesToKm(Number.NaN), TypeError);
    assert.throws(() => litresToUsGallons(-5), RangeError);
    assert.throws(() => usGallonsToLitres(Infinity), TypeError);
    assert.throws(() => convertCadPerLitreToUsdPerGallon(0.14, 0), RangeError);
    assert.throws(() => convertUsdPerGallonToCadPerLitre(0.3, -1.35), RangeError);
  });
});

describe("U.S.-Only Multi-State IFTA Return", () => {
  it("computes exact fleet MPG, taxable gallons, net due/credit, and return total across multiple states", () => {
    const result = calculateIftaReturn({
      currency: "USD",
      cadPerUsdRate: 1.38,
      trips: [
        { jurisdiction: "MN", distance: 3000, distanceUnit: "mi", fuelPurchased: 700, fuelUnit: "gal", taxRatePerGallonUsd: 0.285 },
        { jurisdiction: "WI", distance: 2400, distanceUnit: "mi", fuelPurchased: 300, fuelUnit: "gal", taxRatePerGallonUsd: 0.309 },
        { jurisdiction: "IL", distance: 1800, distanceUnit: "mi", fuelPurchased: 200, fuelUnit: "gal", taxRatePerGallonUsd: 0.757 },
      ],
    });

    // Fleet total: 7200 mi / 1200 gal = 6.00 MPG exact
    assert.equal(result.fleetTotalMiles, 7200);
    assert.equal(result.fleetTotalGallons, 1200);
    assert.equal(result.fleetMpg, 6);
    assert.equal(result.jurisdictionCount, 3);
    assert.equal(result.warnings.length, 0);

    const [mn, wi, il] = result.jurisdictions;
    // MN: 3000 / 6 = 500 taxable - 700 paid = -200 net * 0.285 = -$57.00 credit
    assert.equal(mn.taxableGallons, 500);
    assert.equal(mn.netTaxableGallons, -200);
    assert.equal(mn.taxDueOrCreditUsd, -57);

    // WI: 2400 / 6 = 400 taxable - 300 paid = +100 net * 0.309 = +$30.90 due
    assert.equal(wi.taxableGallons, 400);
    assert.equal(wi.netTaxableGallons, 100);
    assert.equal(wi.taxDueOrCreditUsd, 30.9);

    // IL: 1800 / 6 = 300 taxable - 200 paid = +100 net * 0.757 = +$75.70 due
    assert.equal(il.taxableGallons, 300);
    assert.equal(il.netTaxableGallons, 100);
    assert.equal(il.taxDueOrCreditUsd, 75.7);

    // Net return total: -57.00 + 30.90 + 75.70 = $49.60 USD
    assert.equal(result.netReturnTotalUsd, 49.6);
    assert.equal(result.netReturnTotal, 49.6);
    assert.equal(result.netReturnTotalCad, 68.45);
  });

  it("handles zero-tax states (e.g. OR $0.00/gal) without emitting missing-rate warnings", () => {
    const result = calculateIftaReturn({
      trips: [
        { jurisdiction: "WA", distance: 1200, distanceUnit: "mi", fuelPurchased: 250, fuelUnit: "gal", taxRatePerGallonUsd: 0.494 },
        { jurisdiction: "OR", distance: 600, distanceUnit: "mi", fuelPurchased: 50, fuelUnit: "gal", taxRatePerGallonUsd: 0 },
      ],
    });
    assert.equal(result.fleetMpg, 6);
    assert.equal(result.warnings.length, 0);
    const orRow = result.jurisdictions.find((j) => j.jurisdiction === "OR");
    assert.equal(orRow.netTaxableGallons, 50);
    assert.equal(orRow.taxDueOrCreditUsd, 0);
  });
});

describe("Canada-Only Metric IFTA Return (ON, QC, BC, AB)", () => {
  it("reconciles pure Canadian metric km/L and CAD/L rates with zero FX distortion", () => {
    const baseTrips = [
      { jurisdiction: "ON", distance: 4000, distanceUnit: "km", fuelPurchased: 1800, fuelUnit: "L", taxRatePerLitreCad: 0.143 },
      { jurisdiction: "QC", distance: 3000, distanceUnit: "km", fuelPurchased: 800, fuelUnit: "L", taxRatePerLitreCad: 0.202 },
      { jurisdiction: "BC", distance: 2000, distanceUnit: "km", fuelPurchased: 700, fuelUnit: "L", taxRatePerLitreCad: 0.15 },
      { jurisdiction: "AB", distance: 1000, distanceUnit: "km", fuelPurchased: 700, fuelUnit: "L", taxRatePerLitreCad: 0.13 },
    ];

    // Total: 10,000 km / 4,000 L = 2.50 km/L exact (40.00 L/100km)
    const r1 = calculateIftaReturn({ trips: baseTrips, currency: "CAD", cadPerUsdRate: 1.38 });
    const r2 = calculateIftaReturn({ trips: baseTrips, currency: "CAD", cadPerUsdRate: 1.42 });

    assert.equal(r1.fleetTotalKm, 10000);
    assert.equal(r1.fleetTotalLitres, 4000);
    assert.equal(r1.fleetKmPerLitre, 2.5);
    assert.equal(r1.fleetLitresPer100Km, 40);
    assert.equal(r1.currency, "CAD");

    // ON: taxable 1600 L - paid 1800 L = -200 L * 0.143 = -28.60 CAD
    // QC: taxable 1200 L - paid 800 L = +400 L * 0.202 = +80.80 CAD
    // BC: taxable 800 L - paid 700 L = +100 L * 0.150 = +15.00 CAD
    // AB: taxable 400 L - paid 700 L = -300 L * 0.130 = -39.00 CAD
    // Net total = -28.60 + 80.80 + 15.00 - 39.00 = +28.20 CAD
    const byCode = Object.fromEntries(r1.jurisdictions.map((j) => [j.jurisdiction, j]));
    assert.equal(byCode.ON.taxDueOrCreditCad, -28.6);
    assert.equal(byCode.QC.taxDueOrCreditCad, 80.8);
    assert.equal(byCode.BC.taxDueOrCreditCad, 15);
    assert.equal(byCode.AB.taxDueOrCreditCad, -39);
    assert.equal(r1.netReturnTotalCad, 28.2);
    assert.equal(r1.netReturnTotal, 28.2);

    // Pure Canadian CAD totals must remain identical regardless of CAD/USD FX rate
    assert.equal(r2.netReturnTotalCad, 28.2);
    assert.notEqual(r1.netReturnTotalUsd, r2.netReturnTotalUsd);
  });
});

describe("U.S.–Canada Cross-Border Mixed Units & FX Reconciliation", () => {
  it("reconciles mixed mi/km, gal/L, USD/gal, and CAD/L across Ontario, Michigan, Illinois, and Manitoba", () => {
    const fx = 1.38;
    const crossBorder = calculateIftaReturn({
      cadPerUsdRate: fx,
      currency: "USD",
      trips: [
        { jurisdiction: "ON", distance: 12400, distanceUnit: "km", fuelPurchased: 4200, fuelUnit: "L", taxRatePerLitreCad: 0.143 },
        { jurisdiction: "MI", distance: 6800, distanceUnit: "mi", fuelPurchased: 1250, fuelUnit: "gal", taxRatePerGallonUsd: 0.52 },
        { jurisdiction: "IL", distance: 5400, distanceUnit: "mi", fuelPurchased: 650, fuelUnit: "gal", taxRatePerGallonUsd: 0.757 },
        { jurisdiction: "MB", distance: 4600, distanceUnit: "km", fuelPurchased: 1500, fuelUnit: "L", taxRatePerLitreCad: 0.14 },
      ],
    });

    // Verify exact total distance & fuel aggregation
    const expectedMiles = kmToMiles(12400 + 4600) + 6800 + 5400;
    const expectedGal = litresToUsGallons(4200 + 1500) + 1250 + 650;
    assert.ok(Math.abs(crossBorder.fleetTotalMiles - expectedMiles) < 0.01);
    assert.ok(Math.abs(crossBorder.fleetTotalGallons - expectedGal) < 0.01);

    // Verify unit-invariance: converting every trip to imperial upfront yields identical totals
    const allImperial = calculateIftaReturn({
      cadPerUsdRate: fx,
      currency: "USD",
      trips: [
        {
          jurisdiction: "ON",
          distance: kmToMiles(12400),
          distanceUnit: "mi",
          fuelPurchased: litresToUsGallons(4200),
          fuelUnit: "gal",
          taxRatePerGallonUsd: convertCadPerLitreToUsdPerGallon(0.143, fx),
        },
        { jurisdiction: "MI", distance: 6800, distanceUnit: "mi", fuelPurchased: 1250, fuelUnit: "gal", taxRatePerGallonUsd: 0.52 },
        { jurisdiction: "IL", distance: 5400, distanceUnit: "mi", fuelPurchased: 650, fuelUnit: "gal", taxRatePerGallonUsd: 0.757 },
        {
          jurisdiction: "MB",
          distance: kmToMiles(4600),
          distanceUnit: "mi",
          fuelPurchased: litresToUsGallons(1500),
          fuelUnit: "gal",
          taxRatePerGallonUsd: convertCadPerLitreToUsdPerGallon(0.14, fx),
        },
      ],
    });

    assert.equal(crossBorder.fleetMpg, allImperial.fleetMpg);
    assert.equal(crossBorder.netReturnTotalUsd, allImperial.netReturnTotalUsd);
    assert.equal(crossBorder.netReturnTotalCad, allImperial.netReturnTotalCad);
  });
});

describe("Duplicate Jurisdiction Aggregation", () => {
  it("merges ELD mileage-only rows, fuel-card receipt rows, mixed units, and ISO 3166-2 aliases", () => {
    const result = calculateIftaReturn({
      cadPerUsdRate: 1.38,
      trips: [
        // Ontario split across 3 entries (mileage-only km, fuel-only L, and ISO code with miles)
        { jurisdiction: "ON", distance: 1609.344, distanceUnit: "km", taxRatePerLitreCad: 0.143 },
        { jurisdiction: "on", fuelPurchased: 757.0823568, fuelUnit: "L" }, // exact 200 gal
        { jurisdiction: "CA-ON", distance: 500, distanceUnit: "mi", fuelPurchased: 50, fuelUnit: "gal" },
        // Michigan split across 2 entries (rate via ratePerGalUsd alias)
        { jurisdiction: "MI", distance: 900, distanceUnit: "mi", fuelPurchased: 100, fuelUnit: "gal", ratePerGalUsd: 0.52 },
        { jurisdiction: "US-MI", distance: 600, distanceUnit: "mi", fuelPurchased: 150, fuelUnit: "gal" },
      ],
    });

    // ON total: 1000 mi + 500 mi = 1500 mi, 200 gal + 50 gal = 250 gal
    // MI total: 900 mi + 600 mi = 1500 mi, 100 gal + 150 gal = 250 gal
    // Fleet total: 3000 mi / 500 gal = 6.00 MPG exact -> 0 net tax in both
    assert.equal(result.tripEntryCount, 5);
    assert.equal(result.jurisdictionCount, 2);
    assert.equal(result.fleetTotalMiles, 3000);
    assert.equal(result.fleetTotalGallons, 500);
    assert.equal(result.fleetMpg, 6);

    const on = result.jurisdictions[0];
    const mi = result.jurisdictions[1];
    assert.equal(on.jurisdiction, "ON");
    assert.equal(on.entryCount, 3);
    assert.equal(on.miles, 1500);
    assert.equal(on.taxPaidGallons, 250);
    assert.equal(on.taxDueOrCreditUsd, 0);

    assert.equal(mi.jurisdiction, "MI");
    assert.equal(mi.entryCount, 2);
    assert.equal(mi.miles, 1500);
    assert.equal(mi.taxPaidGallons, 250);
    assert.equal(mi.taxDueOrCreditUsd, 0);
  });

  it("throws when duplicate jurisdiction rows specify conflicting tax rates", () => {
    assert.throws(
      () =>
        calculateIftaReturn({
          trips: [
            { jurisdiction: "MN", distance: 500, fuelPurchased: 100, taxRatePerGallonUsd: 0.285 },
            { jurisdiction: "MN", distance: 500, fuelPurchased: 100, taxRatePerGallonUsd: 0.31 },
          ],
        }),
      /Conflicting tax rates/
    );
  });
});

describe("Edge Cases, Precision Rounding & Input Validation", () => {
  it("supports custom precision (0, 2, 4) and eliminates negative zero", () => {
    const trips = [
      { jurisdiction: "TX", distance: 1000, distanceUnit: "mi", fuelPurchased: 150, fuelUnit: "gal", taxRatePerGallonUsd: 0.2 },
      { jurisdiction: "OK", distance: 500, distanceUnit: "mi", fuelPurchased: 75, fuelUnit: "gal", taxRatePerGallonUsd: 0.19 },
    ];

    const p2 = calculateIftaReturn({ trips, precision: 2 });
    const p4 = calculateIftaReturn({ trips, precision: 4 });
    const p0 = calculateIftaReturn({ trips, precision: 0 });

    // 1500 / 225 = 6.666666...
    assert.equal(p2.fleetMpg, 6.67);
    assert.equal(p4.fleetMpg, 6.6667);
    assert.equal(p0.fleetMpg, 7);
    assert.equal(Object.is(p2.netReturnTotalUsd, -0), false);
    assert.equal(p2.netReturnTotalUsd, 0);
  });

  it("emits an iftach.org warning when a jurisdiction omits its quarterly tax rate", () => {
    const result = calculateIftaReturn({
      trips: [
        { jurisdiction: "MN", distance: 600, distanceUnit: "mi", fuelPurchased: 100, fuelUnit: "gal" },
      ],
    });
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0], /iftach\.org/);
    assert.equal(result.netReturnTotalUsd, 0);
  });

  it("validates invalid inputs cleanly (negative distances, zero fuel, unknown units, non-IFTA jurisdictions)", () => {
    // Missing/empty trips
    assert.throws(() => calculateIftaReturn(), TypeError);
    assert.throws(() => calculateIftaReturn({ trips: [] }), RangeError);

    // Negative distance and negative fuel
    assert.throws(
      () => calculateIftaReturn({ trips: [{ jurisdiction: "MN", distance: -50, fuelPurchased: 100 }] }),
      RangeError
    );
    assert.throws(
      () => calculateIftaReturn({ trips: [{ jurisdiction: "MN", distance: 500, fuelPurchased: -10 }] }),
      RangeError
    );

    // Zero total fuel when computing MPG
    assert.throws(
      () =>
        calculateIftaReturn({
          trips: [
            { jurisdiction: "MN", distance: 500, distanceUnit: "mi", fuelPurchased: 0, fuelUnit: "gal" },
            { jurisdiction: "WI", distance: 300, distanceUnit: "mi", fuelPurchased: 0, fuelUnit: "gal" },
          ],
        }),
      /Total fuel purchased/
    );

    // Zero total distance when computing MPG
    assert.throws(
      () =>
        calculateIftaReturn({
          trips: [{ jurisdiction: "MN", distance: 0, distanceUnit: "mi", fuelPurchased: 100, fuelUnit: "gal" }],
        }),
      /Total fleet distance/
    );

    // Unknown units, currency, FX rate, precision, and non-IFTA jurisdiction
    assert.throws(
      () => calculateIftaReturn({ trips: [{ jurisdiction: "MN", distance: 500, distanceUnit: "yards", fuelPurchased: 100 }] }),
      /Unknown distanceUnit/
    );
    assert.throws(
      () => calculateIftaReturn({ trips: [{ jurisdiction: "MN", distance: 500, fuelPurchased: 100, fuelUnit: "imp_gal" }] }),
      /Unknown fuelUnit/
    );
    assert.throws(
      () => calculateIftaReturn({ trips: [{ jurisdiction: "MN", distance: 500, fuelPurchased: 100 }], currency: "EUR" }),
      /Unknown currency/
    );
    assert.throws(
      () => calculateIftaReturn({ trips: [{ jurisdiction: "MN", distance: 500, fuelPurchased: 100 }], cadPerUsdRate: 0 }),
      RangeError
    );
    assert.throws(
      () => calculateIftaReturn({ trips: [{ jurisdiction: "MN", distance: 500, fuelPurchased: 100 }], precision: 8 }),
      RangeError
    );
    assert.throws(
      () => calculateIftaReturn({ trips: [{ jurisdiction: "AK", distance: 500, fuelPurchased: 100 }] }),
      /Alaska is not an IFTA member jurisdiction/
    );
    assert.throws(
      () =>
        calculateIftaReturn({
          trips: [{ jurisdiction: "ON", distance: 500, fuelPurchased: 100, taxRatePerGallonUsd: 0.39, taxRatePerLitreCad: 0.143 }],
        }),
      /specifies both taxRatePerGallonUsd and taxRatePerLitreCad/
    );
  });
});
