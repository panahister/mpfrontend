# Getting started

MP Frontend 2.0.0 is released to the public npm registry under `@mpfrontend`, one version for all fifteen packages. To
start a product, follow the [Quick start](../README.md#quick-start-a-new-product-workspace) of the README; to move a
1.x workspace, follow the [2.0.0 release notes](releases/2.0.0.md). Use the reference
product when you want a complete product example; use this guide when you want to evaluate or contribute to the
foundation itself.

## Prerequisites

- Git
- Node.js `24.19.0`
- pnpm `11.25.0`
- Docker for the Redis-backed session integration gate
- For a generated workspace: network access to the public repository
  [sina-developer/FTG-CLI](https://github.com/sina-developer/FTG-CLI), from which `pnpm install` takes the `ftg`
  dependency

The pinned versions are part of the reproducibility contract. Do not silently substitute floating major
versions when investigating a failure.

## Clone and verify

```bash
git clone https://github.com/panahister/mpfrontend.git
cd mpfrontend
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm check --skip-nx-cache
```

`pnpm check` runs lint, type checking, tests, and builds across the Nx workspace. The explicit
`--skip-nx-cache` option proves the source rather than replaying previous outputs.

## Prove the package boundary

```bash
pnpm pack:local
pnpm exec nx run distribution:consumer-check
```

The first command produces and verifies the fifteen package archives. The second creates an independent
consumer, installs the packed cohort, exercises both supported design-source modes, installs all eighteen
AI procedures, runs the consumer-level security, realtime, drift, and preservation checks, and then runs the
generated workspace's own `pnpm check` and its lint negative controls.

The consumer check runs with the Node that starts it and the first `pnpm` on the PATH, wherever they live,
including a project-local `node_modules/.bin`; nested commands get those two by their explicit paths and
no other executable of such a directory. It removes its temporary area when it passes and leaves it, at the
path it prints first, when it fails.

Generated archives and temporary consumers are verification output. They are not committed releases.

## Run the session integration gate

```bash
pnpm exec nx run security-bff:test-redis --skip-nx-cache
pnpm exec nx run distribution:negative-controls --skip-nx-cache
```

These targets create isolated local Redis-backed scenarios. They verify multi-replica session behavior,
refresh coordination, restart and outage behavior, quotas, snapshot recovery, and stale-authority fences.
The negative-control target deliberately removes required guards and must observe the expected failures.

## Start a consumer

The public source supports two design-source choices:

```bash
mpfrontend init --name acme-portal --directory ./acme-portal --design-source none --json
```

Use `none` when the product starts from code-owned tokens and components.

```bash
mpfrontend init --name acme-portal --directory ./acme-portal --design-source existing --json
mpfrontend design attach \
  --directory ./acme-portal \
  --source existing \
  --binding ./design.binding.json \
  --json
mpfrontend design status --directory ./acme-portal --json
```

Use `existing` when the product already owns an approved design system. The binding and normalized export
remain local to that consumer. MP Frontend does not fetch or publish the design source.

Both modes write the same quality profile and the same product shell, `packages/shell`, which owns the document,
providers, preference controls, locales, brands and theme of every app. The workspace pins
`@mpfrontend/workspace-config`, ESLint and Prettier, and every app pins the `ftg` package
(`github:sina-developer/FTG-CLI#v0.17.0`); its root `eslint.config.mjs` and `prettier.config.mjs` re-export the shared profile.
`pnpm check` runs the format check, then lint, typecheck, test, build, ftg-validate and catalog-check of every
project; `tools/ci/check.sh` runs a frozen install and the uncached check in any CI, and
`.github/workflows/check.yml` runs that script on GitHub Actions. Every app that `mpfrontend create app`
writes has `format`, `format:check`, `lint` and `test` targets; apps and the shell test with Vitest and Testing
Library. Lint enforces module boundaries, refuses raw colours outside the product theme, hand-written CSS outside
it, any rule in an app's `globals.css` or theme file, a function in a `ui/` folder above complexity 8 or 80 lines,
and physical left and right where a logical start or end belongs; see
[Frontend engineering conventions](FRONTEND-CONVENTIONS.md#quality-profile).

Then create the app and its structure with the generators:

```bash
pnpm exec mpfrontend create app --name customer --directory apps/customer
pnpm exec mpfrontend create feature --app apps/customer --name order-review --dry-run --json
pnpm exec mpfrontend create route --app apps/customer --path order-review --feature order-review
pnpm exec mpfrontend create package --name formatting
cd apps/customer
pnpm exec ftg generate table --from <captured-contract> --operation <operationId>
pnpm exec ftg validate
```

A feature has `ui/`, `model/`, `hooks/`, `api/`, `utils/` and an `index.ts` public entry; its components only
render and emit events, while plain logic goes to `utils/` and React logic to `hooks/`. Every screen is its own
route; forms and tables come from `ftg generate form|table`; code that two apps need is a shared package. A
workspace created before 2.0.0 gets its shell with `pnpm exec mpfrontend create shell`. Each command is also an Nx generator of
`@mpfrontend/nx-plugin`. The [CLI guide](CLI-GUIDE.md) describes every command: what it does, when to run
it, what it writes and what it refuses.

## Install from the registry, or offline

A generated workspace binds the `@mpfrontend` scope to the public npm registry in `.npmrc` and pins every framework
package at one exact cohort version, so no other registry can serve the scope and no newer version enters by a
range. After a release is published, `pnpm install` takes the cohort from the registry; compare the integrity of each
package in `pnpm-lock.yaml` with the release record in `docs/releases/<version>.md`, and run `npm audit signatures`
for the registry signatures and provenance. Until the first release is published, and for an offline install, use
the vendored path: the archives of a release (or of `pnpm pack:local`), forced through pnpm `overrides` and locked by
the SHA-256 of the release record, as the reference product does. The [release guide](RELEASE-GUIDE.md) describes
both.

## Repository-scoped AI procedures

`@mpfrontend/ai-skills` contains fourteen Base procedures and four optional Design procedures. They cover
architecture inspection, feature implementation, auth/access integration, forms and tables with ftg, realtime,
testing, upgrades, and release preparation. Installation is repository-scoped and refuses conflicting or
partially owned targets. Procedures preserve the same CLI contracts and approval gates as manual work.

Format validation proves that the procedures are installable. It does not prove that every AI model will
make identical product decisions; human review remains required.

## Next reading

- [Frontend engineering conventions](FRONTEND-CONVENTIONS.md)
- [CLI guide](CLI-GUIDE.md)
- [Architecture](ARCHITECTURE.md)
- [Design synchronization](../packages/cli/DESIGN-SYNC.md)
- [Shared runtime contract](R2-SHARED-RUNTIME.md)
- [Reference CI contract](R3-REFERENCE-CI.md)
- [Generated reads](R4-GENERATED-READS.md) and [Generated requests](R4-GENERATED-REQUESTS.md) (retired in 2.0.0)
- [Implementation status](IMPLEMENTATION-STATUS.md)
