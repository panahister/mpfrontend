# Changelog

The change of each package, newest cohort first. From `0.1.0` on, one version names the whole cohort, and a
published version is never built again; before it, each package's version moved when anything it packed changed.
The SHA-256 of each archive of a cohort is in its release notes or record under `docs/releases/`.

## 2.0.0 (2026-12-01)

The second major version. Forms, tables and their permissions come from `ftg`, the separate package of
[FTG-CLI](https://github.com/sina-developer/FTG-CLI), and MP Frontend's own generator, which also answered to `ftg`, is
retired. The structure feedback from a product workspace is applied: one shell package per product, imports-only
global styles, logic out of components, one theme per product, and Vitest for apps. One version names all fifteen
packages. The plan is `docs/ROADMAP-2.0.md`.

### Breaking changes

- **CLI.** `@mpfrontend/ftg-cli` is renamed `@mpfrontend/cli` (`packages/cli`) and installs only the `mpfrontend`
  binary. `ftg generate` and `ftg check` are removed with everything they owned: read models, Ajv validators,
  `ftg.config.json`, the generation manifest and `.ftg-write.lock`. The name `ftg` now belongs to FTG-CLI.
- **FTG core.** `@mpfrontend/ftg-core` is removed. Its list protocol (`ListProtocol`, `ListState`, `ListSort`,
  `checkListProtocol`, `listSearchParams`, `listPage`) is exported by `@mpfrontend/data-react/shared`.
- **Feature generator.** `mpfrontend create feature --resource` and list features are removed; `create feature`
  writes screen features only. A list is an ftg table (`ftg generate table`).
- **Application template.** `mpfrontend create app` refuses a workspace without `packages/shell`
  (`APP_PREREQUISITE_MISSING:packages/shell`). The catalog example, the `/components` demo route with its navigation
  item and message keys, the `preferences` feature, and the targets `ftg-generate` and `generated-check` are no longer
  generated. An app's `layout.tsx` renders the shell's `<ProductDocument>`; `globals.css` holds imports only;
  `src/theme/theme.css` imports the shell's theme and `src/theme/config.ts` re-exports its brands. The app `test`
  target runs `pnpm exec vitest run` instead of `node --import tsx --test`.
- **Workspace.** The `check` script runs `lint typecheck test build ftg-validate catalog-check` (it ran
  `generated-check` before).
- **Workspace configuration.** `defaultThemeFiles` is `['**/packages/shell/src/theme/**', '**/themes/**']` (it held
  `**/src/theme/**`, so an app's theme could set any token). The global style entry is linted in the new mode
  `imports-only` of `mpfrontend/no-handwritten-css`: any rule there fails, base element rules included. An app's
  theme files (`defaultAppThemeFiles`, `**/apps/*/src/theme/**`) are linted the same way (block
  `mpfrontend/app-theme`). Functions in `ui/` folders (`defaultViewFiles`, `**/src/**/ui/**/*.{ts,tsx}`, tests
  excepted) may have a complexity of at most 8 and at most 80 lines (block `mpfrontend/views`, `VIEW_LIMITS`).

### Additions

- **Product shell.** `mpfrontend init` writes `packages/shell` (`@<scope>/shell`), and `mpfrontend create shell` adds
  it to a workspace created before 2.0.0. It exports `<ProductDocument>` (`<html>` with `lang`, `dir`, `data-brand`
  and `data-mode`, `<body>`, the client providers, `AppFrame`, `AppHeader`, `Navigation` and the preference
  controls), `readPreferences`, `browserPreferences`, `@<scope>/shell/config` (locale registry, preference cookie,
  brands) and `@<scope>/shell/theme.css`, the one product theme. `global-error.tsx` renders the same document.
- **UI.** The entry `@mpfrontend/ui/ftg` holds every primitive of ftg's UI contract (form and table), drawn with
  native elements and MP tokens, with keyboard support. It does not import ftg: the contract is structural, and an
  app's `ftg.ui.ts` checks it with `satisfies FtgUiContract`. The base element rules (box sizing, body, links, form
  controls, focus ring) are in an `@layer base` at the top of `@mpfrontend/ui/styles.css`.
- **Application template.** Every app is ready for ftg: the dependency `ftg`, pinned to
  `github:sina-developer/FTG-CLI#v0.17.0`; `ftg.config.ts` (kit `custom`, import path `@mpfrontend/ui/ftg`, labels in
  `src/ftg/labels`, `importStyle: 'alias'`); `src/ftg/` with `ftg.ui.ts`, `ftg-provider.tsx` (`FtgRoot`), `request.ts`, `permissions.ts`
  (ftg permissions from the MP access snapshot), `apis/core/conventions.ts` and `registry/index.ts`; the relay route
  `src/app/api/core/[...path]/route.ts`; `src/config/navigation.ts`; and the target `ftg-validate`. Apps test with
  Vitest 5, Testing Library and jsdom. The workspace allows pnpm to build ftg (`allowBuilds`, `ftg: true`).
  FTG-CLI is a private repository: machines and CI need read access to it.
- **Workspace configuration.** New options `appThemeFiles` and `viewFiles`, new exports `defaultAppThemeFiles`,
  `defaultViewFiles` and `VIEW_LIMITS`.
- **Absolute imports and blank lines.** Lint fails on a relative import under `src/` (`mpfrontend/absolute-imports`:
  `@/…` in an app, `#src/…` in a package), on imports outside their two groups, packages then the project's own
  with one blank line between (`mpfrontend/import-groups`), and on missing blank lines around blocks
  (`@stylistic/padding-line-between-statements` with the exported `spacingRules`). All three are fixed by
  `eslint --fix`, which every project's `format` target now runs after Prettier. Apps get the `@/*` tsconfig alias
  (and the Vitest alias); the shell and generated packages get `#src/*` in package.json `imports` and tsconfig
  `paths`. `mpfrontend/public-entry` and the catalog check resolve absolute imports as they resolve relative ones.
  Every template and generator writes absolute imports and the blank lines, and ftg 0.17.0 writes absolute imports.
- **ftg colour roles.** `@mpfrontend/ui/tailwind.css` maps the shadcn colour names ftg's own markup uses
  (`text-muted-foreground`, `text-destructive`, `bg-popover`, `bg-accent`, `ring-ring`, …) to MP tokens in an inline
  Tailwind theme. Before, those classes compiled to nothing in a generated app, so ftg's error and helper text,
  pop-up lists and chips had no colours of their own.
- **Figma coverage checklist.** `docs/FIGMA-FTG-COVERAGE.md`, generated from ftg's source by
  `node tools/design/figma-coverage.mjs`: the variants and states a Figma library needs for every primitive of ftg's
  UI contract, the colour roles and their tokens, and what each input type and table part is made of.
- **Template review fixes.** Generated apps send security headers on every response (a Content Security Policy,
  `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`) from
  `next.config.mjs`. The API documentation is linked only where it answers (`apiDocsEnabled()` in
  `src/config/docs.ts`, shared by the navigation and the three documentation routes). ftg permissions report a
  missing, invalid or expired snapshot as `error`, so a form or table shows its denied state instead of loading
  forever. `coreRequest` aborts a call after 10 seconds. The shell's access reload throws on an answer that is not a
  success, so the snapshot in use is kept, and `ProductDocument`'s `access` is typed `PageAccess | null`. The
  server reads the visitor's preferences in one place (`requestPreferences()` and `requestLocale()` in
  `src/i18n/server.ts`). The generated feature hook keeps "in progress" in a ref, so a double click starts one run,
  and has its own tests. The header folds language, brand and appearance into one Preferences menu; the brand choice
  shows only when the product approves more than one brand, with catalog names. The global error page logs the error
  and shows its digest.
