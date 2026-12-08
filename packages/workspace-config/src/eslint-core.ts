import type {ESLint, Linter} from 'eslint';
import css from '@eslint/css';
import stylistic from '@stylistic/eslint-plugin';
import nx from '@nx/eslint-plugin';
import tseslint from 'typescript-eslint';
import noHandwrittenCss from './rules/no-handwritten-css.js';
import noRawColor from './rules/no-raw-color.js';
import publicEntry from './rules/public-entry.js';
import noLiteralText from './rules/no-literal-text.js';
import logicalProperties,{type PhysicalAllowance} from './rules/logical-properties.js';
import absoluteImports from './rules/absolute-imports.js';
import importGroups from './rules/import-groups.js';

export {globalEntryAtRules,importAtRules} from './rules/no-handwritten-css.js';
export {visibleTextAttributes} from './rules/no-literal-text.js';
export {APP_PREFIX, PACKAGE_PREFIX} from './rules/local-imports.js';
export type {PhysicalAllowance} from './rules/logical-properties.js';

/** One constraint of `@nx/enforce-module-boundaries`, keyed by the project tags the generators write. */
export type DepConstraint = Readonly<{
  sourceTag: string;
  onlyDependOnLibsWithTags?: readonly string[];
  notDependOnLibsWithTags?: readonly string[];
}>;

/**
 * Boundaries over the tags that `mpfrontend create app` and the package generator write:
 * `type:app` or `type:package`, `scope:<app>` or `scope:shared`, and a `runtime:*` tag.
 * An app never depends on another app; a shared package never depends on an app.
 */
export const defaultDepConstraints: readonly DepConstraint[] = [
  {sourceTag: 'type:app', onlyDependOnLibsWithTags: ['type:package']},
  {sourceTag: 'type:package', onlyDependOnLibsWithTags: ['type:package']},
  {sourceTag: 'scope:shared', onlyDependOnLibsWithTags: ['scope:shared']},
  {sourceTag: 'runtime:universal', onlyDependOnLibsWithTags: ['runtime:universal']},
  {sourceTag: 'runtime:client', notDependOnLibsWithTags: ['runtime:server']},
  {sourceTag: 'runtime:server', notDependOnLibsWithTags: ['runtime:client']},
];

/**
 * Token and theme files: the only files that may hold raw colour values and token CSS. Since 2.0.0 the product theme
 * lives once, in the shell package; every other `src/theme/` only imports it (`defaultAppThemeFiles`). ESLint reads
 * globs from the configuration file that applies, so the shell's own `eslint.config.mjs` adds `productTheme()` for
 * the lint of the package itself; the shell path here covers a lint from the workspace root.
 */
export const defaultThemeFiles: readonly string[] = ['**/packages/shell/src/theme/**', '**/themes/**'];
/** An app's theme files: an import of the product theme and a re-export of its brands, never a token value. */
export const defaultAppThemeFiles: readonly string[] = ['**/src/theme/**'];
/** The product theme of the shell package, seen from its own configuration file: token values and CSS are allowed. */
export function productTheme(files: readonly string[] = ['src/theme/**']): Linter.Config {
  return {name: 'mpfrontend/product-theme', files: [...files], rules: {'mpfrontend/no-raw-color': 'off', 'mpfrontend/no-handwritten-css': 'off'}};
}
/** The one global style entry of an app: imports only (2.0.0). */
export const defaultGlobalStyleEntries: readonly string[] = ['**/src/app/globals.css'];
/**
 * The view files of a feature, an app or a package: they render props and emit events. Logic that can leave them
 * goes to `utils/` (plain logic) or `hooks/` (logic that needs React); these limits catch what stays behind.
 */
