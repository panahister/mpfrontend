import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const tailwind = await readFile(new URL('../src/tailwind.css', import.meta.url), 'utf8');
const tokens = await readFile(new URL('../../tokens/src/styles.css', import.meta.url), 'utf8');

/**
 * The colour roles ftg's own markup uses as Tailwind classes (`text-muted-foreground`, `bg-popover`, …), in the shadcn
 * names ftg speaks. Without a theme entry Tailwind writes no rule for the class, and the part ftg draws itself has no
 * colour. `docs/FIGMA-FTG-COVERAGE.md` lists where each is used.
 */
const roles = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'border',
  'input',
  'ring',
];

const theme = /@theme inline\s*\{([^}]*)\}/.exec(tailwind)?.[1] ?? '';
const mapping = new Map([...theme.matchAll(/--color-([a-z-]+):\s*var\((--mp-[a-z0-9-]+)\)/g)].map((match) => [match[1], match[2]]));

test('every colour role ftg draws with is mapped to an MP token', () => {
  assert.ok(theme, 'the Tailwind entry of the UI package declares an inline theme');
  assert.deepEqual(roles.filter((role) => !mapping.has(role)), []);
});

test('each role points at a token the token package defines, so brands and modes carry through', () => {
  const missing = [...mapping].filter(([, token]) => !tokens.includes(token + ':'));

  assert.deepEqual(missing, []);
});

test('the theme is inline, so a role reads the token where it is used and follows data-brand and data-mode', () => {
  assert.match(tailwind, /@theme inline/);
  assert.doesNotMatch(theme, /#[0-9a-f]{3,8}\b/i, 'roles hold token references, never colour values');
});