- **Conventions.** Logic leaves components: plain logic to `utils/` or `model/`, React logic to `hooks/`, components
  only render and emit events. The rule and its review checklist are in the frontend conventions, the architecture
  guide, the workspace `AGENTS.md` and the `mpfrontend-implement-feature` procedure. The architecture guide states
  which test runner goes where: Vitest for apps and the shell, `node:test` for framework packages.
- **AI procedures.** Every procedure uses the new flow: `ftg generate form|table`, `ftg access`, `ftg validate` and
  the target `ftg-validate`.

### Upgrading from 1.x

Do the steps in order and run `pnpm check` at the end. The `mpfrontend-upgrade-project` AI procedure follows them.

1. **Pin 2.0.0.** Set every `@mpfrontend/*` version to `2.0.0`, and replace `@mpfrontend/ftg-cli` with
   `@mpfrontend/cli` in the root `package.json`. Remove `@mpfrontend/ftg-core` from every `package.json`, and import
   its list types from `@mpfrontend/data-react/shared`.
2. **Add the shell.** Run `pnpm exec mpfrontend create shell`. Move each app's locale registry, preference cookie
   and brand list into `packages/shell/src/config/app.ts`, and its token values into
   `packages/shell/src/theme/theme.css`; a brand that only one app used becomes a named brand there. Reduce each
   app's `src/config/app.ts` to a re-export of `@<scope>/shell/config` and its `appId`.
