import type {Rule} from 'eslint';
import {isProjectSpecifier} from './local-imports.js';

type Located = {type: string; range: [number, number]; loc: {start: {line: number}; end: {line: number}}; source?: {value?: unknown}};

/**
 * The imports of a file come in two groups: packages first (`react`, `@mpfrontend/ui`, `node:fs`), then the
 * project's own files (`@/...`, `#src/...`). One blank line separates the groups and none splits a group. Blank lines
 * are fixed; a package import below a project import is reported for the author to move.
 */
const rule: Rule.RuleModule = {
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    docs: {description: "Group imports: packages, a blank line, then the project's own files"},
    schema: [],
    messages: {
      packageAfterProject: "Move the package import '{{source}}' above the project's own imports.",
      missingBlank: "Put exactly one blank line between the package imports and the project's own imports.",
      blankInGroup: 'Remove the blank line inside the group of {{group}} imports.',
    },
  },
  create(context) {
    const code = context.sourceCode;
    return {
      Program(program) {
        const imports = (program as unknown as {body: Located[]}).body.filter(node => node.type === 'ImportDeclaration');
        let seenProject = false;
        imports.forEach((node, index) => {
          const source = String(node.source?.value ?? '');
          const project = isProjectSpecifier(source);
          if (!project && seenProject) context.report({node: node as never, messageId: 'packageAfterProject', data: {source}});
          seenProject ||= project;
          const previous = imports[index - 1];
          if (!previous) return;
          const previousProject = isProjectSpecifier(String(previous.source?.value ?? ''));
          // A comment above an import belongs to it: the gap is measured to the comment.
          const comments = code.getCommentsBefore(node as never).filter(comment => comment.range![0] > previous.range[1]);
          const startLine = comments[0]?.loc?.start.line ?? node.loc.start.line;
          const blank = startLine - previous.loc.end.line - 1;
          const nextStart = comments[0]?.range?.[0] ?? node.range[0];
          if (previousProject === project && blank > 0) {
            context.report({
              node: node as never,
              messageId: 'blankInGroup',
              data: {group: project ? 'project' : 'package'},
              fix: fixer => fixer.replaceTextRange([previous.range[1], nextStart], '\n'),
            });
          } else if (!previousProject && project && blank !== 1) {
            // Exactly one blank line between the groups (a package import after a project import is reported above).
            context.report({node: node as never, messageId: 'missingBlank', fix: fixer => fixer.replaceTextRange([previous.range[1], nextStart], '\n\n')});
          }
        });
      },
    };
  },
};
export default rule;
