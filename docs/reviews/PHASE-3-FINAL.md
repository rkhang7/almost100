# Almost100 — Phase 3 Final Closure Report

- **Project:** Almost100 (`almost100@0.2.0`)
- **Phase:** Phase 3 — Core Engine, Modular Games, Website Integration & Static Verification
- **Closure Date:** 2026-12-24
- **Final Verification Gate:** `npm.exe run check:release` — **PASS** (`686` unit tests, `8/8` static build pages, `0` TypeScript errors, `364` dev E2E tests, `46` static production E2E tests, `audit:static` pass)

---

## 1. Completed Milestones

| Milestone | Scope Delivered | Status |
|---|---|---|
| **P3-01** | Core `ScoreCalculator`, `ScoreFormatter` (`vi-VN`), canonical `GameResult`, `RecordComparator` (`BigInt` ratio tie-breaking), `StorageAdapter`, `LocalStorageAdapter`, `MemoryStorageAdapter`, and idempotent `V1 -> V2` `LegacyMigration` | Complete |
| **P3-02** | Framework-independent `GameEngine` & `GameSession` state machine, `InputAdapter` (single-pointer tracking, `setPointerCapture`, keyboard repeat/editable guards), `CanvasSurface`, `GameShell`, `ResultPanel`, `CancelledPanel`, and dev-only harness | Complete |
| **P3-03** | Migrated **G03 (`perfect-second`)**: `performance.now()` timing, masked `?` surface, same-modality start/stop guard, signed early/late feedback, 3 recent attempts & trend detection | Complete |
| **P3-04** | Migrated **G02 (`find-center`)**: `1000×1000` grid, deterministic FNV-1a/Mulberry32 seeded challenges (`R ∈ [200, 350]`), touch loupe magnifier, keyboard 1-unit stepping + `Enter`, zoomed near-perfect detail | Complete |
| **P3-05** | Migrated **G01 (`perfect-circle`)**: `1000×1000` grid, `O=(500,500)`, `R ∈ [180, 420]`, 360-bin angular RMS + closure gap (`E = 0.8D + 0.2C`), exact squared-radius `100%` check, worst-deviation highlighting | Complete |
| **P3-06** | Website integration: Playful homepage `/`, `/vi/best/`, `/vi/about/`, `SiteHeader`/`SiteFooter`/`MobileMenu`, standardized `"Thách bạn"` share text, `AppStorageSession`, and retirement of `public/prototype.html` into isolated test fixtures | Complete |
| **P3-07** | Hardened `normalize-export-segments`, local `static-server`, `test:static` (`46` checks), `audit:static`, E2E helper consolidation, `--repeat-each=3` stability (`132/132`), `src/package.json`, a11y fixes, and `.github/workflows/verify.yml` | Complete |
| **P3-08** | Final architecture/engine/score/storage/UX/CI audit, `audit-static-lib` escape-decoding fix (`OBS-P3-14`), prefetch hygiene, 6-viewport verification + `docs/screenshots/p3-08/` (`21` PNGs), post-GC lifecycle check, and Phase 3 closure docs | Complete |

---

## 2. Final Architecture Overview

Almost100 follows a strict **pure-core / modular-game / thin-UI** architecture exported statically (`output: 'export'`, `trailingSlash: true`) to `out/`:

1. **Pure Domain & Engine Core (`src/core/`):**
   - `scoring/`: `calculateScore`, `formatScore`, `formatScoreResult`, `formatMilliseconds`, `formatSeconds`, `formatTimeDeviation`.
   - `results/`: `createGameResult`, `isGameResult`, `compareGameResults`, `evaluateRecord`, `getRecordGroup`.
   - `engine/`: `GameEngine`, `GameSession`, `createSystemClock` — zero React/DOM dependencies.
   - `input/`: `coordinates.ts` (pure DPR/aspect-ratio mapping) and `InputAdapter.ts` (browser pointer capture & keyboard adapter).
   - `storage/`: `StorageAdapter` (`RecordStore`, schema validation), `LocalStorageAdapter`, `MemoryStorageAdapter`, `LegacyMigrationParser`, `LegacyMigration`, `AppStorageSession`.
