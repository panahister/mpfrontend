---
name: mpfrontend-scaffold-app
description: Create an independent MP Frontend Next.js app with the installed CLI and verify its Nx build and generated API boundaries. Does not initialize a production deployment or invent product configuration.
---

# Scaffold an app

Requires MP Frontend CLI `2.0.0` and the compatible packaged Nx plugin. Read the consumer's
repository instructions before changing files; this skill grants no release or external-write authority.

Obtain the app name, new destination and, when forms or tables are wanted, an approved local OpenAPI projection. Do not choose a
product DLS, identity provider, role catalog or backend endpoint. Confirm `pnpm exec mpfrontend
--version`; unsupported versions need a bounded upgrade decision, not guessed flags.

An app needs the workspace's product shell (`packages/shell`); `create app` refuses a workspace without it
(`APP_PREREQUISITE_MISSING:packages/shell`). In a workspace created before 2.0.0, follow
`mpfrontend-upgrade-project` and run `pnpm exec mpfrontend create shell` first.

Run `pnpm exec mpfrontend create app --name <name> --directory <new-directory> --dry-run --json`.
Inspect the proposed paths and run without `--dry-run` only within the user's implementation request.
An existing destination is a collision; never remove it or use a force overwrite to make scaffolding pass.

For an existing pnpm/Nx workspace, preserve its configuration and register its app glob only if missing.
For an explicitly requested new product workspace, choose the design-source contract from evidence:
`existing` for any consumer-owned DLS or `none` for a code-first product. The MVP does not ship or
require a public Figma Community DLS. Do not silently default a known design-backed
product to another source. Use `mpfrontend init --name <workspace-name> --directory
<new-workspace-directory> --design-source <existing|none> --dry-run --json`, inspect its paths, then apply the command
without dry-run only within the implementation request. The destination must not exist; do not
remove/overwrite it on refusal. Init does not install packages or configure a protected runtime.
Never initialize Git, deploy, publish or access/write Figma merely because scaffolding was requested.

For `existing`, report the pending state until an approved consumer binding is attached. For `none`,
continue code-first without pretending design acceptance. `design status` verifies the
recorded choice but neither imports a snapshot nor approves a baseline.

Place an approved contract at `contracts/openapi/presentation/<app>/openapi.json` as `contracts/README.md`
says; never fabricate business fields. Every app depends on the `ftg` package, pinned to
`github:sina-developer/FTG-CLI#v0.16.0`, a private git repository: the machine and CI need read access to it,
which is the user's to grant. Install dependencies and validate a frozen install, then run the app's actual Nx
`build`, `typecheck`, `test` and `ftg-validate` targets uncached.

Create app writes a plain home route, the app's navigation in `src/config/navigation.ts`, the ftg wiring
(`ftg.config.ts` with kit `custom` over `@mpfrontend/ui/ftg`, `src/ftg/` and the relay route
`src/app/api/core/[...path]/route.ts`), `.env.example` with variable names only and `docs/overview.md` and
`docs/api-contracts.md`. Forms and tables come later from `ftg generate form|table` inside the app;
init writes `CODEOWNERS` with placeholder owners and `.agents/skills/README.md`, the guide for the
workspace's own `project-*` and `domain-*` skills. Report the placeholder owners as a follow-up for the
user; never fill in real owners or environment values yourself. Add features, routes and shared packages
with `mpfrontend create feature`, `create route` and `create package`; see the CLI guide for what each
writes and refuses.

The document comes from the shell: `src/app/layout.tsx` reads the preference cookie and renders
`<ProductDocument>` (html, body, providers, the `@mpfrontend/app-layout` frame and header, the preference
controls) with the app's brand link, navigation items and access snapshot; `global-error.tsx` renders the same
document. Locales, the preference cookie and brands are re-exported from `@<scope>/shell/config`. `src/app/globals.css`
holds imports only: Tailwind v4, the UI, app-layout, shell and ftg styles, the neutral tokens and, last, the app
theme file `src/theme/theme.css`, which only imports the shell's theme. The base element rules come from
`@mpfrontend/ui/styles.css`; token values live once, in the shell's `src/theme/theme.css`.

Init writes the quality profile: root `eslint.config.mjs` and `prettier.config.mjs` that re-export
`@mpfrontend/workspace-config`, a `check` script, `tools/ci/check.sh` and a GitHub Actions workflow that
runs it. Create app gives the app `format`, `format:check`, `lint` and `test` targets and an app
`eslint.config.mjs` that spreads the workspace profile; the app tests with Vitest, Testing Library and jsdom.
Run `pnpm check --skip-nx-cache` on the new workspace; it runs the format check, lint, typecheck, test, build,
ftg-validate and catalog-check. A lint failure on module boundaries, raw colours, hand-written CSS, a rule in an
imports-only file, a function in a `ui/` folder that is too complex or too long, or a physical left or right is
fixed in the code, never by switching a rule off.

Inspect exports and imports: the new app must consume published/packed core packages and its own
authored code, not the platform source checkout or a sample-only Nx target. Preserve authored
overrides and demonstrate that `ftg validate` passes. Report the commands and observed output; a
generated directory alone is not a working app. If consumer libraries export build outputs, keep their
Nx graph edges and the app build's explicit `^build` prerequisite; a project-level dependsOn array
replaces the root default. Verify from an isolated checkout without pre-existing library dist so a
local build cannot conceal incorrect task ordering. Declare library dist as an Nx output for restore.
Missing contract or workspace configuration is a
specific prerequisite, not permission to invent production infrastructure.
