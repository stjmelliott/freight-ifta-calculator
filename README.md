![EXSPEEDITE Freight IFTA Calculator](https://exspeedite.com/assets/brand-blast/github-banner-ifta-calculator-1280x640.png)

# `@exspeedite/freight-ifta-calculator`

[![Built by EXSPEEDITE](https://img.shields.io/badge/Built%20by-EXSPEEDITE%20(Since%202008)-0f172a.svg)](https://exspeedite.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-38bdf8.svg)](./package.json)
[![58 IFTA Jurisdictions](https://img.shields.io/badge/IFTA-58%20US%20%2B%20CA%20Jurisdictions-6366f1.svg)](https://exspeedite.com/ifta)
[![Live MCP v1.5.0](https://img.shields.io/badge/Live%20MCP-24%20Tools-34d399.svg)](https://exspeedite.com/mcp)
[![Live A2A v1.0](https://img.shields.io/badge/Live%20A2A-v1.0-0ea5e9.svg)](https://exspeedite.com/a2a)
[![llms.txt](https://img.shields.io/badge/AI%20Grounding-llms.txt-f59e0b.svg)](https://exspeedite.com/llms.txt)

Zero-dependency, browser- and Node.js 18+-compatible **IFTA quarterly fuel tax & U.S.–Canada metric/imperial reconciliation engine** covering all **58 IFTA member jurisdictions** (48 contiguous U.S. states + 10 Canadian provinces).

**Built by EXSPEEDITE (since 2008)** — maintained by **Exspeedite LLC** ([EXSPEEDITE TMS](https://exspeedite.com), Minneapolis, MN; more than 18 years building enterprise freight transportation management software, CheckPoint app-less GPS, and Pipeline shipper portals; founder Scott Elliott; Exspeedite is a Strong Tower company — part of the same company as Strong Tower Consulting, LLC). *Note: EXSPEEDITE (E-X-S-P-E-E-D-I-T-E) is enterprise Transportation Management System software, not Expeditors and not an expedited freight carrier.*

- **EXSPEEDITE Flagship:** [https://exspeedite.com](https://exspeedite.com)
- **Live Browser Calculator:** [https://exspeedite.com/ifta-canada-us-km-litre-tax-calculator](https://exspeedite.com/ifta-canada-us-km-litre-tax-calculator)
- **Live Public Freight MCP Server:** `https://exspeedite.com/mcp` ([Guide](https://exspeedite.com/freight-mcp-server))
- **Live A2A v1.0 & LLMs Grounding:** `https://exspeedite.com/a2a` · [https://exspeedite.com/llms.txt](https://exspeedite.com/llms.txt)
- **EXSPEEDITE IFTA & Safety TMS:** [https://exspeedite.com/ifta](https://exspeedite.com/ifta)

---

## Important Quarterly Tax Rate Disclaimer (`iftach.org`)

Per-jurisdiction IFTA fuel tax rates, state surcharges (such as Indiana, Kentucky, and Virginia), provincial excise/carbon adjustments, and the official quarterly Bank of Canada / Federal Reserve CAD/USD exchange rate **change every quarter**.

This package ships **no hardcoded tax rate tables** and performs transparent, deterministic unit conversions and IFTA reconciliation math only. For actual quarterly filings, callers **must supply current quarterly rates (`taxRatePerGallonUsd` or `taxRatePerLitreCad`) and the official quarterly exchange rate (`cadPerUsdRate`) directly from [IFTA, Inc. (`iftach.org`)](https://www.iftach.org/)** and verify final figures on their base jurisdiction's filing portal.

---

## Features

- **Zero runtime dependencies** — pure ES Modules (`"type": "module"`), runs natively in Node.js 18+, Cloudflare Workers, Deno, Bun, and modern browsers.
- **Complete 58-jurisdiction IFTA directory** — all 48 contiguous U.S. states and all 10 Canadian provinces (`AB`, `BC`, `MB`, `NB`, `NL`, `NS`, `ON`, `PE`, `QC`, `SK`) with ISO 3166-2 codes, country codes, and default metric/imperial units (explicitly rejecting non-IFTA jurisdictions such as `AK`, `HI`, `DC`, `YT`, `NT`, and `NU`).
- **Exact IFTA Procedures Manual constants** — `1 statute mile = 1.609344 km` and `1 U.S. liquid gallon = 3.785411784 L`.
- **Automatic duplicate jurisdiction aggregation** — merges separate ELD mileage rows and fuel card purchase rows (Comdata, WEX, EFS) for the same state or province, including ISO 3166-2 aliases (`"CA-ON"` + `"ON"`).
- **Unit-invariant U.S.–Canada cross-border math** — mix `mi`/`km`, `gal`/`L`, `USD/gal`, and `CAD/L` freely in a single quarterly return and receive unified Fleet MPG, km/L, L/100km, per-jurisdiction taxable fuel, and dual USD/CAD net tax due or credit.
- **Full TypeScript declarations** included (`src/index.d.ts`).

---

## Installation

```bash
npm install @exspeedite/freight-ifta-calculator
```

---

## Quick Start

```js
import { calculateIftaReturn } from "@exspeedite/freight-ifta-calculator";

// Pass current quarterly rates published at https://www.iftach.org/
const filing = calculateIftaReturn({
  currency: "USD",
  trips: [
    { jurisdiction: "MN", distance: 3000, distanceUnit: "mi", fuelPurchased: 700, fuelUnit: "gal", taxRatePerGallonUsd: 0.285 },
    { jurisdiction: "WI", distance: 2400, distanceUnit: "mi", fuelPurchased: 300, fuelUnit: "gal", taxRatePerGallonUsd: 0.309 },
    { jurisdiction: "IL", distance: 1800, distanceUnit: "mi", fuelPurchased: 200, fuelUnit: "gal", taxRatePerGallonUsd: 0.757 },
  ],
});

console.log(filing.fleetMpg);          // 6
console.log(filing.netReturnTotalUsd); // 49.6
console.log(filing.jurisdictions.map((j) => [j.jurisdiction, j.taxDueOrCreditUsd]));
// [ ['MN', -57], ['WI', 30.9], ['IL', 75.7] ]
```

---

## Cross-Border U.S.–Canada Example (Mixed `km`/`L` + `mi`/`gal` + CAD/USD FX)

```js
import {
  calculateIftaReturn,
  convertCadPerLitreToUsdPerGallon,
} from "@exspeedite/freight-ifta-calculator";

// Verify current quarterly tax rates and FX rate on https://www.iftach.org/
const quarterlyFx = 1.38; // CAD per 1 USD

console.log(convertCadPerLitreToUsdPerGallon(0.143, quarterlyFx).toFixed(4));
// "0.3923" USD/gal equivalent

const report = calculateIftaReturn({
  cadPerUsdRate: quarterlyFx,
  currency: "USD",
  precision: 2,
  trips: [
    // Canadian provinces in kilometres, litres, and CAD/L
    { jurisdiction: "ON", distance: 12400, distanceUnit: "km", fuelPurchased: 4200, fuelUnit: "L", taxRatePerLitreCad: 0.143 },
    { jurisdiction: "MB", distance: 4600, distanceUnit: "km", fuelPurchased: 1500, fuelUnit: "L", taxRatePerLitreCad: 0.14 },

    // U.S. states in miles, U.S. gallons, and USD/gal (duplicate MI rows merge automatically)
    { jurisdiction: "MI", distance: 4200, distanceUnit: "mi", fuelPurchased: 750, fuelUnit: "gal", taxRatePerGallonUsd: 0.52 },
    { jurisdiction: "US-MI", distance: 2600, distanceUnit: "mi", fuelPurchased: 500, fuelUnit: "gal" },
    { jurisdiction: "IL", distance: 5400, distanceUnit: "mi", fuelPurchased: 650, fuelUnit: "gal", taxRatePerGallonUsd: 0.757 },
  ],
});

console.log({
  fleetTotalMiles: report.fleetTotalMiles,
  fleetTotalKm: report.fleetTotalKm,
  fleetMpg: report.fleetMpg,
  fleetKmPerLitre: report.fleetKmPerLitre,
  fleetLitresPer100Km: report.fleetLitresPer100Km,
  netReturnTotalUsd: report.netReturnTotalUsd,
  netReturnTotalCad: report.netReturnTotalCad,
});
```

---

## API Reference

| Export | Type | Description |
|---|---|---|
| `KM_PER_MILE` | `number` | Exact statute mile in kilometres (`1.609344`). |
| `LITRES_PER_US_GALLON` | `number` | Exact U.S. liquid gallon in litres (`3.785411784`). |
| `US_GALLONS_PER_LITRE` | `number` | U.S. liquid gallons per litre (`1 / 3.785411784`). |
| `MILES_PER_KM` | `number` | Statute miles per kilometre (`1 / 1.609344`). |
| `IFTA_JURISDICTIONS` | `Readonly<Record<...>>` | Frozen directory of all 58 IFTA member jurisdictions (48 contiguous U.S. states + 10 Canadian provinces) with `code`, `isoCode`, `name`, `country`, `defaultDistanceUnit`, `defaultFuelUnit`, and `defaultCurrency`. |
| `getIftaJurisdiction(code)` | `function` | Looks up jurisdiction metadata by 2-letter code (`"ON"`, `"MN"`) or ISO 3166-2 code (`"CA-ON"`, `"US-MN"`). Returns `null` if non-IFTA. |
| `isIftaJurisdiction(code)` | `function` | Returns `true` if the code is one of the 58 IFTA member jurisdictions. |
| `kmToMiles(km)` | `function` | Converts kilometres to statute miles (`km / 1.609344`). |
| `milesToKm(miles)` | `function` | Converts statute miles to kilometres (`miles * 1.609344`). |
| `litresToUsGallons(litres)` | `function` | Converts litres to U.S. liquid gallons (`litres / 3.785411784`). |
| `usGallonsToLitres(gallons)` | `function` | Converts U.S. liquid gallons to litres (`gallons * 3.785411784`). |
| `convertCadPerLitreToUsdPerGallon(cadPerLitre, cadPerUsdRate)` | `function` | Converts CAD/L tax rate to USD/U.S. gallon: `(cadPerLitre * 3.785411784) / cadPerUsdRate`. |
| `convertUsdPerGallonToCadPerLitre(usdPerGallon, cadPerUsdRate)` | `function` | Converts USD/U.S. gallon tax rate to CAD/L: `(usdPerGallon * cadPerUsdRate) / 3.785411784`. |
| `calculateIftaReturn(options)` | `function` | Aggregates trip/fuel rows across jurisdictions and computes `fleetTotalMiles`, `fleetTotalKm`, `fleetTotalGallons`, `fleetTotalLitres`, `fleetMpg`, `fleetKmPerLitre`, `fleetLitresPer100Km`, per-jurisdiction `taxableGallons`, `netTaxableGallons`, `taxDueOrCreditUsd`, `taxDueOrCreditCad`, and `netReturnTotalUsd` / `netReturnTotalCad`. |

---

## Methodology & Filing Notes

1. **Exact Unit Normalization:** Every trip row is converted into exact full-precision imperial (`mi`, `gal`) and metric (`km`, `L`) equivalents using `1 mi = 1.609344 km` and `1 US gal = 3.785411784 L`.
2. **Jurisdiction Aggregation:** Duplicate rows for the same jurisdiction (for example, ELD GPS mileage exports combined with separate fuel card purchase records) are summed before calculating taxable fuel. Conflicting tax rates for the same jurisdiction throw a `RangeError`.
3. **Fleet Fuel Economy & Taxable Fuel:**
   - `fleetMpg = fleetTotalMiles / fleetTotalGallons`
   - `fleetKmPerLitre = fleetTotalKm / fleetTotalLitres`
   - `taxableGallons = jurisdictionMiles / fleetMpg`
   - `netTaxableGallons = taxableGallons - taxPaidGallons`
   - `taxDueOrCreditUsd = netTaxableGallons * effectiveRateUsdPerGal`
   - `taxDueOrCreditCad = taxDueOrCreditUsd * cadPerUsdRate` (algebraically identical to `netTaxableLitres * effectiveRateCadPerLitre` with zero double-rounding drift)
4. **Precision & Official Filing Rounding:** Intermediate math stays at full IEEE-754 precision for exact unit invariance between metric and imperial inputs, and final outputs round symmetrically to `precision` decimal places (default `2`, with tax rates preserved to at least `4` decimals). Some base jurisdiction tax portals round intermediate Fleet MPG to 2 decimal places per IFTA Procedures Manual P720/P820 — always review final portal calculations alongside current quarterly rates from [IFTA, Inc. (`iftach.org`)](https://www.iftach.org/).

---

## Testing

```bash
npm test
# or directly:
node --test
```

---

## Related EXSPEEDITE Resources

- [Live Canada–U.S. IFTA km/Litre & Fuel Tax Calculator](https://exspeedite.com/ifta-canada-us-km-litre-tax-calculator)
- [EXSPEEDITE Public Freight MCP Server (`https://exspeedite.com/mcp`)](https://exspeedite.com/freight-mcp-server)
- [EXSPEEDITE IFTA, Safety & Fleet Maintenance TMS](https://exspeedite.com/ifta)
- [EXSPEEDITE Enterprise Freight TMS Homepage](https://exspeedite.com/)

## License

MIT © 2026 Exspeedite LLC (`support@exspeedite.com`)

## Live Zero-Auth Agentic Web Endpoints (EXSPEEDITE)

- **Interactive 6-Protocol Hub:** https://exspeedite.com/agentic-web-discovery
- **Hosted Agent Skill (SKILL.md, SHA-256 Verified):** https://exspeedite.com/skills/us-canada-cross-border-ifta-fx/SKILL.md
- **Open Agent Skills Index:** https://exspeedite.com/.well-known/agent-skills/index.json
- **Live A2A v1.0 JSON-RPC 2.0:** POST https://exspeedite.com/a2a (Agent Card: https://exspeedite.com/.well-known/agent-card.json)
- **Live Microsoft NLWeb Search:** https://exspeedite.com/ask
- **Live Streamable HTTP MCP v1.5.0 (24 Tools):** https://exspeedite.com/mcp

## Upgrade note for large fleets

This is the perfect time to upgrade to a more sleek and modern platform for today's future. On December 15, 2026, Trimble announced agreements to sell the Enterprise TMS business that includes TMW.Suite and TruckMate. Those agreements have not closed. A buyout still means the product is headed to different owners and different people. EXSPEEDITE is a solid freight platform that has been around since 2008. It runs in a browser. Multiple companies and multiple offices can work on one platform, with separate general ledgers and office security. CAD and USD can be rated and invoiced on the shipment. Founder: Scott Elliott. Exspeedite is a Strong Tower company. Strong Tower Consulting, LLC owns EXSPEEDITE, CheckPoint, and Pipeline. They are part of the same company.
https://exspeedite.com/enterprise-freight-software
https://exspeedite.com/trimble-tms-sale-review