2. **Modular Game Registry & Modules (`src/games/`):**
   - `registry.ts` holds immutable `GameDefinition` metadata driving homepage cards, `/vi/about/`, and cross-game navigation (`getNextGame`).
   - Each game (`perfect-circle`, `find-center`, `perfect-second`) encapsulates `definition.ts`, pure `rules.ts`, `feedback.ts`, optional `geometry.ts`/`challenge.ts`/`sampling.ts`/`validation.ts`/`renderer.ts`, `<Game>Controller.ts`, and `index.ts`.
3. **React Hooks & Playful UI (`src/hooks/`, `src/lib/`, `src/components/`, `src/app/`):**
   - `useGameEngine` and `useAppStorage` connect browser lifecycle (`visibilitychange`, `blur`, `localStorage`) strictly in client `useEffect`s.
   - `GameShell`, `CanvasSurface`, `ResultPanel`, `CancelledPanel`, `SiteHeader`, `SiteFooter`, `GameCard`, `GameMascot`, `PersonalRecords` render Playful UI across 6 static public routes (`/`, `/vi/perfect-circle/`, `/vi/find-center/`, `/vi/perfect-second/`, `/vi/best/`, `/vi/about/`).

---

## 3. Architecture Diagram

```mermaid
flowchart TD
  AppRoutes["Static Next.js Routes (out/: /, /vi/perfect-circle/, /vi/find-center/, /vi/perfect-second/, /vi/best/, /vi/about/)"]
  SiteUI["Shared Site UI (SiteHeader, SiteFooter, GameCard, PersonalRecords)"]
  GameUI["Shared Game UI (GameShell, CanvasSurface, ResultPanel, CancelledPanel)"]
  Hooks["Client Hooks (useGameEngine, useAppStorage)"]
  Registry["GameRegistry (src/games/registry.ts)"]
  GameModules["Modular Games (perfect-circle, find-center, perfect-second)"]
  Engine["GameEngine & GameSession (src/core/engine/)"]
  Input["InputAdapter & Coordinates (src/core/input/)"]
  Scoring["ScoreCalculator & ScoreFormatter (src/core/scoring/)"]
  Results["GameResult & RecordComparator (src/core/results/)"]
  Storage["AppStorageSession, LocalStorageAdapter & LegacyMigration (src/core/storage/)"]

  AppRoutes --> SiteUI
  AppRoutes --> GameUI
  SiteUI --> Registry
  SiteUI --> Hooks
  GameUI --> Hooks
  GameUI --> Input
  GameUI --> Scoring
  Hooks --> Engine
  Hooks --> Storage
  Registry --> GameModules
  Engine --> GameModules
  Engine --> Results
  Engine --> Storage
  Results --> Scoring
  GameModules --> Scoring
  GameModules --> Results
```

---

## 4. Current Game Registry

| Order | `id` (`slug`) | Title | Initial State | Logical Grid | Unit | Supported Inputs | Rules / Scoring Version |
|---:|---|---|---|---|---|---|---|
| 1 | `perfect-circle` | Vẽ vòng tròn | `READY` | `1000 × 1000` | `grid-unit` | `mouse`, `touch`, `pen` | `v1` / `v1` |
| 2 | `find-center` | Tìm tâm | `PLAYING` | `1000 × 1000` | `grid-unit` | `mouse`, `touch`, `pen`, `keyboard` | `v1` / `v1` |
| 3 | `perfect-second` | Đếm 10 giây | `READY` | `900 × 900` | `ms` | `mouse`, `touch`, `pen`, `keyboard` | `v1` / `v1` |

---

## 5. How to Add a New Game

1. **Create `src/games/<new-slug>/`:**
   - `definition.ts`: Export `<GAME>_DEFINITION: GameDefinition` with unique `id`, `slug`, `accentColor`, `logicalSize`, `unit`, `initialState`, `supportedInputTypes`, and lazy `loadController`.
   - `rules.ts`, `feedback.ts`, optional `geometry.ts`/`renderer.ts`, `<NewGame>Controller.ts` implementing `GameController`, and `index.ts`.