export const defaultViewFiles: readonly string[] = ['**/src/**/ui/**/*.{ts,tsx}'];
/** The limits of a view file: decisions per function and lines per function. */
export const VIEW_LIMITS = Object.freeze({complexity: 8, maxLinesPerFunction: 80});
/** Build output, dependencies and generated contracts are never linted by hand-written rules. */
export const defaultIgnores: readonly string[] = [
  '**/node_modules/**', '**/dist/**', '**/.next/**', '**/.nx/**', '**/runtime-assets/**', '**/coverage/**',
  '**/generated/**', '**/*.gen.ts', '**/next-env.d.ts',
];

export const codeFiles: readonly string[] = ['**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}'];

/**
 * The blank lines of a code file (2.0.0), fixed by `eslint --fix`: after a directive (`'use client'`) and after the
 * imports, before a `return`, after a group of declarations, around every multi-line statement and between
 * top-level declarations. Prettier sets everything else (indentation, line width, quotes).
 */
export const spacingRules: readonly Readonly<Record<string, unknown>>[] = [
  {blankLine: 'always', prev: 'directive', next: '*'},
  {blankLine: 'any', prev: 'directive', next: 'directive'},
  {blankLine: 'always', prev: 'import', next: '*'},
  {blankLine: 'any', prev: 'import', next: 'import'},
  {blankLine: 'always', prev: '*', next: 'return'},
  {blankLine: 'always', prev: ['const', 'let', 'var'], next: '*'},
  {blankLine: 'any', prev: ['const', 'let', 'var'], next: ['const', 'let', 'var']},
  {blankLine: 'always', prev: '*', next: ['multiline-block-like', 'multiline-expression', 'multiline-const', 'multiline-let', 'multiline-export']},
  {blankLine: 'always', prev: ['multiline-block-like', 'multiline-expression', 'multiline-const', 'multiline-let', 'multiline-export'], next: '*'},
  {blankLine: 'always', prev: '*', next: ['function', 'class', 'interface', 'type', 'export']},
  {blankLine: 'always', prev: ['function', 'class', 'interface', 'type'], next: '*'},
  {blankLine: 'any', prev: 'export', next: 'export'},
];
export const styleFiles: readonly string[] = ['**/*.css'];

export type WorkspaceConfigOptions = Readonly<{
  /** Replaces the default constraints; spread `defaultDepConstraints` to extend them. */
  depConstraints?: readonly DepConstraint[];
  /** Replaces the default theme and token file globs. */
  themeFiles?: readonly string[];
  /** Replaces the default globs of an app's theme files, which may only import the product theme. */
  appThemeFiles?: readonly string[];
  /** Replaces the default globs of view files, which get the complexity and function length limits. */
  viewFiles?: readonly string[];
  /** Replaces the default global style entry globs. */
  globalStyleEntries?: readonly string[];
  /** Added to the default ignores. */
  ignores?: readonly string[];
  /** Names of translator functions whose results must not be joined to other text; default `t`. */
  translators?: readonly string[];
  /** The documented allowlist of literal strings that are not user-visible text, as regular expressions. */
  allowedText?: readonly string[];
  /**
   * Physical left or right values that are allowed, each with its reason: a utility (`left-1/2`), a CSS
   * property (`margin-left`) or an inline style key (`marginLeft`). Empty by default.
   */
  allowedPhysical?: readonly PhysicalAllowance[];
}>;

/** The MP Frontend rules, for consumers that compose their own configuration. */
export const plugin: ESLint.Plugin = {
  meta: {name: '@mpfrontend/workspace-config'},
  rules: {'no-raw-color': noRawColor, 'no-handwritten-css': noHandwrittenCss, 'public-entry': publicEntry, 'no-literal-text': noLiteralText,
    'logical-properties': logicalProperties, 'absolute-imports': absoluteImports, 'import-groups': importGroups},
};

/**
 * The shared ESLint flat configuration of an MP Frontend workspace. A workspace exports it from its root
 * `eslint.config.mjs`; an app or a package spreads the root array and appends only its own additions.
 */
