# Wings49 HR Skill Runway

A workforce age-structure and skills-demand calculator for small and mid-sized companies, in German (default) and English.
It is a rebuild of the prototype and the technical handover in [`_source/`](_source/).

The calculator runs **entirely in the browser**. The team list and uploaded files are never sent to a server.
By default only the chosen language is saved (`localStorage`, key `sr_lang`). If the user switches on
"Keep the list in this browser", the list and settings are also kept in `localStorage` (`sr_team`) on that device;
switching it off deletes them. The PDF report (print dialog) and CSV exports are created in the browser too.

## Stack

| Part | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript, built with Vite | Typed, testable, fast |
| Pages | Prerendered static HTML per language (`/de/…`, `/en/…`) | Search engines get full content, `lang`, `hreflang` and canonical links. Hosts on any static or EU server, no PHP or Node at runtime |
| Calculation | `src/core/` (pure TypeScript, no DOM) | Same logic as the prototype and the workbook. Can be ported 1:1 to PHP for a server-side PDF (option B) |
| Excel reading | SheetJS 0.20.3 (vendor release), loaded only when an Excel file is chosen | The npm `xlsx` 0.18.5 package has known vulnerabilities |
| Fonts | Roboto via `@fontsource`, self-hosted | No Google Fonts requests (German case law) |

No external request is made at runtime (checked by an e2e test). A strict CSP is possible because there are no inline scripts or styles.

## Commands

```bash
npm install
npm run dev        # http://localhost:5173/de/
npm run build      # data → type check → client build → SSR build → prerender into dist/
npm run serve      # serve dist/ on http://localhost:4173 with the production headers (CSP) and 404 pages
npm test           # unit tests (calculation, BA matching, CSV import, DE/EN text parity)
npx playwright install chromium && npm run test:e2e   # browser tests on the built dist/, desktop + 390 px phone
npm run release    # build, then refuse if the site is not fit to go live (see below)
```

The e2e tests run against the built `dist/` served with the headers from `public/_headers` (`scripts/serve-dist.mjs`),
so run `npm run build` first. One test fails on any CSP violation or console error.

**Before deploying, `npm run release` must pass.** It fails when a built page still contains a legal
`[placeholder]` or draft note, or loads anything from another origin. Deploy only the
`dist/` folder it produces. The same headers must be set on the real server (`deploy/nginx.conf` or `public/_headers`).

Build variables:
- `BASE_PATH=/skill-runway/` if the tool lives under a sub-path of an existing site (default `/`).
- `VITE_SITE_URL` (default `https://wings49.com`) for canonical, `hreflang` and sitemap URLs.

## Demo files

[`demo/`](demo/) holds a fictional 30-person company for live demos: `Demo-Team_Skill-Runway.xlsx` (sheet
`Employee_Input`, German headers), `Demo-Team_Skill-Runway_DE.csv` (semicolon) and `…_EN.csv` (comma, English
headers). Upload any of them with "Datei hochladen"; all three give 30 / 4 / 9 / 14 / 9 in planning year 2026.
The `demo/` folder is not part of the build.

## Project layout

```
data/                     Editable sources (no data in code)
  ba_2025.csv             BA Fachkräfteengpassanalyse 2025, 519 rows (code, name, level, score, …)
  role_rules.json         47 job-title → BA occupation rules (regex on lower-case title, ordered)
  roles.json, departments.json   DE/EN suggestion lists
  sample_employees.json   Fictional 50-person sample
scripts/build-data.mjs    Validates /data and writes src/data/ba.generated.json (runs before build and test)
scripts/prerender.mjs     Writes static HTML per page and language, the start-page redirect, 404s, sitemap.xml
src/core/                 calc.ts (risk, months left, routes), analysis.ts (metrics, market, chart, scenario),
                          ba.ts (BaMatcher), importer.ts (CSV/Excel), settings.ts (constants)
src/i18n/de.json, en.json All visible texts (German is the master). The tests fail if a key or placeholder is missing
src/calculator/           Team editor, results, dialogs
src/pages/                Calculator page, legal pages (DRAFT), 404
deploy/nginx.conf         Example server config with security headers
public/_headers           Same headers for Netlify / Cloudflare Pages
public/embed.js           Embed snippet for the main website
```

## Yearly BA update

1. Add the new year's rows to `data/ba_<year>.csv` (same columns), then set `ACTIVE_YEAR` in `scripts/build-data.mjs`.
2. Check `data/role_rules.json`. Each rule points to a BA `code` + `level`. The build fails if a rule points to a row that no longer exists.
3. Update the source year in the texts (`mktSrc`, `foot1`, `how5`) in `src/i18n/*.json`.
4. Run `npm test` and `npm run build`.

## Putting it on the Adler & Pfau / Wings49 website

Pick one option:

- **Sub-path on the same domain** (best for SEO): build with `BASE_PATH=/skill-runway/` and serve `dist/` at that path.
- **Embed with an iframe** on any page (works with any CMS):
  ```html
  <div data-skill-runway data-lang="de"></div>
  <script src="https://TOOL-HOST/embed.js" defer></script>
  ```
  The embedded version (`?embed=1`) hides the tool's own header, hero and footer branding. The iframe grows with the content; only a height number is exchanged.
  Add the parent site's origin to `frame-ancestors` in the CSP (`deploy/nginx.conf` / `public/_headers`).

## Checked against the handover

- Section 12 reference results: 12-person example 12 / 1 / 4 / 6 / 6 and 50-person example 50 / 2 / 7 / 14 / 9 (year 2026, no birth months). Both are unit tests.
- German first: `/` redirects to `/de/` unless the visitor chose English before. The DE/EN switch changes every text and the address without a reload, and keeps the team and the results.
- CSV (semicolon or comma, BOM, quotes, UTF-8 or Windows-1252) and Excel (sheet `Employee_Input` or the first sheet), DE/EN headers, hoch/mittel/niedrig.

**Changes from the prototype (deliberate):**
- Rows with an implausible age (under 14 or over 90) are flagged and not counted.
- Upload limits: 5 MB and 1,000 people.
- Job market rows are grouped by BA code + skill level (the prototype grouped by name).
- BA occupation names stay German in English mode (handover section 7); the English description appears as a sub-line.
- Extras: CSV template download, inline field errors, long lists collapse after 10 rows.

## Still open (handover sections 11 and 13)

- **Paid PDF report, payment, login:** the report section is a placeholder ("Preis folgt"). The calculation in `src/core` is ready for option A (PDF in the browser) or for porting to PHP for option B.
- **Legal pages:** switched off for now (`LEGAL_PAGES = false` in `src/routes.ts`): not built, not linked. Datenschutz and Impressum are **drafts** with `[placeholders]`; to publish them, fill those in and set the flag to `true`. They need the company details and a review by the data protection officer. Terms are needed once payment exists.
- **DPO checks:** `localStorage` for the language choice, hosting provider and log retention.
- **Role matching:** the 47 rules should be reviewed and extended by someone who knows the trades.
