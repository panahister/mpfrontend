# @mpfrontend/workspace-config

Part of [MP Frontend](https://github.com/panahister/mpfrontend), released to the public npm registry as one cohort under one version.
Runtime: tooling. The shared quality profile of a consumer workspace: one
ESLint flat configuration, one Prettier profile and the TypeScript presets that every generated app and
package extends. It is versioned with the rest of the MP Frontend cohort, so a workspace upgrades its
rules by upgrading the cohort, never by copying configuration.

## What a workspace gets

`mpfrontend init` writes a root `eslint.config.mjs` and `prettier.config.mjs` that re-export this
profile, and `mpfrontend create app` writes an app `eslint.config.mjs` that spreads the root array and
a `tsconfig.json` that extends `@mpfrontend/workspace-config/tsconfig/next.json`. An app or a package adds
only its own additions after the shared part.

| Export | Contents |
|---|---|
| `@mpfrontend/workspace-config/eslint` | `workspaceConfig(options)`, `defaultDepConstraints`, `defaultThemeFiles`, `defaultAppThemeFiles`, `defaultGlobalStyleEntries`, `defaultViewFiles`, `defaultIgnores`, `VIEW_LIMITS`, `spacingRules`, `APP_PREFIX`, `PACKAGE_PREFIX` and the `plugin` with the rules below |
| `@mpfrontend/workspace-config/prettier` | The formatter profile: print width 100, single quotes, trailing commas, LF line endings |
| `@mpfrontend/workspace-config/tsconfig/base.json` | Strict TypeScript options shared by every project |
| `@mpfrontend/workspace-config/tsconfig/next.json` | The base plus the Next.js application options |
| `@mpfrontend/workspace-config/tsconfig/library.json` | The base plus the options of a shared package |

## Rules

| Rule | Fails on |
|---|---|
| `@nx/enforce-module-boundaries` | An import that crosses the tag constraints: an app importing another app, a shared package importing an app, a universal project importing a runtime-specific one |
| `mpfrontend/no-raw-color` | Hex values, `rgb()`, `rgba()`, `hsl()`, `hsla()` (and the other colour functions) and named colours in TS, TSX and CSS; Tailwind palette utilities such as `text-red-500`; Tailwind arbitrary colour values such as `bg-[#123456]` |
| `mpfrontend/no-handwritten-css` | Any CSS file outside the theme layer; any rule in a file of imports (an app's global entry and an app's theme files, mode `imports-only`), and any at-rule there other than `@import`, `@source`, `@reference`, `@plugin`, `@config` and `@charset`; inline `style` objects other than CSS custom properties; `<style>` elements |
| `complexity`, `max-lines-per-function` (block `mpfrontend/views`) | A function in a view file (`ui/` folders, tests excepted) with a complexity above `VIEW_LIMITS.complexity` (8) or more than `VIEW_LIMITS.maxLinesPerFunction` (80) lines, blank lines and comments not counted |
| `mpfrontend/logical-properties` | Physical left and right in TS, TSX and CSS: utilities such as `ml-2`, `pr-4`, `left-0`, `border-l`, `rounded-tr-md`, `text-right` and `float-left` (also behind variants), inline style keys such as `marginLeft`, CSS properties such as `margin-left`, `right` and `border-top-left-radius`, and `left` or `right` for `text-align`, `float` and `clear`. Logical forms (`ms-*`, `pe-*`, `start-*`, `border-s`, `text-end`, `margin-inline-start`) pass |
| `mpfrontend/absolute-imports` | A relative import (`./x`, `../x`, also in `export … from`, `import()` and `vi.mock()`) in a file under `src/`. The fix writes the absolute path: `@/…` in an app, `#src/…` in a package whose package.json maps `#src/*`. Files outside `src/` (configuration) are not checked |
| `mpfrontend/import-groups` | Imports out of their two groups: packages first (`react`, `@mpfrontend/ui`, `node:fs`), then the project's own (`@/…`, `#src/…`), with exactly one blank line between the groups and none inside one. Blank lines are fixed; a package import below a project import is reported to move |
| `@stylistic/padding-line-between-statements` (`spacingRules`) | A missing blank line after a directive (`'use client'`) or the imports, before a `return`, after a group of declarations, around a multi-line statement, or between top-level declarations. Fixed by `eslint --fix` |
| `@typescript-eslint/no-explicit-any` | `any` in hand-written code |

CSS variables such as `var(--mp-surface-panel)`, `currentColor`, `transparent` and Tailwind arbitrary
values that are not colours (`w-[42rem]`, `grid-cols-[1fr_2fr]`) stay allowed. Generated contracts
(`**/generated/**`, `*.gen.ts`) and build output are not linted as hand-written code; their generator owns them.

## Styles and themes

Since 2.0.0 a product has one theme. The product theme lives in the workspace's shell package, and the theme layer
(`defaultThemeFiles`, `['**/packages/shell/src/theme/**', '**/themes/**']`) is the only place where raw colours and
token CSS are allowed. Two kinds of files hold imports only (mode `imports-only` of `mpfrontend/no-handwritten-css`):

- the global style entry of an app (`defaultGlobalStyleEntries`, `['**/src/app/globals.css']`, block
  `mpfrontend/global-style-entry`), which imports Tailwind, the framework styles and the app theme; the base element
  rules come from `@mpfrontend/ui/styles.css`;
- the theme files of an app (`defaultAppThemeFiles`, `['**/apps/*/src/theme/**']`, block `mpfrontend/app-theme`),
  which import the product theme of the shell and re-export its brands. A token value there fails.

The mode `global-entry`, which allowed base element rules in the global entry, remains in the rule's schema for a
workspace that configures it; no default uses it.

## Views

A component renders props and emits events; plain logic belongs in `utils/` or `model/` and React logic in
`hooks/`. The block `mpfrontend/views` catches what stays behind in the view files (`defaultViewFiles`,
`['**/src/**/ui/**/*.{ts,tsx}']`, test files excepted): ESLint's `complexity` at `VIEW_LIMITS.complexity` (8) and
`max-lines-per-function` at `VIEW_LIMITS.maxLinesPerFunction` (80, blank lines and comments not counted).

## Configuration

The allowed paths are options, not edits to the profile:

```js
import {defaultDepConstraints, workspaceConfig} from '@mpfrontend/workspace-config/eslint';

export default [
  ...workspaceConfig({
    themeFiles: ['**/packages/shell/src/theme/**', '**/themes/**'],
    appThemeFiles: ['**/apps/*/src/theme/**'],
    globalStyleEntries: ['**/src/app/globals.css'],
    viewFiles: ['**/src/**/ui/**/*.{ts,tsx}'],
    depConstraints: [
      ...defaultDepConstraints,
      {sourceTag: 'scope:billing', onlyDependOnLibsWithTags: ['scope:billing', 'scope:shared']},
    ],
    allowedPhysical: [
      {value: 'left-1/2', reason: 'Centred with -translate-x-1/2, which does not depend on the direction'},
    ],
  }),
];
```

Each glob option replaces its default; the globs above are the defaults. `allowedPhysical` lists the physical values a workspace keeps, each with the reason it does not depend on
the text direction; an entry without a reason of at least ten characters is a configuration error. It is
empty by default, and the sources and templates of MP Frontend need no entry (a test lints them all).

The tags come from the generators: an app carries `type:app`, `scope:<app>` and `runtime:mixed`; a shared
package carries `type:package`, `scope:shared` and a `runtime:*` tag. A rule can be extended or switched
off by a later configuration object in the consumer, as with any flat configuration; this package never
weakens the rules of the MP Frontend repository itself.

## Limits

The colour rule reads string literals, template literals, style objects, SVG colour attributes and CSS
values. A colour computed at run time from numbers is not detected. A string such as `'#add'` outside a
reference attribute (`href`, `id`, `htmlFor`) is read as a colour; disable the rule for that line with a
reason. Module boundaries need the Nx project graph, so they run through the workspace `lint` targets.

## Text

`mpfrontend/no-literal-text` fails on literal user-visible text in JSX (text children, string children and
the attributes `alt`, `title`, `placeholder`, `aria-label`, `label`, `helper`, `caption` and the other
visible-text attributes), and on a translated message joined to other text or a value by `+`, a template
literal or adjacent JSX text and expressions. Text comes from catalog messages with named parameters. The
documented allowlist for strings that are not user-visible text is the `allowedText` option of
`workspaceConfig` (regular expressions); strings without letters, such as a separator, are always allowed.
The translator names default to `t` (`translators` option).