export function workspaceConfig(options: WorkspaceConfigOptions = {}): Linter.Config[] {
  const themeFiles = [...(options.themeFiles ?? defaultThemeFiles)];
  const globalStyleEntries = [...(options.globalStyleEntries ?? defaultGlobalStyleEntries)];
  const appThemeFiles = [...(options.appThemeFiles ?? defaultAppThemeFiles)];
  const viewFiles = [...(options.viewFiles ?? defaultViewFiles)];
  const physical = ['error', {allow: (options.allowedPhysical ?? []).map(entry => ({...entry}))}] as Linter.RuleEntry;
  const typescript = (tseslint.configs.recommended as unknown as Linter.Config[])
    .map(config => ({...config, files: config.files ?? [...codeFiles]}));
  return [
    {name: 'mpfrontend/ignores', ignores: [...defaultIgnores, ...(options.ignores ?? [])]},
    ...typescript,
    {
      name: 'mpfrontend/code',
      files: [...codeFiles],
      plugins: {'@nx': nx as unknown as ESLint.Plugin, mpfrontend: plugin, '@stylistic': stylistic as unknown as ESLint.Plugin},
      rules: {
        '@nx/enforce-module-boundaries': ['error', {
          enforceBuildableLibDependency: true,
          allow: [],
          depConstraints: (options.depConstraints ?? defaultDepConstraints).map(constraint => ({...constraint})),
        }],
        '@typescript-eslint/no-explicit-any': 'error',
        // A leading underscore marks a parameter that a framework passes but the code does not read.
        '@typescript-eslint/no-unused-vars': ['error', {argsIgnorePattern: '^_'}],
        'mpfrontend/no-raw-color': 'error',
        'mpfrontend/no-handwritten-css': ['error', {inlineStyle: 'custom-properties'}],
        'mpfrontend/public-entry': 'error',
        'mpfrontend/no-literal-text': ['error', {translators: [...(options.translators ?? ['t'])], allow: [...(options.allowedText ?? [])]}],
        'mpfrontend/logical-properties': physical,
        // Imports by absolute path (@/... in an app, #src/... in a package), packages first, then the project's own.
        'mpfrontend/absolute-imports': 'error',
        'mpfrontend/import-groups': 'error',
        '@stylistic/padding-line-between-statements': ['error', ...spacingRules.map(entry => ({...entry}))],
      },
    },
    {
      // A view renders and emits events: calculations, parsing and multi-step handlers belong in utils/ or hooks/.
      name: 'mpfrontend/views',
      files: viewFiles,
      ignores: ['**/*.test.{ts,tsx}'],
      rules: {
        complexity: ['error', VIEW_LIMITS.complexity],
        'max-lines-per-function': ['error', {max: VIEW_LIMITS.maxLinesPerFunction, skipBlankLines: true, skipComments: true}],
      },
    },
    {
      // Configuration files are tooling glue: an app configuration imports the workspace configuration.
      name: 'mpfrontend/configuration-files',
      files: ['**/*.config.{js,mjs,cjs,ts,mts}'],
      rules: {'@nx/enforce-module-boundaries': 'off'},
    },
    {
      name: 'mpfrontend/styles',
      files: [...styleFiles],
      language: 'css/css',
      languageOptions: {tolerant: true},
      plugins: {css: css as unknown as ESLint.Plugin, mpfrontend: plugin},
      rules: {
        'mpfrontend/no-raw-color': 'error',
        'mpfrontend/no-handwritten-css': ['error', {css: 'forbid'}],
        'mpfrontend/logical-properties': physical,
      },
    },
    {
      name: 'mpfrontend/global-style-entry',
      files: globalStyleEntries,
      rules: {'mpfrontend/no-handwritten-css': ['error', {css: 'imports-only'}]},
    },
    {
      name: 'mpfrontend/app-theme',
      files: appThemeFiles,
      rules: {'mpfrontend/no-handwritten-css': ['error', {css: 'imports-only'}]},
    },
    {
      name: 'mpfrontend/theme-layer',
      files: themeFiles,
      rules: {'mpfrontend/no-raw-color': 'off', 'mpfrontend/no-handwritten-css': 'off'},
    },
  ];
}

export default workspaceConfig;