3. **Replace the layout.** Replace each app's `src/app/layout.tsx` and `src/app/global-error.tsx` with the template's
   (they render `<ProductDocument>`), move the navigation items into `src/config/navigation.ts`, and delete the app's
   own providers, preference controls and `preferences` feature.
4. **Imports only.** Reduce `src/app/globals.css` to its imports (the base element rules now come from
   `@mpfrontend/ui/styles.css`, add `@import '@<scope>/shell/tailwind.css'` and `@import 'ftg/styles.css'` as the
   template does), `src/theme/theme.css` to `@import '@<scope>/shell/theme.css';` and `src/theme/config.ts` to a
   re-export of the shell's brands.
5. **Remove `/components`.** Delete `src/app/components/`, its navigation item and its message keys.
6. **Switch app tests to Vitest.** Add `vitest`, `@testing-library/react`, `@testing-library/dom`,
   `@testing-library/user-event` and `jsdom` as in the template, add its `vitest.config.ts`, and set the app's `test`
   target to `pnpm exec vitest run` (with `cwd` the app). Rewrite `node:test` tests as Vitest tests; a server test
   starts with `// @vitest-environment node`.
7. **Add ftg.** Add `ftg: true` under `allowBuilds` in `pnpm-workspace.yaml`, add `"ftg":
   "github:sina-developer/FTG-CLI#v0.17.0"` and its peers (`react-hook-form`, `@tanstack/react-table`) to each app,
   and copy the template's `ftg.config.ts`, `src/ftg/` and `src/app/api/core/[...path]/route.ts`, then mount `FtgRoot`
   in the layout. Grant every machine and CI runner read access to FTG-CLI.
8. **Replace generated reads and list features.** Delete `ftg.config.json`, the generated output (for example
   `src/api/generated/`), its manifest and `.ftg-write.lock`, and the `ftg-generate` and `generated-check` targets; add
   the `ftg-validate` target. Rebuild each list feature with `ftg generate table` and each form with
   `ftg generate form`, then limit them with `ftg access`.
9. **Update the check.** Set the root `check` script to
   `prettier --check . && nx run-many -t lint typecheck test build ftg-validate catalog-check`, run
   `pnpm exec mpfrontend skills update` if procedures are installed, then run `pnpm install` and `pnpm check`. Lint
   now names any logic left in `ui/` components that exceeds the view limits: move it to `utils/` or `hooks/`.
10. **Absolute imports.** Add `"paths": { "@/*": ["./src/*"] }` to each app's tsconfig and the `@` alias to its
    `vitest.config.ts`; give each workspace package `"imports": { "#src/*": { "types": "./dist/*.d.ts", "default":
    "./dist/*.js" } }`, `"paths": { "#src/*": ["./src/*"] }` and the `#src` Vitest alias, as the templates do. Set
    `importStyle: 'alias'` in each `ftg.config.ts`, make each `format` target run `eslint --fix` after Prettier,
    then run `pnpm format`: it rewrites every relative import and adds the blank lines.
