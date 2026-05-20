# Design Document: Next.js Microfrontends with Module Federation in a Monorepo

## Status
**Working PoC** — All apps build successfully with `@module-federation/enhanced`

## Goals
- Enable independent deployment units for each project while sharing a single repository
- Allow multiple teams to own different domains (remotes) while collaborating on shared infrastructure
- Maintain scalable CI/CD that only builds and deploys what changed
- Establish patterns that can be followed by team members

## Non-Goals
- Production-hardened deployment (this is a PoC)
- App Router support (planned as a future migration path)
- Backend service architecture (out of scope)

---

## Architecture Overview

```
nextjs-mf-orch/
├── apps/
│   ├── host/              # Shell application (Pages Router)
│   │                      # - Rendering rules, layout, navigation
│   │                      # - Makes requests to backend
│   │                      # - Consumes remotes at runtime via enhanced/runtime
│   ├── remote-checkout/   # Remote: checkout domain (Team A)
│   │                      # - Exposes checkout components/pages
│   ├── remote-dashboard/  # Remote: dashboard domain (Team B)
│   │                      # - Exposes dashboard components/pages
│   └── docs/              # Optional: Storybook/docs for shared
├── packages/
│   └── shared/            # Shared components, utilities, types
│                          # - Used by both host and remotes
│                          # - UI primitives, theme, config
├── nx.json                # Nx workspace configuration
├── package.json           # Root workspace config
├── pnpm-workspace.yaml    # pnpm workspace definition
├── .npmrc                 # pnpm configuration for MF compatibility
└── .github/
    └── workflows/
        └── ci.yml         # Affected-based CI/CD pipeline
```

---

## Technology Decisions

### Module Federation Strategy

| Decision | Choice | Rationale |
|---|---|---|
| **Federation library** | `@module-federation/enhanced` | Modern v2 runtime API, manifest-based loading, better pnpm compatibility |
| **Next.js Router** | Pages Router | App Router not yet fully supported by MF ecosystem |
| **Remote discovery** | Runtime via `init()` + `loadRemote()` | No build-time coupling, host builds without remotes running |
| **Shared dependencies** | React shared via webpack `shared` config on remotes | Avoid duplicate React instances across remotes |

### Monorepo Tooling

| Decision | Choice | Rationale |
|---|---|---|
| **Build system** | Nx | Built-in Module Federation plugin, affected detection, release groups |
| **Package manager** | pnpm | Fast, disk-efficient, strict dependency resolution |
| **Remote cache** | Nx Cloud (free tier) or self-hosted | Cross-machine cache sharing for CI |
| **Code generation** | Nx generators | Consistent scaffolding for new remotes/packages |

### CI/CD Strategy

| Decision | Choice | Rationale |
|---|---|---|
| **Affected detection** | `nx affected --base=main~1 --head=HEAD` | Only builds what changed + transitive dependents |
| **CI provider** | GitHub Actions | Native monorepo support, matrix builds |
| **Deployment** | Per-app independent pipelines | Each remote deploys to its own domain/CDN |
| **Preview deploys** | Per-PR preview URLs | Enable review before merge |

---

## Module Federation Configuration

### Host (`apps/host/next.config.js`)

The host uses a minimal webpack config — no remotes defined at build time. Remotes are loaded dynamically at runtime via `@module-federation/enhanced/runtime`.

```js
const { ModuleFederationPlugin } = require('@module-federation/enhanced/webpack');

module.exports = {
  webpack(config) {
    config.plugins.push(
      new ModuleFederationPlugin({
        name: 'host',
        filename: 'static/chunks/remoteEntry.js',
        remotes: {},  // No build-time remotes
        exposes: {},
        shared: {
          react: { singleton: true, requiredVersion: '^18.0.0' },
          'react-dom': { singleton: true, requiredVersion: '^18.0.0' },
        },
      })
    );
    return config;
  },
};
```

### Host Runtime (`apps/host/src/lib/federation.ts`)

```ts
import { init, loadRemote } from '@module-federation/enhanced/runtime';

let initialized = false;

export async function ensureFederationInitialized() {
  if (initialized) return;

  init({
    name: 'host',
    remotes: [
      { name: 'checkout', entry: 'http://localhost:3001/_next/static/chunks/remoteEntry.js' },
      { name: 'dashboard', entry: 'http://localhost:3002/_next/static/chunks/remoteEntry.js' },
    ],
  });

  initialized = true;
}

export async function loadRemoteModule(remote: string, module: string) {
  await ensureFederationInitialized();
  return loadRemote<Record<string, unknown>>(`${remote}/${module}`);
}
```

### Remote (`apps/remote-checkout/next.config.js`)

