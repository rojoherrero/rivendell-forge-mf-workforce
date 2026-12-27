# Changelog — `rivendell-forge-mf-workforce`

Chronological record of completed slices, refactors, verification results, and metrics for the Workforce Microfrontend Remote (React 19 + TypeScript + Vite Module Federation).

---

## 2026-12-26 — Slice 10 Wave 3: `SmithDetailModal` SRP Split, Unmount Timer Cleanup & Shell SDK Parity

### Summary of Changes
- Synced contracts (`src/contracts/forge-shell-v1.d.ts`, `src/contracts/twilight-forge-theme.css`) via `make gen-contracts` to pick up `--color-mithril-400`, upgraded `ModalShellProps`, and removed `DrawerShell`.
- Replaced `src/features/smiths/SmithDetailDrawer.tsx` (337 LOC) with a centered two-column `SmithDetailModal` split along SRP boundaries:
  - `src/features/smiths/SmithDetailModal.tsx` (orchestrator modal using `ModalShell` with `size="detail"` and `titleAdornment={<StatusBadge status={smith.active} />}`),
  - `src/features/smiths/SmithAvailabilityPanel.tsx` (Workshop Availability controls & badge),
  - `src/features/smiths/SmithProfileForm.tsx` (profile editor form + `SmithReadOnlySummary`).
- Updated `src/pages/SmithsPage.tsx` to render `SmithDetailModal`.
- Updated `src/pages/IdentitiesPage.tsx` to track `scheduleSmithsSyncRefresh` timeout IDs via `useRef<number[]>([])`, remove each ID upon firing, and clear pending timers in unmount cleanup.
- Upgraded `src/dev/shellStubs.tsx` (removed `DrawerShell`, upgraded `ModalShell` with `size`/`titleAdornment`/`variant`/Escape/backdrop dismissal, added `credentials: "same-origin"` and `X-Forge-CSRF: 1` middleware on mutating methods) and `src/test/shellMocks.tsx` (removed `DrawerShell`, upgraded `ModalShell` mock).
- Updated and expanded Vitest suites (`src/features/smiths/smiths.test.tsx`, `src/features/identities/identities.test.tsx`) to cover `SmithDetailModal` flows, error states, and timer cleanup on unmount.

### Metrics & Verification
- **Checks:** `make typecheck`, `make lint`, `make coverage`, and `make build` all passed cleanly.
- **Tests & Coverage:** **14/14** unit tests passing; **97.48%** line/statement coverage (92.64% branches; 100% across `src/features/smiths/`).
- **LOC & Cleanliness:** Zero `DrawerShell` references remaining; max non-test `.ts`/`.tsx` file is **231 LOC** (`src/pages/WorkbenchPage.tsx`), `SmithDetailModal.tsx` is **177 LOC**.

---

## 2026-12-24 — Slice 7.3: Workforce Microfrontend Remote (`mf_workforce`)

### Summary of Changes
- Bootstrapped SHA-256 polyrepo `rivendell-forge-mf-workforce` with containerized Node 22 `Makefile` (`gen-api`, `gen-contracts`, `typecheck`, `lint`, `test`, `coverage`, `build`, `dev`, `build-image`) and `@module-federation/vite` (`base: "/mf/workforce/"`, exposes `./SmithsPage`, `./WorkbenchPage`, `./IdentitiesPage`, consumes `forge_shell/{auth,toast,api,ui}`).
- Migrated Forge Roster (`SmithsPage`, `SmithCard`, `SmithFilters`, `SmithDetailDrawer`, `SmithBadges`), My Workbench (`WorkbenchPage`), and Steward Identity Directory (`IdentitiesPage`, `IdentityTable`, `CreateIdentityModal`, `EditRolesModal`, `DeactivateIdentityModal`) consuming `forge_shell/*` and Preflight-free Tailwind v4 utilities (`src/styles/remote.css`).
- Added lean standalone dev harness (`src/dev/`, `:5175` proxying `/v1/*` → `:8080`) and Vitest Shell SDK mocks (`src/test/`).
- Packaged in a rootless Rust `joseluisq/static-web-server:3.0.0-beta.6` scratch container (`sws.toml`, `:8080`, `USER 65532:65532`, `no-cache` on `remoteEntry.js`/`entry.js`, `immutable` on `/assets/**` & `*.wasm`, real `404` on missing chunks).

### Metrics & Verification
- **Tests & Coverage (`make coverage`):** **11/11** unit tests passing; **96.18%** line/statement coverage (89.09% branches); max source file **337 LOC** (`src/features/smiths/SmithDetailDrawer.tsx`).
- **OCI Image & Runtime:** **9.88 MB** OCI image (~9.9 MB RAM); verified `no-cache` on `/mf/workforce/remoteEntry.js`, `immutable` on hashed JS/CSS, `/readyz` OK, and full-stack E2E routing via Caddy `:8080`.

### Post-E2E Browser Regression Fix
- Updated `src/styles/remote.css` to `@import "tailwindcss/utilities" layer(utilities);` and wired `src/contracts/mfe-css-layers.ts` (`mfeCssLayersPlugin`) in `vite.config.ts` and `Makefile` `gen-contracts` so remote Tailwind v4 utilities never override Host or sibling MFE responsive `@media` rules (`97.5%` coverage, verified live in headless Chrome).
