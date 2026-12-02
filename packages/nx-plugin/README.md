# @mpfrontend/nx-plugin

Part of [MP Frontend](https://github.com/panahister/mpfrontend), released to the public npm registry as one cohort: every `@mpfrontend`
package at the same exact version. Runtime: tooling. Install it through a workspace that `mpfrontend init`
created, which pins the cohort and binds the scope to the registry in `.npmrc`. [Versioning](https://github.com/panahister/mpfrontend#versioning)
states the compatibility policy and [Implementation status](https://github.com/panahister/mpfrontend/blob/main/docs/IMPLEMENTATION-STATUS.md) the
evidence.

`createWorkspace`/`workspaceFiles` implement the CLI `init` workspace, product shell included.
`createShell` implements `mpfrontend create shell`, which adds the shell (`packages/shell`, templates in
`templates/shell`) to a workspace created before 2.0.0. `createApplication`/`applicationFiles` implement the
application template (`templates/next`). `createFeature`/`featureFiles`, `createRoute`/`routeFiles` and
`createPackage`/`packageFiles` implement `mpfrontend create feature|route|package`, and the Nx generators
`application`, `feature`, `route` and `package` in `generators.json` write the same files through the
Nx tree. `FTG_PACKAGE` is the pin of the `ftg` package (FTG-CLI) that every app gets,
`github:sina-developer/FTG-CLI#v0.16.0`. These functions refuse existing destinations rather than
merging into user files. Creation is not a filesystem transaction: a write failure can leave an owned
partial **new** directory to inspect, never automatically delete or overwrite. Dry-run writes nothing.
Workspace initialization does not invent an API/DLS, authorization, runtime profile, Git history or
deployment. It records one explicit design-source mode: `none` (disabled/code-first) or `existing`
(pending consumer-owned DLS attachment). The MVP does not ship or require a public Figma DLS. No mode
reads or writes Figma. The independently installed packed CLI now creates the verification workspace itself;
the harness supplies only local unpublished-artifact overrides and an explicit synthetic API fixture.

`workspaceFiles` writes the quality profile of a new workspace: root `eslint.config.mjs` and
`prettier.config.mjs` that re-export `@mpfrontend/workspace-config`, a root `tsconfig.base.json` that
extends its base profile (the module boundary rule reads it), a `.prettierignore` for tool-owned,
hash-bound and generated files, `nx.json` target defaults with caching for `build`, `typecheck`, `lint`,
`test`, `format:check` and `catalog-check`, a `check` script (format check, then lint, typecheck, test,
build, ftg-validate and catalog-check of every project), the CI-neutral `tools/ci/check.sh` and a GitHub Actions
workflow that runs it, `allowBuilds` with `ftg: true` in `pnpm-workspace.yaml`, and an `AGENTS.md` with the
placement, logic-in-components and testing rules. `applicationFiles` gives every app the targets `ftg-validate`,
`design-verify`, `catalog-check`, `format`, `format:check`, `lint`, `test` (Vitest), `build`, `typecheck`,
`runtime-assets`, `dev` and `start`, an `eslint.config.mjs` that spreads the workspace profile, a `tsconfig.json`
that extends `@mpfrontend/workspace-config/tsconfig/next.json`, a `vitest.config.ts` (jsdom), a Tailwind CSS v4
PostCSS entry, and a global style entry that holds imports only. Every file that init writes, and every file that
create app writes through the workspace formatter, is in the shared format for the shortest and the
longest valid names, and the generated app passes the shared lint rules; all three are tested.

An existing workspace adopts the profile through the `mpfrontend-upgrade-project` procedure: create a
scratch workspace and app with the upgraded CLI outside the repository, copy the profile files and pinned
dependencies from it, add the four targets to each project, run `pnpm format` once in a separate
formatting-only change, and then make `pnpm check` pass without weakening a rule. A 1.x workspace moves to 2.0.0
with the steps of the [2.0.0 release notes](https://github.com/panahister/mpfrontend/blob/main/docs/releases/2.0.0.md).

## Product shell

`templates/shell` is the package `@<scope>/shell` (the scope of the root `package.json` name). It exports
`<ProductDocument>`, which renders `<html>` with `lang`, `dir`, `data-brand` and `data-mode`, `<body>`, the client
providers (query client, URL state adapter, access provider), `AppFrame`, `AppHeader` and `Navigation` of
`@mpfrontend/app-layout` and the preference controls; `readPreferences` (from a cookie reader, for a server
request) and `browserPreferences` (for the global error page); `@<scope>/shell/config` with the locale registry,
the preference cookie and the brand list; and `@<scope>/shell/theme.css`, the product theme. The shell reads no
Next.js request API: an app passes what it read as props. It is built to `dist/`, tests with Vitest and Testing
Library, and has its own `catalog-check` target.

An app's `src/app/layout.tsx` reads the preference cookie and renders `<ProductDocument>` with its brand link, its
navigation (`src/config/navigation.ts`), its access snapshot and, inside, `FtgRoot`; `global-error.tsx` renders the
same document without providers. `src/config/app.ts` re-exports the shell's configuration, `src/theme/theme.css`
imports the shell's theme and `src/theme/config.ts` re-exports its brands.

## ftg in the application template

Every app depends on `ftg` (`FTG_PACKAGE`) and is ready for it: `ftg.config.ts` (kit `custom`, import path
`@mpfrontend/ui/ftg`, folders `src/features/{feature}` and `src/entities/{entity}`, labels in `src/ftg/labels`);
`src/ftg/ftg.ui.ts` over `@mpfrontend/ui/ftg`, checked with `satisfies FtgUiContract`; `src/ftg/ftg-provider.tsx`
(`FtgRoot`); `src/ftg/request.ts`, which sends ftg's requests through the relay route
`src/app/api/core/[...path]/route.ts`; `src/ftg/permissions.ts`, which bridges ftg permissions to the MP access
snapshot; `src/ftg/apis/core/conventions.ts` and `src/ftg/registry/index.ts`. The target `ftg-validate` runs
`pnpm exec ftg validate --cwd apps/<app> --json`. The home route `/` is a plain screen; forms and tables come from
`ftg generate form|table`.

A feature is a screen feature, `src/features/<feature>/` with `ui/`, `model/`, `hooks/`, `api/`, `utils/` and an
`index.ts` public entry; its view only renders and emits intent, its hook holds the workflow state, and its tests
are Vitest tests. List features and `--resource` were removed in 2.0.0. A route is one
thin `page.tsx` that renders a feature screen with the route's base path. A package has the tags
`type:package`, `scope:shared` and `runtime:<runtime>`, a public entry and the quality targets. Every
generator validates names and paths, refuses an existing destination and formats its output with the
workspace's Prettier configuration (the CLI resolves Prettier from the workspace root; the Nx generators
use `formatFiles`). Init also writes `CODEOWNERS` with placeholder owners and
`.agents/skills/README.md`; create app writes `.env.example` (names only) and `docs/`. See
[the CLI guide](https://github.com/panahister/mpfrontend/blob/main/docs/CLI-GUIDE.md).

Every visible text of the application template is a catalog message: the app-wide set in
`src/i18n/messages/<locale>.ts` and one set per feature in `model/messages/<locale>.ts`. The template ships
English only (`en`, the default); the product adds its own locales, left to right or right to left, to the
registry of the shell (`packages/shell/src/config/app.ts`, re-exported by each app's `src/config/app.ts`) and a
catalog per added locale to every set of every app and of the shell, or makes its own locale the default and only
locale. The app's `catalog-check` target runs `mpfrontend catalog check`. A generated feature gets a catalog per
locale of the registry, with the default locale's catalog as the base; locales other than the default start with
the default text and are reported as `untranslated`.

Upgrade note for the `ar` locale: the previous cohort shipped `ar` as a built-in locale, with its catalogs,
its core messages and its place in the Security BFF's default upstream locales. MP Frontend now ships
English only, so a product that keeps `ar` adds it in its own repository:

1. Register it in the product's locale registry (since 2.0.0 in `packages/shell/src/config/app.ts`):
   `ar: { direction: 'rtl' }`, with a
   `numberingSystem` when its digits must differ from the Intl default.
2. Keep or add `messages/ar.ts` in every catalog set, typed `Translation<typeof base>`, list it in the
   `translations` of each set, and give it the text of every key the set uses, including the neutral keys
   that the core messages no longer hold for it; then run the app's `catalog-check` target.
3. In the Security BFF set `apiLocales: { supported: ['en', 'ar'], defaultLocale: 'en' }`. A BFF without
   `apiLocales` now sends the default locale, `en`, upstream whatever the browser asks for. Add `ar` to
   `supportedUiLocales` for the identity provider's pages and to `preferenceCookie.locales` (the app's
   own preference cookie takes its locales from the registry).
4. Pass the app's registry to `formatNumber` and `formatValue`, and the product's `labels` for booleans;
   the built-in `locale`, `direction` and `translator` know English only.

The application template relays the BFF's streamed routes for uploads and downloads in
`src/app/api/transfer/[...path]/route.ts`, through `src/api/server/transfer.ts` and `createRelay` of
`@mpfrontend/presentation-server/relay`, as streams in both directions; its test sends and receives
8 MiB through a fake BFF. `BFF_SESSION_COOKIE` names the session cookie it forwards.

The application template is framed by `@mpfrontend/app-layout` and compiles Tailwind CSS v4 with the UI
and shell outputs as sources. `src/app/globals.css` imports Tailwind, the framework styles, the shell's and ftg's
styles, the neutral tokens and, last, the app theme `src/theme/theme.css`; it holds no rule at all (lint mode
`imports-only`). The base element rules come from the `@layer base` of `@mpfrontend/ui/styles.css`. Upgrade note: apps created
before this template keep their own `globals.css` with the `.mp-shell`, `.mp-controls`, `.mp-status` and
`.mp-alert` classes, which were template classes, not a contract of `@mpfrontend/ui`. Such an app adopts
the shell by adding `@mpfrontend/app-layout`, importing its CSS from the global stylesheet, wrapping the
layout in `AppFrame` and each screen in `PageFrame`, and replacing those classes with utility classes.
The `.mp-*` classes of the UI components are unchanged.
