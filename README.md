# `rivendell-forge-mf-workforce` — Workforce Microfrontend Remote

Independently deployable **@module-federation/vite** remote (`mf_workforce`) serving the **Forge Roster** (`/smiths`), **My Workbench** (`/me`), and **Steward Identity Directory** (`/admin/identities`) inside the Rivendell Forge Staff Console (`rivendell-forge-web`), packaged in an ultra-lean Rust `static-web-server` v3 container (`:8080`).

## Exposed Federated Modules

- `mf_workforce/SmithsPage` → mounted at `/smiths`
- `mf_workforce/WorkbenchPage` → mounted at `/me`
- `mf_workforce/IdentitiesPage` → mounted at `/admin/identities` (`steward` role)

## Commands (Containerized Node 22 via Podman)

```bash
make install        # npm install inside node:22-alpine
make gen-api        # Regenerate src/api/gen/{smiths,identity}.d.ts
make gen-contracts  # Sync forge-shell-v1.d.ts & twilight-forge-theme.css into src/contracts/
make typecheck      # tsc --noEmit
make lint           # eslint .
make test           # vitest run (with mocked forge_shell/* SDK)
make coverage       # vitest run --coverage (HTML + LCOV)
make build          # Production federated ESM build (/mf/workforce/remoteEntry.js)
make dev            # Standalone dev server on :5175 proxying /v1/* -> :8080
make build-image    # Build self-contained static-web-server v3 OCI image
```