11. **Template review fixes (optional, recommended).** Copy the template's `next.config.mjs` headers,
    `src/config/docs.ts`, `src/config/navigation.ts`, `src/i18n/server.ts`, `src/ftg/permissions.ts`,
    `src/ftg/request.ts` and `src/app/global-error.tsx`, and the shell's `providers.tsx` and
    `preference-controls.tsx`. If the app loads scripts, fonts or data from another origin in the browser, add that
    origin to the Content Security Policy before deploying.

## 1.2.0 (2026-11-22)

- **Security BFF.** A route may list `negotiatedJson` media types; an explicit Accept for one of them is sent
  upstream and its answer keeps that type, with `Vary: Accept, Accept-Language`. Routes without it are unchanged.
- **Presentation server.** The relay forwards a valid Accept header to the BFF and returns its Vary header.
- **Nx plugin.** The application template and the workspace pin `next` 16.4.6 instead of 16.4.1, which npm lists with
  seven moderate advisories; a generated application gets 16.4.6.

## 1.1.0 (2026-11-14)

- **Security BFF.** `ordinaryLoginTimeoutSeconds` lets an application set the absolute lifetime of an ordinary
  OIDC login transaction between 300 and 600 seconds. The transaction and its cookie expire together. The
  default stays at 300 seconds, and sign-ins that request `max_age` or `acr_values` always expire after 300 seconds.
- **FTG CLI.** The catalog check distinguishes route and feature directories named `messages` from translation
  catalogs, finds nested catalogs, and reports unsupported JSON locale files explicitly.

## 1.0.0 (2026-10-14)

The first stable version. From it on README "Versioning" holds: only a major version breaks the public API, and every
build compares the API with the last published version. Nothing between `0.1.0` and `1.0.0` was published; this section
lists every change since `0.1.0` in the packages, the behaviour changes first. One version names all sixteen packages.

### Behaviour changes

- **Security BFF.** A streamed answer of a type that a browser would run as a document (HTML, XHTML, SVG, XML or
  script) is refused whole with a 502 (`UPSTREAM_INLINE_SCRIPT_REFUSED`) unless the upstream sent
  `Content-Disposition: attachment` or a `Content-Security-Policy` with the `sandbox` directive. Before, the startup
  check only proved that the route could pass both headers, and an answer without them was served inline. To move: have
  the upstream send one of the two.
- **React access bindings.** The server entry `@mpfrontend/access-react/server` throws `ACCESS_SERVER_ENTRY_IN_BROWSER`
  when it loads where a `document` exists, so a bundler that does not read the `browser` export condition still cannot
  run it in a browser. To move: import it only from server code; a test environment that defines `document` must not
  load it.
- **Server data (`@mpfrontend/data-react`).** `useScopedQuery`'s `initialData` seeds only the scope the hook mounted in.
  Before, after a change of scope with no new server render, the old scope's page seeded the new scope's key and was
  treated as fresh; now the new scope reads for itself. A hook that mounts without a valid snapshot is not seeded.
- **URL state (`@mpfrontend/data-react`).** `useTableUrlState` drops a sort or a filter on a field the person may not
  view from the URL only while the provider's status is `granted`. Before, a closed, missing or expired snapshot also
  made the reader say "may not view", and a linked URL lost its sort and filters on a screen that had merely expired.
- **Forms (`@mpfrontend/ui`).** `ResourceForm` with `access` requires `original`, in its type (the props are a union) and
  at run time, where a caller the types do not reach gets `RESOURCE_FORM_ORIGINAL_REQUIRED`. Before, a missing `original`
  made every shown field count as changed and the save sent them all. This is the choice that fails closed, in the
  type and at run time. A form for a new record passes an empty `original`. To move: pass `original` wherever `access`
  is passed.

### API changes against `0.1.0`

An entry point named `internal` is outside the compatibility guarantee: the API report does not hold it, README
"Versioning" says so, and a test and the packed-consumer check fail if a template, a generator or a generated file
imports one. Nothing was removed: 44 exports that no template, generator or reference app imports moved to the
`internal` entry of their package, and a need that comes later is a request for an additive public export in a minor
version. 31 other exports that only cohort packages import stay public, because a public declaration names them or the
documents offer them to a consumer. Seven exports of the Security BFF stay public as well: the types `ApiRoute`,
`SessionPolicy` and `StepUpChallenge` and the values `productionRefusals` and `CLIENT_ASSERTION_LIFETIME_SECONDS`, exported
from `@mpfrontend/security-bff`, because the first three are the shape of the public `BffConfig` and of the step-up answer
and the package's README offers the other two; and `createMemorySessionVault` and `redisVaultSecurity`, exported from
`@mpfrontend/security-bff/session-store`, where the README places them. A count of public exports in this repository counts
every key of each entry of `api-report.json`.

