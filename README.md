# Almost100

Static-first precision mini-games built with Next.js (`output: 'export'`, `trailingSlash: true`), TypeScript, and Playful UI:
- **Vẽ vòng tròn** (`/vi/perfect-circle/`)
- **Tìm tâm** (`/vi/find-center/`)
- **Đếm 10 giây** (`/vi/perfect-second/`)
- **Kỷ lục cá nhân** (`/vi/best/`, `noindex, nofollow`)
- **Giới thiệu** (`/vi/about/`)

Only exact `0` measured error earns `100,00%`; any positive error is capped at `99,99%`.

---

## Environment & Setup

- **Node.js:** `>= 24` (`24.x` tested on Windows 11 via NVM)
- **Browser Engine (Mandatory Baseline):** Playwright Chromium

### Windows 11 with NVM (`npm.exe` in PowerShell)
```powershell
node -v
npm.exe -v
npm.exe ci
npm.exe exec -- playwright install chromium
```

### Windows Standard (`npm.cmd`)
```cmd
npm.cmd ci
npx playwright install chromium
```

### Linux & macOS (Portable Workflow)
> Note: Local automated verification was executed on Windows 11 (`v24.24.0`). Linux execution is configured for CI (`ubuntu-latest` in `.github/workflows/verify.yml`) and macOS follows standard POSIX Node.js conventions, though neither POSIX OS was executed locally in this environment.
```bash
npm ci
npx playwright install --with-deps chromium   # Linux CI / headless
# or on macOS: npx playwright install chromium
```

---

## NPM Scripts

| Script | Build `out/` Required? | Description |
|---|---|---|
| `npm run dev` | No | Starts Next.js development server (`next dev --webpack`). |
| `npm run build` | Produces `out/` | Runs `next build --webpack` and `node scripts/normalize-export-segments.mjs`. |
| `npm run preview` | **Yes** (`out/`) | Starts local static preview server (`scripts/static-server.mjs`) bound to `127.0.0.1:4173` and prints the local URL. **For local testing only — not a production deployment server.** |
| `npm run test` | No | Runs Node native unit tests (`node --test tests/*.test.mjs`). |
| `npm run typecheck` | No | Runs `tsc --noEmit`. |
| `npm run check` | Produces `out/` | Runs `test`, `build`, and `typecheck`. |
| `npm run test:e2e` | No | Runs Playwright E2E tests (`playwright.config.ts`) against `next dev` (`127.0.0.1:3100`) and the isolated legacy fixture server (`127.0.0.1:3101`). |
| `npm run test:e2e:headed` | No | Runs Playwright E2E tests in headed mode. |
| `npm run test:e2e:ui` | No | Opens Playwright UI mode. |
| `npm run test:e2e:report` | No | Opens the last Playwright HTML report. |
| `npm run test:static` | **Yes** (`out/`) | Runs production verification (`tests/static/`) via `scripts/run-static-tests.mjs` against an ephemeral `127.0.0.1` HTTP server serving `out/`. Fails immediately with an actionable error if `out/` is missing. |
| `npm run audit:static` | **Yes** (`out/`) | Collects static asset sizes (raw & gzip) and local headless Chromium route metrics into `docs/testing/metrics/static-audit.json` (`scripts/audit-static.mjs`). Does not require internet access. |
| `npm run check:all` | Produces `out/` | Runs `check` (`test` + `build` + `typecheck`) and `test:e2e`. |
| `npm run check:release` | Produces `out/` once | Runs `check:all && test:static && audit:static` in sequence without duplicate builds, exiting nonzero on any failure. |

---

## Testing & Verification Workflows

### Unit Tests
```powershell
npm.exe run test
```
Runs pure Node test suites covering scoring invariants, Vietnamese formatting parity, `GameResult` validation, `RecordComparator`, `LocalStorageAdapter`/`MemoryStorageAdapter`, V1->V2 migration, `GameEngine`/`InputAdapter`, game rules/controllers, static export normalizer (`scripts/normalize-export-segments-lib.mjs`), and local static server (`scripts/static-server-lib.mjs`).

### Development E2E Suite
```powershell
npm.exe run test:e2e
```
Launches portable Node servers (`node ./node_modules/next/dist/bin/next dev ...` on `127.0.0.1:3100` and `node tests/fixtures/legacy/server.mjs` on `127.0.0.1:3101`) with `workers: 1` and `retries: 0`.

### Production Preview & Static Verification
```powershell
npm.exe run build
npm.exe run preview        # Interactive local preview at http://127.0.0.1:4173
npm.exe run test:static    # Automated production verification against out/
npm.exe run audit:static   # Generates docs/testing/metrics/static-audit.json
```

### Full Release Gate
```powershell
npm.exe run check:release
```

### Optional Cross-Browser Smoke Testing
Only Chromium is required for baseline verification. If Firefox or WebKit binaries are installed separately (`npx playwright install firefox webkit`), you can run the portable non-CDP smoke suite:
```powershell
$env:PW_CROSS_BROWSER = '1'
npm.exe exec -- playwright test -c playwright.static.config.ts tests/static/cross-browser-smoke.spec.ts --project=firefox-desktop --project=webkit-desktop
```

### CI Workflow
An optional GitHub Actions workflow is provided at `.github/workflows/verify.yml` (`ubuntu-latest`, Node 24, `npm ci`, Chromium install, `npm test`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, `npm run test:static`, `npm run audit:static`). Remote CI execution remains unverified until executed on a GitHub-hosted runner.

---

## Known Limitations

- **Physical-Device Manual QA:** Emulated Chromium cannot fully verify real touch/stylus sampling cadence, physical iOS Safari/Android Chrome behavior, native clipboard permission prompts, or OS-level `document.hidden` tab switching (`BUG-01`). See [docs/testing/manual-device-qa.md](file:///d:/SourceCode/Test/AI/Almost100/docs/testing/manual-device-qa.md).
- **Pointer-Only Drawing:** `Vẽ vòng tròn` (`/vi/perfect-circle/`) requires mouse, touch, or pen drawing input on `<canvas>`; navigation, cancellation, retry, sharing, and detail panels remain keyboard-accessible.
- **Static Export Normalization (Windows):** Next.js `16.5.3` on Windows emits nested `__next.*` segment directories during `output: 'export'`; `scripts/normalize-export-segments.mjs` safely duplicates recognized RSC segment `.txt` files to dot-delimited filenames during `npm run build`.
- **Legacy Formatter Asset:** `public/score-format.js` remains unlinked in `public/` solely to support existing CommonJS parity tests without modifying baseline test contracts; no production route loads or links to it.
