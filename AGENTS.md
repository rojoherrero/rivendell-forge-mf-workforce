# Engineering Guidelines — `rivendell-forge-mf-workforce`

Workforce Microfrontend Remote (`mf_workforce`) for **The Forge of Rivendell**, routed at `/mf/workforce/*` behind the `:8080` gateway per [ADR 0013](../rivendell-forge-docs/docs/adr/0013-microfrontends-architecture.md) and [Spec 007](../rivendell-forge-docs/specs/007-microfrontends.md).

## Architectural Rules

1. **Contract-Driven OpenAPI & Shell SDK:**
   - Generate `src/api/gen/{smiths,identity}.d.ts` via `make gen-api` from `../rivendell-forge-docs/openapi/`.
   - Sync `src/contracts/{forge-shell-v1.d.ts,twilight-forge-theme.css}` via `make gen-contracts` from `../rivendell-forge-docs/contracts/mfe/` so `Containerfile` builds remain 100% self-contained.
2. **Zero Auth/Token Duplication:**
   - Never read `sessionStorage` or implement refresh loops inside this remote. Always use `createAuthenticatedClient` from `forge_shell/api` and `useAuth` from `forge_shell/auth`.
3. **Static Server (`static-web-server` v3):**
   - Packaged as a ~4 MB rootless Rust `joseluisq/static-web-server:3.0.0-beta.6` scratch OCI image configured via `sws.toml` (`no-cache` on `remoteEntry.js`/`entry.js`, `immutable` on `/assets/**` and `*.wasm`, built-in `/livez` & `/readyz`).
4. **SOLID & Coverage Gates:**
   - Keep all non-test source files cohesive and ≤ 350 LOC.
   - Run `make typecheck`, `make lint`, `make coverage` (≥ 80% line coverage), `make build`, and `make build-image` before finishing changes.