- `@mpfrontend/ai-skills`: `SKILLS_VERSION` and `SKILLS_CLI_VERSION` are typed `string`, because their literal type moved
  the API with every version. To `internal`: `installSkills`, `checkSkills`, `skillCatalog`, `SkillsError`.
- `@mpfrontend/ftg-core`: to `internal`: `normalizeRequests`, `normalizeResources`, `resolveSchema`, `fieldsFor`,
  `validateRead`, `validListState`.
- `@mpfrontend/primitives`: to `internal`: `buttonState`, `fieldState`, `isControlUnavailable`; the two state types stay.
- `@mpfrontend/access-core`: to `internal`: `DENIED`, `elementCapability`.
- `@mpfrontend/data-react`: to `internal`: `QueryKeyScope`.
- `@mpfrontend/ftg-cli`: to `internal`: `GeneratorConfig`, `InputError`, `loadContract`.
- `@mpfrontend/i18n`: to `internal`: `builtInLocales`, `MessageError`, `MessageValue`.
- `@mpfrontend/nx-plugin`: to `internal`: `diskReader`, `planFeature`, `planPackage`, `planRoute`, `workspaceFormatter`.
- `@mpfrontend/presentation-server`: to `internal`: `presentationProductionRefusals`, `SocketContext`.
- `@mpfrontend/realtime-core`: to `internal`: `RealtimeContext`, `reconnectDelay`, `SnapshotRecovery`.
- `@mpfrontend/security-bff`: to `internal`: `clientAssertion`, `defaultApiLocales`, `defaultAuthorizationClaims`,
  `projectClaims`, `SESSION_LIMITS`. The seven above stay public.
- `@mpfrontend/ui`: to `internal`: `nextFocus`, `treeKey`, `visibleRows`. The props of `ResourceForm` are a union: with
  `access`, `original` is required (see the behaviour changes).
- `@mpfrontend/workspace-config`: to `internal`: `codeFiles`, `globalEntryAtRules`, `styleFiles`, `visibleTextAttributes`
  (formerly of the `./eslint` entry).

### Documents

The conventions said that a filter on personal data is sent in a request body. No list read does that: a declared filter
is in the URL and in the query of the backend request, so a filter on personal data is not declared, and no body-based
list read is shipped. The conventions and the data package's README say what the URL state does with a closed or an
expired snapshot.

### Versions

Every package moves to `1.0.0`. A generated workspace pins the CLI, the Nx plugin, the workspace configuration and the
framework packages at `1.0.0`; the AI procedures require CLI `1.0.0`; `@mpfrontend/ftg-cli`'s design-sync document names
the version. The other changes since `0.1.0` are in the release tooling, not in the packages: the release workflow passes
no npm token, checks the npm and Node of its publish job and makes a dry run of `npm publish` on one archive in every
run, the record reads the changelog section of the version, the audit step of the registry check no longer fails on a
peer conflict, and every build compares the API with the published archives.

## 0.1.0 (2026-10-12)

The first release: one version for all sixteen packages, published to the public npm registry under `@mpfrontend`. It
ranks above every `0.1.0-dev.N` archive packed before it. The record with the SHA-256 and the integrity of each archive
is [docs/releases/0.1.0.md](docs/releases/0.1.0.md). Every package now names its repository, its license and its publish
configuration (public access, provenance).

