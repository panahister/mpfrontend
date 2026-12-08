import {existsSync, readFileSync} from 'node:fs';
import {dirname, posix, resolve, sep} from 'node:path';

/** An app imports its own source as `@/...` (tsconfig `paths`); a package as `#src/...` (package.json `imports`). */
export const APP_PREFIX = '@/';
export const PACKAGE_PREFIX = '#src/';

const toPosix = (path: string) => path.split(sep).join('/');

/** The nearest `src` folder that holds the file, as a POSIX path, or undefined outside one. */
export function sourceRootOf(filename: string): string | undefined {
  const parts = toPosix(filename).split('/');
  for (let index = parts.length - 2; index >= 0; index--) if (parts[index] === 'src') return parts.slice(0, index + 1).join('/');
  return undefined;
}

const prefixes = new Map<string, string>();
/**
 * The absolute import prefix of the project that owns `sourceRoot`: `#src/` when its package.json maps `#src/*`
 * (a workspace package), otherwise `@/` (an app).
 */
export function prefixOf(sourceRoot: string): string {
  const known = prefixes.get(sourceRoot);
  if (known) return known;
  let prefix = APP_PREFIX;
  const manifest = posix.join(posix.dirname(sourceRoot), 'package.json');
  try {
    if (existsSync(manifest)) {
      const imports = (JSON.parse(readFileSync(manifest, 'utf8')) as {imports?: Record<string, unknown>}).imports;
      if (imports && Object.hasOwn(imports, PACKAGE_PREFIX + '*')) prefix = PACKAGE_PREFIX;
    }
  } catch {
    // An unreadable manifest is reported by the tools that read it; the app prefix stays.
  }
  prefixes.set(sourceRoot, prefix);
  return prefix;
}

/** Whether a specifier is a project import (relative or by the project's own prefix) rather than a package. */
export function isProjectSpecifier(source: string): boolean {
  return source.startsWith('.') || source.startsWith(APP_PREFIX) || source.startsWith('#');
}

/**
 * The file or folder a project import points at, as a POSIX path without extension handling: relative imports from
 * the importing file, `@/x` and `#src/x` from its `src` folder. Undefined for a package import.
 */
export function resolveLocal(filename: string, source: string): string | undefined {
  if (source.startsWith('.')) {
    const file = toPosix(filename);
    // A POSIX path stays POSIX on Windows too; a Windows path is resolved by the platform.
    return file.startsWith('/') ? posix.resolve(posix.dirname(file), source) : posix.normalize(toPosix(resolve(dirname(filename), source)));
  }
  const root = sourceRootOf(filename);
  if (!root) return undefined;
  for (const prefix of [APP_PREFIX, PACKAGE_PREFIX]) if (source.startsWith(prefix)) return posix.join(root, source.slice(prefix.length));
  return undefined;
}
