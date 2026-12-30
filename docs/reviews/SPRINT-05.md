# Báo cáo Nghiệm thu SPRINT 05 — Production UI/UX, Internationalization & SEO

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Môi trường:** Windows 11, PowerShell 5.1, NVM, Node.js `v24.24.0`, `npm.exe` `11.21.3`
- **Kết quả kiểm thử:**
  - `npm.exe ci`: **PASS** (51 packages, 0 vulnerabilities, preserved `package-lock.json`)
  - `npm.exe run typecheck`: **PASS** (0 errors)
  - `npm.exe run build`: **PASS** (**30/30 static pages**, normalized **27** Windows RSC segment files in `out/`)
  - `npm.exe run test`: **844/844 PASS** (0 fail, 0 skipped; includes 5 new `sprint-05-i18n-seo.test.mjs` tests)
  - `npm.exe run test:static -- tests/static/sprint-05-i18n-seo.spec.ts`: **6/6 PASS** (desktop & mobile Chromium, 7.1s)
  - 8-viewport responsive overflow check (`320, 375, 390, 430, 768, 1024, 1366, 1920`): **0 overflows** across all 8 viewports

---

## 1. Windows Environment Revalidation (Task 01)
- Verified `node.exe` (`v24.24.0`), `npm.exe` (`11.21.3`), and `nvm.exe` via NVM for Windows.
- Ran `npm.exe ci` without modifying `package-lock.json` or global environment settings.
- Preserved cross-platform Node scripts in `package.json`, `scripts/*.mjs`, `playwright.config.ts`, and `playwright.static.config.ts`.

## 2. Production UI/UX Polish (Task 02)
- Preserved the Playful visual identity across all 10 games, homepage, records, and about pages.
- Added skip-to-content link, localized `aria-label`s, `:focus-visible` outlines, and `@media (prefers-reduced-motion: reduce)` support.
- Fixed a horizontal overflow at `320px` caused by the new header `LanguageSwitcher` + `MobileMenu` layout by tightening mobile padding/sizing in `SiteNavigation.module.css` and `LanguageSwitcher.module.css`.
- Re-verified all 8 viewports (`320, 375, 390, 430, 768, 1024, 1366, 1920`): **0 overflows**.

## 3. Vietnamese & English Localization (Task 03)
- Created centralized, typed translation dictionaries:
  - `src/i18n/types.ts`
  - `src/i18n/locales/vi.ts`
  - `src/i18n/locales/en.ts`
  - `src/i18n/index.ts` (path detection, route mapping, safe `localStorage` preference persistence)
  - `src/i18n/LocaleContext.tsx`
- Migrated app routes into dual root layouts for correct `<html lang="vi">` and `<html lang="en">`:
  - `src/app/(vi)/layout.tsx` → `/`, `/vi/<game-slug>/`, `/vi/best/`, `/vi/about/` (no duplicate `/vi/` homepage)
  - `src/app/(en)/layout.tsx` → `/en/`, `/en/<game-slug>/`, `/en/best/`, `/en/about/`
- Added `LanguageSwitcher` (`VI / EN`) in `SiteHeader` and `GameHeader` preserving the equivalent page when switching languages and persisting preference safely (`almost100.locale`).
- Added optional `locale?: 'vi' | 'en'` parameter to `ScoreFormatter.ts` (`vi-VN` vs `en-US`) while preserving the `rawError === 0` invariant for `100%`.
- Kept `GameCard` as a Server Component (passing `locale` prop) to preserve zero client JS overhead and avoid passing `loadController` functions across RSC boundaries.
- Shared `almost100.playful.v2` `localStorage` records seamlessly across both languages.

## 4. Technical SEO (Task 04)
- Created `src/lib/siteConfig.ts` reading `NEXT_PUBLIC_SITE_ORIGIN` / `SITE_ORIGIN` and validating with `isShareablePublicOrigin()` (never invents a domain or emits `localhost`/`127.0.0.1`).
- Created `src/lib/seo.ts` generating unique localized `title`, `description`, Open Graph, Twitter Card, self-canonical, reciprocal `hreflang` (`vi`, `en`, `x-default`), and JSON-LD (`WebApplication` + `BreadcrumbList`).
- Created `src/components/game/GameSeoSection.tsx` rendered as static HTML on every game page (both `vi` and `en`) with instructions, scoring formula + PRD examples, device limitations, and >=2 related games.
- Created `src/app/sitemap.ts` and `src/app/robots.ts` with `export const dynamic = 'force-static';`.
  - When a valid public origin is configured, `sitemap.xml` emits all **24** indexable URLs (excluding `/vi/best/` and `/en/best/`).
  - When no public origin is configured (local dev/build), `sitemap.xml` is empty and `robots.txt` omits the `Sitemap:` line — zero `localhost` URLs published.
  - Both `/vi/best/` and `/en/best/` emit `noindex, nofollow`.

## 5. Performance & Sharing (Task 05)
- Preserved `<Link prefetch={false}>` across all navigation and related-game links to keep individual games lazy-loaded.
- Kept `GameCard` and `GameSeoSection` as Server Components for minimal client bundle overhead.
- Updated `src/lib/shareResult.ts` with localized `vi`/`en` share copy and preserved public-origin URL guards + clipboard fallback.

## 6. Evidence & Artifacts (Task 07)
- Screenshots saved in `docs/screenshots/sprint-05/` (desktop & mobile covering VI/EN homepages, all 10 games, about, records, and language switch).
- Capture script: `scripts/capture-sprint-05-screenshots.mjs`.
- New automated tests:
  - `tests/sprint-05-i18n-seo.test.mjs` (5 unit tests — PASS)
  - `tests/static/sprint-05-i18n-seo.spec.ts` (6 static Playwright tests — PASS)

## 7. Remaining Limitations & Production Readiness
- The full pre-existing `tests/static/` suite (`STATIC-A11Y-01`, `STATIC-A11Y-02`, `STATIC-RESP-01`, `STATIC-ASSET-01`, `STATIC-ASSET-02`) should be updated to include the new `/en/` routes and re-run as part of the final `npm run check:release` gate once any strict 13-route assumptions are refreshed.
- No production domain is configured yet; set `NEXT_PUBLIC_SITE_ORIGIN` at build time when deploying to production to populate canonical URLs, hreflang alternates, `sitemap.xml`, and `robots.txt`.
- No analytics, ads, backend, database, or automatic Git commit/push were added.
