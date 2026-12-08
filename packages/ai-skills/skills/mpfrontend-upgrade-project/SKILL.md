---
name: mpfrontend-upgrade-project
description: Upgrade an existing MP Frontend consumer as one reviewed package/CLI/skills cohort with dry-run, regeneration and rollback evidence. Use for an authorized bounded upgrade, never for automatic major migrations.
---

# Upgrade a consumer cohort

Read repository instructions and inventory exact installed package, lockfile, CLI, skills-lock and
accepted design-candidate versions. Review the target changelog/compatibility notes and define one
bounded compatible cohort. Do not mix independently convenient package versions or rebuild a published
version with different contents.

Every `@mpfrontend` package carries one cohort version; pin all of them, and the CLI, the Nx plugin and the
workspace configuration, at that exact version, never a range. Keep the scope bound to the public registry in
`.npmrc` (`@mpfrontend:registry=https://registry.npmjs.org/`), so that no other registry can serve it. After the
install, compare the lockfile's integrity of each package with the release record (`docs/releases/<version>.md`)
and run `npm audit signatures` for the registry signatures and provenance. Read the release notes first: from 1.0.0
only a major version breaks, and its notes say how to move; a minor version only adds and a patch never breaks.
Before 1.0.0, while the major version was 0, a minor version could break. Exports of an entry named `internal` are
outside the compatibility guarantee: never import one in a product. Offline, install
the release's archives through pnpm overrides and lock the SHA-256 of the release record.

Before mutation, record the current working-tree diff and runnable gates. Use `mpfrontend skills update
--dry-run --json`, generator and design dry-runs and package-manager resolution output to expose planned changes.
An authored skill, generated-output or design collision is a stop condition; never force it away. Git
history is useful rollback evidence but this skill does not authorize commits, resets or checkout.

Update manifests and lockfile together. Regenerate only outputs whose approved source/configuration or
generator version requires it, then prove authored overrides remain intact. Run offline/frozen install
when the distribution supports it, the affected Nx `lint`, `typecheck`, `test`, `build`, `ftg-validate`,
`catalog-check` and `design-verify` targets, skills check and a clean packed-consumer check appropriate to the
change. Compare artifact identities and browser-critical behavior before and after.

The quality profile is part of the cohort: `@mpfrontend/workspace-config` moves with the other
packages, and its rules change only by upgrading it. A workspace created before the profile adopts it as
a bounded upgrade: create a scratch workspace and app with the upgraded CLI outside the repository, copy
the root `eslint.config.mjs`, `prettier.config.mjs`, `.prettierignore`, `check` script,
`tools/ci/check.sh` and the pinned devDependencies, then give each project the `format`, `format:check`,
`lint` and `test` targets and an `eslint.config.mjs` that spreads the root profile. Run `pnpm format` as
its own formatting-only change, then fix every lint finding; do not widen allowed paths or switch a rule
off to pass.

A consumer of the previous cohort that used its built-in `ar` locale keeps it by adding it in its own
repository, since MP Frontend now ships English only: register `ar: { direction: 'rtl' }` in the app's
locale registry; keep or add `messages/ar.ts` in every catalog set, listed in each set's `translations`,
with text for every key the set uses (the core messages no longer hold it), and run `catalog-check`; in
the Security BFF set `apiLocales: { supported: ['en', 'ar'], defaultLocale: 'en' }` and add `ar` to
`supportedUiLocales` and `preferenceCookie.locales`. A BFF without `apiLocales` now sends the default
locale upstream. Pass the app's registry to `formatNumber` and `formatValue`. Follow the upgrade note of
the nx-plugin README; never put the product's text into MP Frontend.

## From 1.x to 2.0.0

2.0.0 is a major version; move to it only on an explicit decision, with the steps of its release notes
(`docs/releases/2.0.0.md` of MP Frontend) in order, and `pnpm check` at the end.

1. Pin every `@mpfrontend/*` package at `2.0.0`; replace `@mpfrontend/ftg-cli` with `@mpfrontend/cli` in the root
   manifest; remove `@mpfrontend/ftg-core` and import `ListProtocol`, `ListState`, `ListSort`, `checkListProtocol`,
   `listSearchParams` and `listPage` from `@mpfrontend/data-react/shared`.
2. Run `pnpm exec mpfrontend create shell --dry-run --json`, then without `--dry-run`. Move each app's locale
   registry, preference cookie and brand list into `packages/shell/src/config/app.ts` and its token values into
   `packages/shell/src/theme/theme.css`; a brand that only one app used becomes a named brand there. Two apps that
   disagree on a locale, a brand or a token value are a product decision to ask about, never one to pick.
3. Replace each app's `src/app/layout.tsx` and `src/app/global-error.tsx` with the template's, which render
   `<ProductDocument>`; move the navigation items into `src/config/navigation.ts`; remove the app's own providers,
   preference controls and `preferences` feature, and `src/app/components/` with its navigation item and message
   keys.
4. Reduce `src/app/globals.css` to imports and the app's `src/theme/theme.css` to an import of the shell's theme;
   reduce `src/theme/config.ts` and `src/config/app.ts` to re-exports of the shell's configuration.
5. Switch app tests to Vitest, Testing Library and jsdom as the template does; the app's test command becomes
   `pnpm exec vitest run`. Framework packages keep `node:test`.
6. Add `ftg: true` under `allowBuilds` and the `ftg` dependency (`github:sina-developer/FTG-CLI#v0.17.0`) and its
   peers to each app, copy the template's `ftg.config.ts`, `src/ftg/` and relay route, and mount `FtgRoot`. FTG-CLI
   is a private repository: ask the user to grant read access to every machine and CI runner; never embed a token.
7. Delete `ftg.config.json`, the generated read models and validators, their manifest and `.ftg-write.lock`, and
   replace the old generation and drift targets with `ftg-validate`. Rebuild each list feature with
   `ftg generate table` and each request form with `ftg generate form`, then limit them with `ftg access`.
8. Set the root `check` script to run lint, typecheck, test, build, ftg-validate and catalog-check, run
   `pnpm exec mpfrontend skills update`, a frozen install and `pnpm check`. Move logic that the view limits name
   out of `ui/` components into utils and hooks; never raise the limits.

If a gate fails, preserve diagnostics and restore only files owned by this upgrade when the user's
authorized rollback is unambiguous; never overwrite unrelated local work. Report old/new cohort,
changed files, exact evidence and known migration gaps.

No major upgrade, auth replacement, accepted design-baseline change, Git publication, package
publication or deployment is implied. Those require explicit decisions and authority.
