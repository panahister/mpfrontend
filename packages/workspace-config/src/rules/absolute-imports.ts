import type {Rule} from 'eslint';
import {posix, sep} from 'node:path';
import {prefixOf, resolveLocal, sourceRootOf} from './local-imports.js';

type Node = {type: string; source?: {type: string; value?: unknown; range?: [number, number]} | null; [key: string]: unknown};

const MOCKERS = new Set(['vi', 'jest']);

/**
 * A file under `src/` imports the project's own files by absolute path: `@/...` in an app, `#src/...` in a package.
 * A relative import (`./x`, `../x`) is reported and fixed. Files outside `src/` (configuration) are not checked.
 */
const rule: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    docs: {description: "Import the project's own files by absolute path (@/... in an app, #src/... in a package)"},
    schema: [],
    messages: {
      relativeImport: "'{{source}}' is a relative import; import it by its absolute path '{{absolute}}'.",
    },
  },
  create(context) {
    const filename = context.filename.split(sep).join('/');
    const root = sourceRootOf(filename);
    if (!root) return {};
    const prefix = prefixOf(root);
    const check = (literal: Node['source']) => {
      const source = literal?.value;
      if (typeof source !== 'string' || !source.startsWith('.') || !literal?.range) return;
      const target = resolveLocal(filename, source)!;
      const inside = posix.relative(root, target);
      // An import that leaves `src/` has no absolute form; it is not this rule's to judge.
      if (inside.startsWith('..')) return;
      const absolute = prefix + inside.replace(/\.js$/, '');
      const range = literal.range;
      context.report({
        node: literal as never,
        messageId: 'relativeImport',
        data: {source, absolute},
        fix: fixer => fixer.replaceTextRange(range, context.sourceCode.text[range[0]] + absolute + context.sourceCode.text[range[0]]),
      });
    };
    return {
      ImportDeclaration(node) { check((node as unknown as Node).source); },
      ExportNamedDeclaration(node) { check((node as unknown as Node).source); },
      ExportAllDeclaration(node) { check((node as unknown as Node).source); },
      ImportExpression(node) {
        const source = (node as unknown as Node).source;
        if (source?.type === 'Literal') check(source);
      },
      // `vi.mock('./x')` names a module the same way an import does.
      CallExpression(node) {
        const call = node as unknown as {callee: {type: string; object?: {type: string; name?: string}; property?: {name?: string}}; arguments: Node['source'][]};
        if (call.callee.type !== 'MemberExpression' || call.callee.object?.type !== 'Identifier' || !MOCKERS.has(call.callee.object.name ?? '')) return;
        if (!['mock', 'doMock', 'unmock', 'importActual'].includes(call.callee.property?.name ?? '')) return;
        const first = call.arguments[0];
        if (first?.type === 'Literal') check(first);
      },
    };
  },
};
export default rule;