| Package | Version | Change |
|---|---|---|
| `@mpfrontend/access-core` | `0.1.0-dev.2` to `0.1.0` | Run-time validation of an access snapshot (shape, context reference and revision, expiry, the expected context, known keys), a field state (hidden, disabled or enabled), a snapshot reader, and a typed page manifest with its navigation and its test check. `can`, `fieldAccess`, `projectFields` and `dirtyPatch` are unchanged |
| `@mpfrontend/access-react` | new, `0.1.0` | React bindings for access: a provider read during server rendering that replaces a snapshot whole, closes at expiry and asks again on focus; hooks for a capability and a field; a guard; a link; navigation; a server-only loader entry that a browser bundle cannot include; the route list of an app for the manifest test |
| `@mpfrontend/ai-skills` | `0.1.0-dev.12` to `0.1.0` | The access, form, table and feature procedures use the access bindings and the page manifest; the table and feature procedures follow the conventions for server data, URL state and the list protocol; the release and upgrade procedures follow the cohort version, the release workflow and the registry. They require CLI `0.1.0` |
| `@mpfrontend/app-layout` | `0.1.0-dev.0` to `0.1.0` | Registry metadata only |
| `@mpfrontend/data-react` | new, `0.1.0` | Server data and URL state in client components: reads keyed by the access scope over TanStack Query, whose old scope is cancelled and removed at a change, writes never retried automatically, and typed URL state over nuqs that the server reads the same way, with history entries, defaults for invalid values and hidden fields dropped |
| `@mpfrontend/ftg-cli` | `0.1.0-dev.19` to `0.1.0` | No source change. It depends on the cohort's AI procedures, Nx plugin and FTG core, and its design-sync document names the new version |
| `@mpfrontend/ftg-core` | `0.1.0-dev.6` to `0.1.0` | A list protocol: how a backend operation pages, sorts and filters, declared as data and checked against the captured contract, with a request builder that sends only the declared parameters |
| `@mpfrontend/i18n` | `0.1.0-dev.1` to `0.1.0` | Registry metadata only |
| `@mpfrontend/nx-plugin` | `0.1.0-dev.18` to `0.1.0` | A generated workspace pins the CLI, the Nx plugin and the workspace configuration at the cohort version and binds the `@mpfrontend` scope to the public npm registry in `.npmrc`. The app template pins every framework package at the cohort version and has a query client, a URL state adapter and a visitor access snapshot; its list feature reads its URL state the same way on the server and in the browser, reads pages under the access scope through the app's own read route, and sends only the parameters of a list protocol that a test checks against the contract. The template's transfer test fails within a bound when a relay holds a whole body |
| `@mpfrontend/presentation-server` | `0.1.0-dev.4` to `0.1.0` | Registry metadata only |
| `@mpfrontend/primitives` | `0.1.0-dev.1` to `0.1.0` | Registry metadata only |
| `@mpfrontend/realtime-core` | `0.1.0-dev.6` to `0.1.0` | Registry metadata only |
| `@mpfrontend/security-bff` | `0.1.0-dev.7` to `0.1.0` | A streamed route whose answer may be HTML, XHTML, SVG, XML or script is refused at startup unless it passes both Content-Disposition and Content-Security-Policy. The README states the measured bound of what the relay of a streamed body holds, and what an early answer to an upload does. Registry metadata |
| `@mpfrontend/tokens` | `0.1.0-dev.1` to `0.1.0` | Registry metadata only |
| `@mpfrontend/ui` | `0.1.0-dev.5` to `0.1.0` | `ResourceTable` and `ResourceForm` take field access: a column or field the person may not view is not rendered, a field they may not edit is disabled, and a save passes only the changed fields they may edit. `ResourceForm` takes helper and error texts per field. `ResourceTable` takes a declared client or server mode with controlled paging, sorting and filtering |
| `@mpfrontend/workspace-config` | `0.1.0-dev.0` to `0.1.0` | Registry metadata only |

What a product notices when it upgrades: every framework package moves to `0.1.0`, pinned exactly, and a generated
workspace binds the scope to the public registry. Nothing changes until it passes `access` or `control` to
`ResourceTable` or `access` to `ResourceForm`; with `access`, `ResourceForm` calls `onSubmit` with the patch. A list
feature generated from now on has a contract test that fails until the captured contract declares the query
parameters its list protocol sends (`page`, `size` and `search` in the template), and its read route answers an
invalid list query with the defaults instead of 400. A Security BFF route that streams a script-capable answer and
does not name both `content-disposition` and `content-security-policy` stops its start.