```js
const { ModuleFederationPlugin } = require('@module-federation/enhanced/webpack');

module.exports = {
  webpack(config) {
    config.plugins.push(
      new ModuleFederationPlugin({
        name: 'checkout',
        filename: 'static/chunks/remoteEntry.js',
        remotes: {},
        exposes: {
          './CheckoutPage': './src/components/CheckoutPage',
          './CartWidget': './src/components/CartWidget',
        },
        shared: {
          react: { singleton: true, requiredVersion: '^18.0.0' },
          'react-dom': { singleton: true, requiredVersion: '^18.0.0' },
        },
      })
    );
    return config;
  },
};
```

### Key Configuration Notes

- **No build-time remotes on host**: Host builds independently without remotes running
- **Runtime loading**: Remotes loaded via `init()` + `loadRemote()` at client runtime
- **`singleton: true`**: Critical for React — prevents multiple React instances
- **`'use client'`**: All exposed components must be client components
- **Remote entry path**: `/_next/static/chunks/remoteEntry.js` — verify accessible in browser

---

## Nx Workspace Configuration

### `nx.json`

```json
{
  "$schema": "./node_modules/nx/schemas/nx-schema.json",
  "plugins": [
    {
      "plugin": "@nx/next/plugin",
      "options": {
        "startTargetName": "start",
        "buildTargetName": "build",
        "devTargetName": "dev",
        "serveStaticTargetName": "serve-static"
      }
    }
  ]
}
```

### `package.json` (root)

```json
{
  "name": "nextjs-mf-orch",
  "private": true,
  "scripts": {
    "dev": "nx run-many -t dev --parallel=3",
    "dev:host": "nx dev @org/host",
    "dev:checkout": "nx dev @org/remote-checkout --port=3001",
    "dev:dashboard": "nx dev @org/remote-dashboard --port=3002",
    "build": "nx affected -t build",
    "build:all": "nx run-many -t build",
    "lint": "nx affected -t lint",
    "test": "nx affected -t test",
    "graph": "nx graph"
  }
}
```

### `.npmrc` (pnpm configuration)

```
public-hoist-pattern[]=*webpack*
public-hoist-pattern[]=@module-federation*
```

This is required to make webpack accessible to `@module-federation/enhanced`.

---

## CI/CD Pipeline Design

### GitHub Actions: `ci.yml`

```yaml
name: CI/CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  main:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - uses: nrwl/nx-set-shas@v4
      - run: npx nx affected -t build lint test --parallel=3

  deploy:
    needs: main
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    strategy:
      matrix:
        app:
          - name: host
            nxProject: '@org/host'
            url: 'shell.example.com'
          - name: remote-checkout
            nxProject: '@org/remote-checkout'
            url: 'checkout.example.com'
          - name: remote-dashboard
            nxProject: '@org/remote-dashboard'
            url: 'dashboard.example.com'
      fail-fast: false
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - name: Check if app is affected
        id: check
        run: |
          AFFECTED=$(npx nx show projects --affected -t build | grep -c "${{ matrix.app.name }}" || true)
          echo "affected=$AFFECTED" >> $GITHUB_OUTPUT
      - name: Build ${{ matrix.app.name }}
        if: steps.check.outputs.affected != '0'
        run: npx nx build ${{ matrix.nxProject }}
      - name: Deploy ${{ matrix.app.name }}
        if: steps.check.outputs.affected != '0'
        run: echo "Deploying ${{ matrix.app.name }} to ${{ matrix.app.url }}"
```

### CI/CD Principles

1. **Affected-only builds**: Only apps that changed (or depend on changed packages) are built
2. **Parallel execution**: Each app builds/tests in its own matrix job
3. **Independent deploys**: Each remote deploys to its own domain independently
4. **Shared package triggers**: Changes to `@repo/shared` trigger rebuilds of all consumers
5. **Remote caching**: Nx Cloud caches build artifacts across CI runs

---

## Shared Package Strategy

### `packages/shared/src/index.ts`

```ts
export { default as Button } from './lib/Button';
export { default as Card } from './lib/Card';
```

### Guidelines

- Shared package should be **pure** (no side effects, no framework-specific code unless necessary)
- Components should be **framework-agnostic** where possible (plain React, not Next.js-specific)
- Use **subpath exports** to enable tree-shaking
- **Version carefully**: Breaking changes in shared require coordinated releases

---

## Development Workflow

### Local Development

```bash
# Install dependencies
pnpm install

# Start all apps in parallel (host + remotes)
pnpm dev

# Or start individual apps
nx dev @org/host              # http://localhost:3000
nx dev @org/remote-checkout   # http://localhost:3001
nx dev @org/remote-dashboard  # http://localhost:3002
```

### Port Conventions

| App | Port | Purpose |
|---|---|---|
| host | 3000 | Main shell, consumes remotes |
| remote-checkout | 3001 | Checkout domain |
| remote-dashboard | 3002 | Dashboard domain |
| remote-* | 3003+ | Additional remotes |

### Adding a New Remote

```bash
# Using Nx generator
nx g @nx/next:app remote-new-app --directory=apps/remote-new-app --routing=false --style=css --appDir=false

# Then:
# 1. Add @module-federation/enhanced as devDependency
# 2. Configure next.config.js with ModuleFederationPlugin
# 3. Register in host's federation.ts runtime config
```