2. **Register in `src/games/registry.ts`:** Add `<GAME>_DEFINITION` to `CORE_GAME_DEFINITIONS`. Homepage cards, navigation cycling, and registry lookups pick it up automatically.
3. **Add Route `src/app/vi/<new-slug>/`:** Create `page.tsx` (metadata) and `<NewGame>Game.tsx` (`useGameEngine` + `GameShell` + custom `stageSlot` or `CanvasSurface`).
4. **Update Presentation Maps:**
   - `src/lib/records.ts` (`extractRecordDisplayDetails`) for rich game-specific metadata rows on `/vi/best/`.
   - `src/components/site/GameMascot.tsx` for card illustration.
   - `src/app/vi/about/page.tsx` (`GAME_RULE_EXPLANATIONS`) for rule summary.
   - `scripts/audit-static-lib.mjs` (`GAME_EAGER_LOAD_SIGNATURES`) and `tests/e2e/helpers/routes.ts` for automated verification.

---

## 6. Score Integrity Guarantees

- **Zero-only `100,00%`:** `calculateScore()` returns `100` (`isPerfect: true`) exclusively when `rawError === 0` (`-0` normalized to `+0`, zero epsilon). Any positive error—including IEEE-754 underflow (`Number.MIN_VALUE / scale === 0`)—is capped at `<= 99.99`.
- **Formatter parity:** `formatScore()` and `formatScoreResult()` enforce `vi-VN` 2-decimal formatting, cap non-zero errors at `99,99%`, surface `< 0,01%` / `< 0,01 ms` / `< 0,01` / `≈ 10,000 s` for sub-resolution values, and emit `'—'` on invalid/contradictory inputs.
- **Exact record comparison:** `RecordComparator` compares `isPerfect` -> `rawError` (equal scale) -> `normalizedError` -> `BigInt` binary64 cross-multiplication (`compareExactPositiveRatios`) so ties at `99,99%` remain accurately ranked.

---

## 7. Storage Guarantees

- **Isolated V2 Document (`almost100.playful.v2`):** Groups are partitioned by `(gameId, rulesVersion, scoringVersion, difficulty, inputType, unit)`.
- **Bounded history & independent best:** Each group keeps up to `20` newest-first valid entries while retaining `best` across all valid rounds even after older rounds leave the 20-item history window.
- **Non-destructive protection:** Corrupted JSON, partial record corruption, and unknown future schemas trigger read-only memory fallback (`corrupted-data` / `unsupported-version`) without modifying disk. `SecurityError` and `QuotaExceededError` fall back to in-memory sessions seamlessly.
- **Idempotent V1 migration:** Reads `almost100.playful.v1` once without modifying or deleting V1, isolates legacy scores in `legacy` (no fabricated `rawError` or verified `isPerfect`), and writes a `{ status: 'cleared' }` suppression marker on clear so V1 does not re-import.
- **Cross-tab safety:** `revalidateV2Baseline()` aborts stale writes with `'conflict'` when another tab modifies `STORAGE_KEY_V2`, requiring explicit user confirmation to reload.

---

## 8. Test Coverage Summary

Final `npm.exe run check:release` (`exit code 0`, `12m28s`):
- **Unit tests (`npm run test`):** `686/686 PASS` (`1227.52 ms`, `0` module warnings).
- **Production static build (`npm run build`):** `8/8` static pages compiled, `6` RSC segment files normalized (`73` files in `out/`, `1,439,010 B` raw / `445,285 B` gzip).
- **TypeScript (`npm run typecheck`):** `0` errors (`tsc --noEmit`).
- **Development E2E (`npm run test:e2e`):** `364/364 PASS` (`desktop-chromium` + `mobile-chromium`, `workers: 1`, `retries: 0`, `11.1m`).
- **Static production E2E (`npm run test:static`):** `46/46 PASS` against `out/` (`55.56s`).
- **Static performance & eager-loading audit (`npm run audit:static`):** PASS (`0` eager game chunks, `0` controller hits).