## 2026-10-12

Release notes: [docs/releases/2026-10-12-package-cohort.md](docs/releases/2026-10-12-package-cohort.md).
Compared with the archives packed before the hardening round. Not published to a registry.

| Package | Version | Change |
|---|---|---|
| `@mpfrontend/access-core` | `0.1.0-dev.1` to `0.1.0-dev.2` | No source change. The archive now carries the `LICENSE` file |
| `@mpfrontend/ai-skills` | `0.1.0-dev.11` to `0.1.0-dev.12` | The procedures teach what this cohort adds: the workspace quality profile, the feature, route and shared-package generators, the shared application frame, typed message catalogs and their check, English as the only built-in language with the upgrade path for a product that kept another default, the production profiles, confidential client authentication, session hardening, back-channel logout, re-authentication and step-up, the dialog, one-time-code field and tree selector, the logical-properties rule, and streamed request and response bodies. They require CLI `0.1.0-dev.19` |
| `@mpfrontend/app-layout` | new, `0.1.0-dev.0` | A shared application frame that a generated app is styled through |
| `@mpfrontend/ftg-cli` | `0.1.0-dev.18` to `0.1.0-dev.19` | Generates English-only applications; feature, route and shared-package generators; a catalog check of typed message catalogs that also reports a translated key the code uses and the base catalog does not define |
| `@mpfrontend/ftg-core` | `0.1.0-dev.5` to `0.1.0-dev.6` | No source change. The archive now carries the `LICENSE` file |
| `@mpfrontend/i18n` | `0.1.0-dev.0` to `0.1.0-dev.1` | English is the only built-in locale. A configurable locale registry with a direction per locale, typed message catalogs and their check, the registry's digits applied to messages in any locale, and a locale preference read by the security BFF |
| `@mpfrontend/nx-plugin` | `0.1.0-dev.17` to `0.1.0-dev.18` | The shared workspace quality profile in generated workspaces; feature, route and shared-package generators; the application template styled through the shared frame, English only, with its catalog check, a `design-verify` target and the streamed-transfer route; app folders created only when needed |
| `@mpfrontend/presentation-server` | `0.1.0-dev.3` to `0.1.0-dev.4` | A production profile. In production it refuses a ticket store over a vault without TLS or authentication, and a shared ticket store that does not declare its security (`TICKET_STORE_SECURITY_REQUIRED`). A relay that streams request and response bodies |
| `@mpfrontend/primitives` | `0.1.0-dev.0` to `0.1.0-dev.1` | No source change. The archive now carries the `LICENSE` file |
| `@mpfrontend/realtime-core` | `0.1.0-dev.5` to `0.1.0-dev.6` | No source change. The archive now carries the `LICENSE` file |
| `@mpfrontend/security-bff` | `0.1.0-dev.6` to `0.1.0-dev.7` | A production profile that refuses, among others, a provider origin that is not HTTPS. Confidential client authentication. A hardened session cookie, a default lifetime of 30 minutes idle and 8 hours absolute, and session id rotation, a rotated session indexed before it is stored. OpenID Connect back-channel logout. Re-authentication and step-up. Allowlisted claims projected into the session context, and a locale preference. Upstream locales default to English only. Request and response bodies streamed per route |
| `@mpfrontend/tokens` | `0.1.0-dev.0` to `0.1.0-dev.1` | No source change. The archive now carries the `LICENSE` file and the current README |
| `@mpfrontend/ui` | `0.1.0-dev.4` to `0.1.0-dev.5` | An accessible dialog, a one-time-code field that accepts a decimal digit of any script, and a controlled hierarchical tree selector |
| `@mpfrontend/workspace-config` | new, `0.1.0-dev.0` | The shared quality profile of a generated workspace: TypeScript, Prettier and ESLint, with rules for module boundaries, raw colours, hand-written CSS, a feature's public entry, literal text and logical properties in class names, inline styles and stylesheets |

What a product notices when it upgrades: a shared ticket store without a `security` declaration stops a
production start; sessions end after 30 minutes idle or 8 hours by default; the production profile refuses a
non-HTTPS identity-provider origin; English is the only built-in locale.