---

## Known Constraints and Risks

### 1. Pages Router Only
- `@module-federation/enhanced` webpack plugin works with Pages Router
- App Router uses RSC which has different federation requirements
- **Mitigation**: Document migration path for when MF v2 runtime supports App Router natively

### 2. Client-Side Only Loading
- Remotes are loaded at runtime via `init()` + `loadRemote()`
- No SSR for federated components (they use `'use client'`)
- **Mitigation**: Use `next/dynamic` with `ssr: false` pattern for better UX

### 3. Style Collisions
- Federated components bring their own CSS
- Global styles from remotes can leak into host
- **Mitigation**: CSS Modules, CSS-in-JS with scoped prefixes, or design token system in shared

### 4. CORS and API Routing
- Remote components may make API calls to their own backend
- Relative URLs will resolve to host's origin, causing 404s
- **Mitigation**: Remote components must use absolute URLs for API calls; configure CORS on remote backends

### 5. Nx Affected Detection Granularity
- The `@nx/next/plugin` infers projects from Next.js apps but doesn't scope file changes precisely
- Changing one app may mark all apps as affected in CI
- **Mitigation**: Nx caching ensures unchanged apps serve from cache instantly; actual build time is minimal
- **Trade-off accepted**: Simpler configuration over granular affected detection for PoC

### 6. Runtime Dependency on Remotes
- Host loads remotes at runtime — if remote is down, components fail to load
- **Mitigation**: Add error boundaries, fallback UI, and health checks

---

## Future Evolution Path

### Phase 2: Dynamic Remotes
- Fetch remote registry from config service at runtime
- Use `registerRemotes()` API to add/remove remotes without host rebuild
- Enable feature flags for remote availability

### Phase 3: App Router Migration
- Evaluate `@module-federation/enhanced` runtime for App Router compatibility
- Use client components (`"use client"`) at federation boundaries
- Server components remain local; only interactive UI is federated

### Phase 4: Advanced Patterns
- **Shared state**: Redux/Zustand singleton across host + remotes
- **Routing coordination**: Host manages URL, remotes expose route configs
- **Error boundaries**: Per-remote error isolation
- **Performance monitoring**: Track remote load times, bundle sizes
- **A/B testing**: Swap remote implementations at runtime

---

## Current Project Structure

```
nextjs-mf-orch/
├── apps/
│   ├── host/
│   │   ├── next.config.js          # Minimal MF config, no build-time remotes
│   │   ├── src/
│   │   │   ├── lib/federation.ts   # Runtime init + loadRemote setup
│   │   │   └── pages/
│   │   │       ├── index.tsx       # Uses RemoteComponent wrapper for dynamic loading
│   │   │       └── _app.tsx
│   │   └── package.json
│   ├── remote-checkout/
│   │   ├── next.config.js          # MF config exposing CheckoutPage, CartWidget
│   │   ├── src/
│   │   │   ├── components/
│   │   │   │   ├── CheckoutPage.tsx # Exposed federated component
│   │   │   │   └── CartWidget.tsx   # Exposed federated component
│   │   │   └── pages/
│   │   │       ├── index.tsx
│   │   │       └── checkout.tsx
│   │   └── package.json
│   └── remote-dashboard/
│       ├── next.config.js          # MF config exposing DashboardPage, StatsWidget
│       ├── src/
│       │   ├── components/
│       │   │   ├── DashboardPage.tsx # Exposed federated component
│       │   │   └── StatsWidget.tsx   # Exposed federated component
│       │   └── pages/
│       │       ├── index.tsx
│       │       └── dashboard.tsx
│       └── package.json
├── packages/
│   └── shared/
│       ├── src/
│       │   ├── index.ts            # Exports Button, Card
│       │   └── lib/
│       │       ├── Button.tsx
│       │       └── Card.tsx
│       └── package.json
├── .github/workflows/ci.yml        # Affected-based CI/CD
├── nx.json                         # Nx workspace config
├── package.json                    # Root workspace
├── pnpm-workspace.yaml
├── .npmrc                          # pnpm hoisting for webpack
└── design-doc.md                   # This file
```

---

## Build Verification

All three apps build successfully:

```
✅ @org/remote-checkout    - Build successful (4 pages generated)
✅ @org/remote-dashboard   - Build successful (4 pages generated)
✅ @org/host               - Build successful (3 pages generated)
```

Run `nx run-many -t build` to verify all builds.

---

## References

- [Module Federation Docs](https://module-federation.io/)
- [@module-federation/enhanced Runtime API](https://module-federation.io/guide/runtime/runtime-api)
- [Nx Module Federation Plugin](https://nx.dev/recipes/module-federation)
- [Nx Affected Commands](https://nx.dev/features/affected)
- [Dynamic Remotes Pattern](https://github.com/module-federation/module-federation-examples/tree/master/advanced-api/dynamic-remotes)
