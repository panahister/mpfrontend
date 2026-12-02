# @mpfrontend/cli

Part of [MP Frontend](https://github.com/panahister/mpfrontend), released to the public npm registry as one cohort: every `@mpfrontend`
package at the same exact version. Runtime: tooling. Install it through a workspace that `mpfrontend init`
created, which pins the cohort and binds the scope to the registry in `.npmrc`. [Versioning](https://github.com/panahister/mpfrontend#versioning)
states the compatibility policy and [Implementation status](https://github.com/panahister/mpfrontend/blob/main/docs/IMPLEMENTATION-STATUS.md) the
evidence.

This package installs one executable, `mpfrontend`. Until 1.2.0 it was `@mpfrontend/ftg-cli`, which also installed
`ftg` with the commands `ftg generate` and `ftg check` (read models, standalone Ajv validators, `ftg.config.json`,
a generation manifest and a `.ftg-write.lock` marker). 2.0.0 removed them. Forms, tables and their permissions come
from `ftg`, the CLI of the separate package [FTG-CLI](https://github.com/sina-developer/FTG-CLI), which every
generated app pins as `github:sina-developer/FTG-CLI#v0.16.0`; see
[Forms and tables](https://github.com/panahister/mpfrontend/blob/main/docs/CLI-GUIDE.md#forms-and-tables-ftg).

## Repository commands

```sh
mpfrontend init --name my-product --directory ./my-product --design-source none --dry-run --json
mpfrontend init --name my-product --directory ./my-product --design-source existing --json
mpfrontend design attach --directory ./my-product --source existing --binding design.binding.json --json
mpfrontend design status --directory ./my-product --json
mpfrontend create shell --dry-run --json
mpfrontend create app --name customer --directory ./my-product/apps/customer --dry-run
mpfrontend create feature --app apps/customer --name order-review --dry-run --json
mpfrontend create route --app apps/customer --path order-review --feature order-review --json
mpfrontend create package --name formatting --runtime universal --json
mpfrontend catalog check --app apps/customer --json
mpfrontend skills list --json
mpfrontend skills install --directory ./my-product --for both --profile base --dry-run --json
mpfrontend skills check --directory ./my-product --json
```

The [CLI guide](https://github.com/panahister/mpfrontend/blob/main/docs/CLI-GUIDE.md) describes every command: what it does, when to run it, what it
writes and what it refuses.

`init` creates a neutral pinned Nx/pnpm workspace in a **new** directory; an existing directory or symlink
is refused. It writes the product shell `packages/shell`, which owns the document, providers, preference controls,
locales, brands and theme of every app, and allows pnpm to build `ftg`. It does not install dependencies, run Git,
access/modify Figma, deploy, publish or configure protected runtime authority. The generated README describes the
sequence; a scaffold/build is not production acceptance. The packages come from the public npm registry; without
registry access, a workspace installs the archives of a release through pnpm overrides, as the
[release guide](https://github.com/panahister/mpfrontend/blob/main/docs/RELEASE-GUIDE.md#the-offline-path) describes. The `ftg` dependency
of each app comes from a private git repository, so installing needs read access to FTG-CLI.

`create shell` writes `packages/shell` into a workspace created before 2.0.0 and refuses a workspace that already
has one. `create app` refuses a workspace without it. `create feature` writes screen features only; the
`--resource` option and list features were removed in 2.0.0, and a list is an ftg table (`ftg generate table`).

Design-source selection is an explicit workspace contract:

- `none` is a fully usable code-first workspace and may attach a source later.
- `existing` is a consumer-owned private or product DLS. Attachment validates only the local binding;
  the source, normalized exports, mappings, assets and distribution rights remain in the consumer.

The MVP does not publish, require or offer a Figma Community DLS. A product without a DLS can remain
code-first with `none`; a product with any approved existing Figma/DLS uses `existing`.

Initialization records `disabled` or `pending` state in `.mpfrontend/design-source.json`; it never
captures or writes Figma. `design attach` changes only that root contract, is dry-run capable,
exclusive and idempotent for the exact same attachment, and refuses source changes once attached.
`design status` revalidates an attached consumer binding. It does not import or accept a design
baseline. See [the design contract](https://github.com/panahister/mpfrontend/blob/main/packages/cli/DESIGN-SYNC.md).

All eighteen approved finite source procedures are available. Actual agent behavioral acceptance remains
separate. Skill ownership and repository concurrency rules are described in @mpfrontend/ai-skills, not hidden by
placeholders.

The executable reports its own packaged version (`mpfrontend --version`). Fresh packed-consumer validation checks
it, thirty-six installed Codex/Claude procedure files, real client bundling, frozen installation and preservation
controls. Advisory upload is separate: `tools/distribution/consumer.mjs` does not run online audit unless explicitly
given `--online-audit`. Without it the report says `dependencyAudit: not-run`, never passed. Get authorization for
metadata upload to the registry's advisory service before selecting that option.

The CLI provides source `attach`/`status` plus the seven lifecycle `design` commands against a
finite normalized local export:
[reviewed export lifecycle and evidence contract](https://github.com/panahister/mpfrontend/blob/main/packages/cli/DESIGN-SYNC.md). Base skills install twenty-eight
files; the combined design profile installs thirty-six. An import never changes baseline, a generated
component registry is not React implementation, and acceptance verifies reviewed artifact identities
rather than executing or judging the reported tests. Actual reference design/visual acceptance remains
separate. No Figma write, automatic watcher, deployment or registry action is performed.