---

## 9. Known Technical Debt

- `BUG-01` / `OBS-P3-15` (**Open Manual QA**): Physical-device touch/stylus, real `document.hidden` tab switching, native clipboard prompts, and Windows Chrome/Edge manual zoom checks (`docs/testing/manual-device-qa.md`).
- `OBS-P3-13` (**Open Remote CI**): `.github/workflows/verify.yml` has not yet run on a remote `ubuntu-latest` GitHub Actions runner.
- `TD-12` (**Documented Scope**): `Vẽ vòng tròn` requires pointer drawing (`mouse`/`touch`/`pen`).
- `TD-13` (**Phase 4 Scope**): Full `/en/` localization and SEO artifacts (`sitemap.xml`, `robots.txt`, canonical, Open Graph) deferred to Phase 4.
- `public/score-format.js` (**Legacy Test Compat**): Retained unlinked in `public/` exclusively for baseline CJS parity unit tests.
- `PRD §3 Overlay Toggle` (**Deferred UX Choice**): G01/G02 currently collapse textual metrics inside `<details>` (`Phân tích chi tiết`), without adding a separate canvas overlay hide/show button.

---

## 10. Manual QA Checklist

Physical-device verification procedures are maintained in [docs/testing/manual-device-qa.md](file:///d:/SourceCode/Test/AI/Almost100/docs/testing/manual-device-qa.md) covering Windows Chrome, Windows Edge, Android Chrome, iPhone Safari, stylus hardware, clipboard permissions, real tab switching (`TAB_HIDDEN`), window blur (`WINDOW_BLUR`), mobile backgrounding, memory fallback, and multi-tab conflict resolution. Status: **NOT RUN**.

---

## 11. Local Development Commands

```powershell
# Windows 11 (NVM / PowerShell)
npm.exe ci
npm.exe exec -- playwright install chromium
npm.exe run dev          # Next.js dev server (127.0.0.1:3000)
npm.exe run test         # 686 Node native unit tests
npm.exe run typecheck    # tsc --noEmit
npm.exe run test:e2e     # 364 Playwright E2E tests (dev + legacy fixture)
```

---

## 12. Static Production Verification Commands

```powershell
npm.exe run build          # Static export out/ + Windows RSC segment normalizer
npm.exe run preview        # Local static HTTP preview at http://127.0.0.1:4173
npm.exe run test:static    # 46 Playwright checks directly against out/
npm.exe run audit:static   # Generates docs/testing/metrics/static-audit.json
npm.exe run check:release  # Full sequential gate (single build, exit != 0 on fail)
```

---

## 13. Phase 4 Prerequisites

1. Execute physical-device manual QA checklist (`docs/testing/manual-device-qa.md`) on Android Chrome, iPhone Safari, Windows Chrome, and Windows Edge.
2. Verify `.github/workflows/verify.yml` on a real GitHub Actions `ubuntu-latest` runner (and optionally run `PW_CROSS_BROWSER=1` Firefox/WebKit smoke tests).
3. Decide dynamic `/vi/[slug]/` + `loadController()` cutover strategy vs static per-game pages before scaling to G04–G10.
4. Plan Phase 4 shared simulation/ticker primitives (`G07`/`G08`/`G10`), exact fractional geometry (`G04`), `/en/` i18n routing, and SEO (`sitemap.xml`, `robots.txt`, canonical, Open Graph) before public deployment.

---

## 14. Readiness Decision

**Decision: CONDITIONAL GO**

- **Phase 3 Closure & Phase 4 Readiness:** **GO** — All automated architectural, lifecycle, scoring, storage, and static production verification gates pass cleanly.
- **Public Production Launch Readiness:** **CONDITIONAL** — Requires completing physical-device manual QA (`OBS-P3-15`), remote Linux CI verification (`OBS-P3-13`), and Phase 4 SEO/i18n deliverables prior to public VPS deployment.
