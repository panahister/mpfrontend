# CLI guide

One guide to every command of the MP Frontend tooling. The package `@mpfrontend/cli` installs one executable,
`mpfrontend`. The Nx generators of `@mpfrontend/nx-plugin` produce the same files as the matching
`mpfrontend create` command.

Until 1.2.0 the package was `@mpfrontend/ftg-cli` and also answered to `ftg`, with `ftg generate` and `ftg check`
for read models and validators. 2.0.0 retired both. The name `ftg` now belongs to
[FTG-CLI](https://github.com/sina-developer/FTG-CLI), the separate tool that generates forms, tables and permissions
from OpenAPI; a generated workspace pins it as a dependency (see [Forms and tables](#forms-and-tables-ftg)).

Run every command from the workspace root with `pnpm exec`. Add `--json` where it is accepted for
machine-readable output. A command that would write supports `--dry-run`, which lists what it would
write and writes nothing. No command overwrites an existing file, initializes Git, installs packages,
deploys, publishes or reads or writes Figma.

Exit codes: `0` success; `2` invalid input, an unknown option or an existing destination; `3` drift, a
stale state or a failed check; `4` a path, ownership or concurrency violation.

## The order of work

```mermaid
flowchart LR
  INIT[mpfrontend init] --> APP[create app]
  APP --> FEATURE[create feature]
  FEATURE --> ROUTE[create route]
  APP --> PACKAGE[create package]
  APP --> GEN[ftg generate form or table]
  GEN --> VALIDATE[ftg validate]
  VALIDATE --> CHECK[pnpm check]
  ROUTE --> CHECK
  PACKAGE --> CHECK
  INIT --> SKILLS[skills install]
```

## Workspace

### `mpfrontend init`

`mpfrontend init --name <name> --directory <new-directory> [--design-source none|existing] [--dry-run] [--json]`

- **Does:** creates a new Nx and pnpm workspace with the quality profile (`eslint.config.mjs`,
  `prettier.config.mjs`, `.prettierignore`, a root `tsconfig.base.json` that extends the shared profile, the `check` script, `tools/ci/check.sh` and a GitHub Actions
  workflow), `CODEOWNERS` with placeholder owners, `.agents/skills/README.md` for the workspace's own
  skills, `AGENTS.md`, `CLAUDE.md`, `README.md`, `contracts/README.md`, the design-source record and an `.npmrc`
  that binds the `@mpfrontend` scope to the public npm registry and saves exact versions. It also writes the
  product shell, `packages/shell` (see [`mpfrontend create shell`](#mpfrontend-create-shell)), and allows pnpm to
  build the `ftg` package (`ftg: true` under `allowBuilds` in `pnpm-workspace.yaml`), which every app depends on.
- **When:** once, to start a consumer repository.
- **Writes:** only inside the new directory.
- **Refuses:** an existing destination, including an empty directory or a symlink; a name outside
  `^[a-z][a-z0-9-]{1,48}$`; a design source other than `none` or `existing`.

### `mpfrontend --version`

`mpfrontend --version`

- **Does:** prints the version of the installed CLI.
- **When:** to confirm that the installed CLI belongs to the reviewed cohort, before init or an upgrade.
- **Writes:** nothing.
- **Refuses:** any other argument beside it (`VERSION_MUST_BE_STANDALONE`, exit `2`).

## Scaffolding

Every generator below validates its names (`^[a-z][a-z0-9-]{1,48}$`), refuses an existing destination,
and formats what it writes with the workspace's own Prettier configuration when the workspace has one.

### `mpfrontend create shell`

`mpfrontend create shell [--dry-run] [--json]`

- **Does:** writes the product shell package `packages/shell` (`@<scope>/shell`, the scope taken from the root
  `package.json` name). It exports `<ProductDocument>`, which renders `<html>` with `lang`, `dir`, `data-brand` and
  `data-mode`, `<body>`, the client providers, `AppFrame`, `AppHeader` and `Navigation`, and the preference
  controls; `readPreferences` and `browserPreferences`; `@<scope>/shell/config` with the locale registry, the
  preference cookie and the brand list; and `@<scope>/shell/theme.css`, the product theme. The shell tests with
  Vitest and has a `catalog-check` target.
- **When:** once, in a workspace created before 2.0.0; `mpfrontend init` writes the shell itself.
- **Writes:** only `packages/shell`.
- **Refuses:** a directory without a root `package.json` with a name (`WORKSPACE_ROOT_REQUIRED`); an existing
  `packages/shell` (`DESTINATION_EXISTS`); a scope that is not a valid npm scope.

### `mpfrontend create app` and `nx g @mpfrontend/nx-plugin:application`

`mpfrontend create app --name <name> --directory apps/<name> [--dry-run]`

- **Does:** creates a Next.js app over the workspace's shell with the targets `ftg-validate`, `design-verify`,
  `catalog-check`, `format`, `format:check`, `lint`, `test` (Vitest), `build`, `typecheck`, `runtime-assets`,
  `dev` and `start`. Its `src/app/layout.tsx` reads the preference cookie and renders `<ProductDocument>` with the
  app's navigation (`src/config/navigation.ts`); `global-error.tsx` renders the same document. `globals.css` holds
  imports only, `src/theme/theme.css` imports the shell's theme and `src/theme/config.ts` re-exports its brands.
  The home route `/` is a plain screen. The app depends on `ftg`, pinned to `github:sina-developer/FTG-CLI#v0.16.0`;
  FTG-CLI is a private repository, so `pnpm install` needs read access to it on every machine and in CI. The app is
  ready for ftg: `ftg.config.ts` (kit `custom`, import path
  `@mpfrontend/ui/ftg`, labels in `src/ftg/labels`), `src/ftg/` (`ftg.ui.ts`, `ftg-provider.tsx` with `FtgRoot`,
  `request.ts`, `permissions.ts` that bridges ftg permissions to the MP access snapshot,
  `apis/core/conventions.ts`, `registry/index.ts`) and the relay route `src/app/api/core/[...path]/route.ts`. It
  also writes `.env.example` with variable names only, and `docs/overview.md` and `docs/api-contracts.md`.
- **When:** for each independently deployable app.
- **Writes:** only inside the new app directory.
- **Refuses:** an existing destination; an invalid name; a workspace without `packages/shell`
  (`APP_PREREQUISITE_MISSING:packages/shell`): run `mpfrontend create shell` first.
- **Does not create:** folders that would start empty. Create each one with its first file, as the app's
  `docs/overview.md` lists them:

  | Location | Create it when |
  |---|---|
  | `src/ui/` | a second feature needs a component that one feature holds |
  | `src/hooks/` | a second feature needs a hook that carries no domain rule |
  | `src/utils/` | a second feature needs a pure helper without React, network or domain rule |
  | `src/tests/` | the first test covers more than one feature or the app as a whole |
  | `public/` | the app has its first static asset |
  | `docs/business-rules.md` | the first business rule or constraint of the app is agreed |
  | `docs/adr/` | the first decision is taken that concerns this app only |
  | `infra/` (workspace root) | the workspace first needs a local proxy or a deployment template |

  Until then code stays in its feature (`ui/`, `hooks/`, `utils/`) and a unit test beside its file; code
  that two apps need goes in a package.

### `mpfrontend create feature` and `nx g @mpfrontend/nx-plugin:feature`

`mpfrontend create feature --app <app-directory> --name <feature> [--dry-run] [--json]`

- **Does:** creates a screen feature, `src/features/<feature>/`, with `ui/`, `model/`, `hooks/`, `api/`, `utils/`
  and an `index.ts` public entry, each with a small working file and Vitest tests, and a catalog per locale in
  `model/messages/`, with the default locale's catalog as the base; every locale other than the default starts
  with the default text and is listed under `untranslated` in the output. The locales come from the registry that
  the app's `src/config/app.ts` re-exports from the shell. The feature holds a view that only renders and emits
  intent, a hook that holds the workflow state, a model of its transitions, a cancellable and time-bounded
  request boundary and a helper. Forms and tables are not made here: `ftg generate form|table` writes them into
  a feature.
- **When:** for each new user workflow of an app.
- **Writes:** the feature directory only.
- **Refuses:** an existing feature directory; an invalid name; an unknown app; an app whose locale registry
  cannot be read, in its own `src/config/app.ts` or in the shell it re-exports
  (`APP_PREREQUISITE_MISSING:src/config/app.ts locale registry`); an app without `@mpfrontend/app-layout`.
  The `--resource` option and list features were removed in 2.0.0; a list is an ftg table.

Code outside the feature imports only its `index.ts`; the lint rule `mpfrontend/public-entry` refuses a
deeper import, and the same rule applies to `src/entities/<entity>/`.

### `mpfrontend create route` and `nx g @mpfrontend/nx-plugin:route`

`mpfrontend create route --app <app-directory> --path <route> --feature <feature> [--screen <Export>] [--dry-run] [--json]`

- **Does:** creates one thin `src/app/<route>/page.tsx` that renders a screen of a feature through the
  feature's public entry and passes the route's base path. The screen defaults to `<Feature>Screen`. A
  detail view is a child route with a dynamic segment, for example `orders/[position]`, so that a screen
  can be linked and refreshed.
- **When:** for each screen; tabs and details are child routes or URL state, not component state.
- **Writes:** that one file.
- **Refuses:** a path segment outside lower-case words or `[param]`, a path under `api/`, a repeated
  parameter; an unknown feature or a screen that its `index.ts` does not export; an existing page or
  route handler at the path.

### `mpfrontend create package` and `nx g @mpfrontend/nx-plugin:package`

`mpfrontend create package --name <name> [--directory packages/<name>] [--runtime universal|client|server] [--dry-run] [--json]`

- **Does:** creates a shared package `@<workspace>/<name>` with the tags `type:package`, `scope:shared`
  and `runtime:<runtime>`, a public entry in `src/index.ts` built to `dist/`, and the targets `build`,
  `typecheck`, `format`, `format:check`, `lint` and `test`.
- **When:** when two apps need the same code; never copy code between apps.
- **Writes:** only the new package directory. An app uses the package by adding
  `"@<workspace>/<name>": "workspace:*"` to its own `package.json` and running `pnpm install`.
- **Refuses:** an existing destination; a directory other than `packages/<name>`; a runtime other than
  the three above; a workspace without a root `package.json`.

## Forms and tables (ftg)

`ftg` is the binary of the `ftg` package ([FTG-CLI](https://github.com/sina-developer/FTG-CLI)), not of
`@mpfrontend/cli`. Its own README and its `ftg skill` command are the reference; this section lists what an MP
Frontend app uses. Run it inside an app (`cd apps/<app>`) or pass `--cwd apps/<app>`.

| Command | Does |
|---|---|
| `ftg generate form --from <spec> --operation <id>` | Writes a form for an OpenAPI operation into the feature that owns it, with its Vitest test |
| `ftg generate table --from <spec> --operation <id> --features <list>` | Writes a table (paging, sorting, filters, row actions) for a list operation into its feature, with its Vitest test; it replaces the 1.x list features |
| `ftg access` | Manages the permissions of generated forms and tables; the app's `src/ftg/permissions.ts` reads them from the MP access snapshot |
| `ftg validate` | Checks the configuration and the generated files against the contract; the app's `ftg-validate` target runs `pnpm exec ftg validate --cwd apps/<app> --json` |
| `ftg preview` | Opens a generated form in the browser with the app's components and theme |
| `ftg doctor` | Checks that everything is installed, wired and up to date, and names the fix of each problem |
| `ftg api diff` | Lists what changed in the API since the forms and tables were generated |
| `ftg skill` | Installs ftg's own AI skill in `.claude/skills/ftg/` |
| `ftg init`, `ftg create` | Not needed in an app that `mpfrontend create app` wrote: it already has `ftg.config.ts` and `src/ftg/`, as `ftg init --kit custom --ui @mpfrontend/ui/ftg` would write them |

The app's kit is `custom`, so ftg never runs the shadcn CLI: table primitives missing from `ftg.ui.ts` are reported,
not installed.

### `mpfrontend catalog check`

`mpfrontend catalog check --app <app-directory> [--json]`

- **Does:** reads the app's locale registry (`localeRegistry` of `src/config/app.ts`) and every catalog set
  (`messages/<locale>.ts` under `src/`), and checks that every registry locale has a catalog, every
  catalog has exactly the base keys, every message parses as ICU MessageFormat, every locale takes the
  base parameters, code uses every key (a feature's keys within that feature), and the base defines every
  key that code asks a translator for (`t('<key>')` of `const t = <messages>.translator(...)`).
- **When:** in every review; the app's `catalog-check` target runs it inside `pnpm check`.
- **Writes:** nothing.
- **Refuses:** an app whose registry cannot be read (exit `2`); any problem above (exit `3`, listed in the
  output).

## Design source

### `mpfrontend design attach` and `mpfrontend design status`

`mpfrontend design attach --directory <workspace> --source existing --binding <file> [--dry-run] [--json]`
and `mpfrontend design status --directory <workspace> [--json]`

- **Does:** `attach` records a consumer-owned design binding for a workspace created with
  `--design-source existing`, or for a code-first workspace later; `status` revalidates the recorded
  choice.
- **When:** `attach` once, when the product's approved design binding exists; `status` in a review or
  before a design lifecycle command.
- **Writes:** `attach` writes only `.mpfrontend/design-source.json` (nothing with `--dry-run`); `status`
  writes nothing.
- **Refuses:** a changed source once attached, a path that leaves the workspace, a symlink and an
  missing or oversized binding.

An app's `design-verify` target runs `mpfrontend design status --directory . --json` for its workspace in
either mode: with the source `none` it passes and reports `"source":"none","status":"disabled"`; with an
`existing` source it revalidates the attached binding and fails on a changed one. The design lifecycle's
`design check` of an accepted baseline needs the binding path and runs in that lifecycle.

### Design lifecycle commands

- **When:** each time a reviewed design export changes, in the order of the table below, and
  `design check` in every review of a workspace with an accepted baseline.

| Command | Does | Writes | Refuses |
|---|---|---|---|
| `design import --binding <file> --snapshot <export>` | Stores a reviewed normalized export as an immutable candidate | The candidate under the binding's state directory | A source identity that differs from the binding; an unsupported export |
| `design validate --binding <file> --candidate <hash>` | Validates a candidate against the binding | Nothing | Unknown mappings, unresolved behavior or rights |
| `design diff --binding <file> --candidate <hash>` | Lists token and component changes against the baseline | Nothing | A missing candidate |
| `design plan --binding <file> --candidate <hash>` | Writes a plan bound to the candidate, the binding and the current outputs | The plan | A stale or unresolved candidate |
| `design apply --plan <file>` | Writes `tokens.gen.css`, `components.gen.json` and an ownership receipt | Those owned outputs | A stale plan; an unowned output collision |
| `design accept --plan <file> --evidence <file>` | Records the reviewed baseline from attested evidence | The baseline | Failed or drifted evidence artifacts |
| `design check --binding <file>` | Verifies outputs against the accepted baseline | Nothing | No accepted baseline; drift |

Run them in that order when a reviewed design export changes; see the
[design synchronization contract](../packages/cli/DESIGN-SYNC.md). They never call or change Figma.

## Agent skills

### `mpfrontend skills list|install|update|check`

`mpfrontend skills install [--directory <repository>] [--for codex|claude|both] [--profile base|design] [--dry-run] [--json]`

- **Does:** `list` shows the eighteen procedures; `install` writes the fourteen base procedures (or all
  eighteen with `--profile design`) to `.agents/skills/mpfrontend-*` and `.claude/skills/mpfrontend-*`
  and records their hashes in `.mpfrontend/skills-lock.json`; `update` brings installed procedures to the
  installed CLI's versions; `check` verifies the installed files against the lock and the catalog.
- **When:** `install` once when agent workflows are wanted; `update` with each cohort upgrade; `check`
  in review and CI.
- **Writes:** only `mpfrontend-*` folders and the lock. The workspace's own skills live beside them
  under another prefix, as `.agents/skills/README.md` describes, and are never read, changed or removed.
- **Refuses:** a locally modified or unowned `mpfrontend-*` file; a folder under the reserved
  `mpfrontend-` prefix that is not in the catalog; a symlinked path; a concurrent installation.

## Workspace targets

The generated workspace adds these scripts and targets; they are not CLI commands but they are what the
CLI prepares.

| Command | Does |
|---|---|
| `pnpm check` | The format check, then `lint`, `typecheck`, `test`, `build`, `ftg-validate` and `catalog-check` of every project |
| `pnpm format` / `pnpm format:check` | Formats or checks the whole workspace |
| `pnpm exec nx run <project>:<target>` | One target. An app has `ftg-validate`, `design-verify`, `catalog-check`, `format`, `format:check`, `lint`, `test`, `build`, `typecheck`, `runtime-assets`, `dev` and `start`; the shell has `build`, `typecheck`, `format`, `format:check`, `lint`, `test` and `catalog-check` |
| `sh tools/ci/check.sh` | The CI-neutral gate: a frozen install, then the uncached check |
