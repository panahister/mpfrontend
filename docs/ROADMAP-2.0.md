# Roadmap: MP Frontend 2.0

Dec 1, 2026

Two goals, one major release:

1. **FTG becomes the `ftg` package** from [sina-developer/FTG-CLI](https://github.com/sina-developer/FTG-CLI)
   (schema-driven forms, tables and permissions, generated from OpenAPI). MP Frontend's own generator, which
   also answered to `ftg`, is retired.
2. **The structure feedback from `my-product`** (Oct 25, 2026) is applied: six points, all accepted.

Both remove or move public API (a package, a CLI command, template files), so the cohort goes to **2.0.0**.

## Starting point

| Today (1.2.0) | Problem |
| --- | --- |
| `@mpfrontend/ftg-cli` ships two binaries, `mpfrontend` and `ftg`. `ftg generate/check` turns selected OpenAPI reads into read models and Ajv validators | The `ftg` name and the job now belong to FTG-CLI, which does far more (forms, tables, permissions, tests, preview) |
| `@mpfrontend/ftg-core` normalizes OpenAPI and declares list protocols | Only the retired generator and two types in `data-react` use it |
| `create feature --resource` writes a hand-rolled list feature over the generated reads; the app template's catalog example is one | FTG tables replace it: `ftg generate table` |
| FTG-CLI requires shadcn/ui, even with `ui.kit: "custom"` | An MP Frontend app draws with `@mpfrontend/ui` and lint forbids raw colours, so shadcn copies do not fit |

## Phase A: FTG-CLI 0.16.0 (in the FTG-CLI repository)

A project with its own UI kit can use ftg without shadcn. Backward compatible: nothing changes for `kit: "shadcn"`.

- `ftg init --kit custom --ui <module>` writes `ftg.config.ts` with `ui: { kit: "custom", importPath }` and an
  `ftg.ui.ts` that imports the kit from that module. No `components.json` check, no shadcn run.
- `ftg generate table`, `ftg create` and `ftg doctor` skip every shadcn step when the kit is `custom`.
  Table primitives missing from a custom `ftg.ui.ts` are reported, never installed.
- Tests, README, skill and CHANGELOG updated; tag `v0.16.0` so workspaces can pin it.

## Phase B: FTG in MP Frontend

| Step | Change |
| --- | --- |
| B1 | `@mpfrontend/ftg-cli` → `@mpfrontend/cli`. Binary `mpfrontend` only; `generate` and `check` removed. `ftg` is FTG-CLI's binary |
| B2 | `@mpfrontend/ftg-core` removed. The list types `data-react` uses (`ListProtocol`, `ListState`, `ListSort`) move into `data-react` |
| B3 | `@mpfrontend/ui` gets an **FTG kit**: `ftgKit`, every primitive of FTG's UI contract (form and table), native elements styled with MP tokens. It does not import ftg: the contract is structural, so the app's `ftg.ui.ts` checks it with `satisfies FtgUiContract` |
| B4 | Workspace (`mpfrontend init`): root dependency `ftg` pinned to `github:sina-developer/FTG-CLI#v0.16.0`, and pnpm allowed to build it |
| B5 | App template (`mpfrontend create app`): `ftg.config.ts` (kit `custom`, folders `src/features`, `src/entities`), `src/ftg/ftg.ui.ts` over `ftgKit`, API conventions, registry, messages, and an app FTG provider whose `request` goes through the app's server transfer route. Targets `ftg-validate` replaces `ftg-generate` / `generated-check` |
| B6 | `create feature --resource`, the `feature/list` templates, `ftg.config.json` and the catalog example are removed. The home route is a plain screen; forms and tables come from `ftg generate form|table` |

## Phase C: the structure feedback

| # | Ask | Change |
| --- | --- | --- |
| 1 | Package exports the whole document | `mpfrontend init` (and `mpfrontend create shell` for existing workspaces) generates `packages/shell`: `<ProductDocument>` renders `<html>`/`<body>`, the client providers, the frame and header, the preference controls and the product locale registry. An app's `layout.tsx` reads the cookie, picks its navigation items and renders `<ProductDocument>`; `global-error.tsx` uses the same document. The package is listed in `transpilePackages` |
| 2 | Global entry only imports | The base element rules move into an `@layer base` of `@mpfrontend/ui/styles.css`. `globals.css` holds imports only, and lint rejects any rule in the global entry |
| 3 | Logic leaves components | The rule (pure logic → `utils/` or `model/`, React logic → `hooks/`, components only render) goes into `FRONTEND-CONVENTIONS.md`, `ARCHITECTURE.md`, the `mpfrontend-implement-feature` skill and the workspace `AGENTS.md`, with the review checklist. Lint adds a complexity and a function-length limit for `ui/` files. Generated code follows the rule |
| 4 | Remove `/components` | The route, its navigation item and its message keys are no longer generated |
| 5 | One theme per product | The shell package owns `theme.css` and the brand list. An app's `theme.css` is an import of it and `config.ts` re-exports the brands. A workspace check fails when an app's theme file sets a token |
| 6 | Testing | Apps and the shell package test with **Vitest + Testing Library + happy-dom** (FTG's generated form and table tests are Vitest tests too). Framework packages keep `node:test`, which needs no DOM and no dependency; the architecture guide states which runner goes where |

## Phase D: release

- `CHANGELOG.md` 2.0.0, `docs/releases/2.0.0.md` with an upgrade guide from 1.x, README, CLI guide,
  architecture, getting started, implementation status and the AI procedures updated.
- API baseline and distribution checks updated for fifteen packages and the renamed CLI.
- `pnpm check` passes locally. Publication stays with the release workflow.

## Not in this release

- Publishing ftg to npm. It stays a private git dependency, so a workspace's machine and CI need read access
  to FTG-CLI. A public 2.0.0 depends on that decision before it can be released to everyone.
- Migrating existing 1.x catalog features to FTG tables automatically. The upgrade guide gives the steps.

## Status (Dec 1, 2026)

Phases A to D are applied in the working tree of this repository (not committed). FTG-CLI 0.16.0 is released:
commit `92b6a5c` on its `main`, tag `v0.16.0`.

Where the result differs from the plan above:

- **ftg is a dependency of each app**, not of the workspace root: generated code imports it from the app. A git
  package is built by pnpm only when `allowBuilds` names its exact commit, so `init` writes
  `"ftg@git+https://github.com/sina-developer/FTG-CLI.git#<commit of v0.16.0>": true` (`FTG_BUILD_APPROVAL` beside
  `FTG_PACKAGE` in `packages/nx-plugin/src/workspace.ts`; move both together).
- **jsdom, not happy-dom**, for apps and the shell: ftg's generated tests ask for jsdom.
- **FTG-CLI 0.16.0 also gained `entityImports: "entry"`**: generated forms and tables import the model from the
  entity's `index.ts`, which MP Frontend's public-entry lint requires. The app template sets it.
- **Lint globs resolve from each package's own `eslint.config.mjs`.** An app's `src/theme/**` only imports by
  default; the shell's configuration adds `productTheme()` for its own theme.
- **The API check accepts a new major that adds or removes a package** (`cohortChangeProblems` in
  `tools/distribution/api-report.mjs`); within a major the baseline still names exactly the cohort.
- `@mpfrontend/nx-plugin` now reads templates with LF line endings and imports Prettier by file URL, so generation
  also works from a Windows checkout.

### Verification

- A fresh workspace from the packed cohort and the ftg 0.16.0 archive: `mpfrontend init`, `create app`,
  `create feature`, `create route`, then `ftg generate table` and `ftg generate form` from a contract. Prettier
  check, lint, typecheck, test (shell 12, app 21, ftg's generated tests included), Next build, `ftg-validate` and
  `catalog-check` pass for the app and the shell.
- Installing `github:sina-developer/FTG-CLI#v0.16.0` with the generated `allowBuilds` key builds ftg and runs it.
- In this repository: lint, typecheck and build of all fifteen packages; `api-report.mjs check` against the published
  1.2.0 archives; the release cohort guard for 2.0.0; `verify-public-repository.mjs`.
- Tests of nx-plugin, ai-skills, cli, ui, data-react and workspace-config pass except failures that fail the same way
  on the 1.2.0 source on Windows (symlinks, backslash paths, `tar` and `--import` with `C:` paths). Run `pnpm check`
  on Linux or in CI for the complete evidence.

### Packed consumer check (ported)

`tools/distribution/consumer.mjs` now drives the 2.0 flow: `init` with the shell, `create app`, ftg generating a
table and two forms from a synthetic contract, the workspace gate, the served pages and generated routes, the
`/api/core` and transfer relays, lint and catalog negative controls (app theme token and view complexity included),
ftg drift refused and repaired with overrides kept, and a right-to-left-only product set in the shell registry. Its
app installs ftg from the git release; `--ftg-archive=<path>` uses a packed archive instead. Both workflows give git
read access to FTG-CLI from the `FTG_CLI_TOKEN` secret.

On Linux (WSL, Node 24.19.0, pnpm 11.25.0): the consumer check passes with the ftg 0.16.0 archive,
`pnpm check --skip-nx-cache` passes, and every negative control fails as expected. The consumer check has not run in
its git mode (no git access to FTG-CLI there).

### Not done

- The `FTG_CLI_TOKEN` secret must be created in the repository settings before CI and the release workflow can pass.
- Publication. ftg is a private git dependency: a public 2.0.0 needs ftg on a registry, or every consumer needs read
  access to FTG-CLI.
