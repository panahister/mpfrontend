// Writes the Figma coverage checklist for ftg: every primitive of ftg's UI contract, the variants and states a Figma
// component needs for it, the colour roles ftg's own markup uses, and which inputs and table parts use what.
// Facts come from ftg's source: the contract is read with the TypeScript compiler, usage is read from ftg's JSX.
//
//   node tools/design/figma-coverage.mjs [--ftg ../ftg] [--out docs/FIGMA-FTG-COVERAGE.md]
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argument = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index > 0 ? process.argv[index + 1] : fallback;
};
const ftg = resolve(repo, argument('--ftg', '../ftg'));
const out = resolve(repo, argument('--out', 'docs/FIGMA-FTG-COVERAGE.md'));
const contractFile = join(ftg, 'src/core/ui-contract.ts');
if (!existsSync(contractFile)) throw new Error('FTG_SOURCE_NOT_FOUND: ' + contractFile + ' (pass --ftg <FTG-CLI checkout>)');
const ts = createRequire(join(repo, 'package.json'))('typescript');
const ftgVersion = JSON.parse(readFileSync(join(ftg, 'package.json'), 'utf8')).version;

// ------------------------------------------------------------------------------------------- the contract's props
const probeFile = join(ftg, 'src/core/__figma_coverage__.ts');
const probe = `import type { ComponentType } from "react";
import type { FtgUiContract, FtgTableUiContract } from "./ui-contract";
type All = Required<FtgUiContract> & FtgTableUiContract;
type PropsOf<K extends keyof All> = All[K] extends ComponentType<infer P> ? P : never;
export declare const props: { [K in keyof All]: PropsOf<K> };
`;
const options = {
  strict: true,
  noEmit: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  target: ts.ScriptTarget.ES2022,
  typeRoots: [join(ftg, 'node_modules/@types')],
  skipLibCheck: true,
};
const host = ts.createCompilerHost(options);
const readOriginal = host.readFile.bind(host);
const existsOriginal = host.fileExists.bind(host);
const same = (a, b) => resolve(a).toLowerCase() === resolve(b).toLowerCase();
host.readFile = (file) => (same(file, probeFile) ? probe : readOriginal(file));
host.fileExists = (file) => same(file, probeFile) || existsOriginal(file);
const getSourceOriginal = host.getSourceFile.bind(host);
host.getSourceFile = (file, language, ...rest) =>
  same(file, probeFile) ? ts.createSourceFile(file, probe, language, true) : getSourceOriginal(file, language, ...rest);
const program = ts.createProgram([probeFile], options, host);
const checker = program.getTypeChecker();
const source = program.getSourceFile(probeFile);
const declaration = source.statements.find(ts.isVariableStatement).declarationList.declarations[0];
const all = checker.getTypeAtLocation(declaration.name);

/** One prop as a designer needs it: a Figma variant (named values), a state (on/off), content, or behaviour. */
function describe(symbol) {
  const name = symbol.getName();
  const type = checker.getNonNullableType(checker.getTypeOfSymbol(symbol));
  const parts = type.isUnion() ? type.types : [type];
  const literals = parts.filter((part) => part.isStringLiteral()).map((part) => part.value);
  const booleanish = parts.some((part) => part.flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral));
  const optional = (symbol.flags & ts.SymbolFlags.Optional) !== 0;
  let kind = 'content';
  if (/^on[A-Z]/.test(name)) kind = 'behaviour';
  else if (['children', 'className', 'style', 'id', 'htmlFor', 'asChild', 'colSpan', 'name', 'aria-describedby', 'aria-controls', 'aria-label', 'title', 'autoComplete', 'maxLength', 'min', 'max', 'rows', 'inputMode', 'aria-autocomplete', 'type'].includes(name)) kind = 'structure';
  else if (['role', 'aria-expanded'].includes(name)) kind = 'state';
  else if (literals.length && literals.length === parts.filter((part) => !(part.flags & ts.TypeFlags.BooleanLiteral)).length) kind = booleanish ? 'state' : 'variant';
  else if (booleanish) kind = 'state';
  return { name, kind, literals, booleanish, optional, text: checker.typeToString(type) };
}

const primitives = checker.getPropertiesOfType(all).map((symbol) => ({
  name: symbol.getName(),
  props: checker.getPropertiesOfType(checker.getTypeOfSymbol(symbol)).map(describe),
}));
const contractText = readFileSync(contractFile, 'utf8');
const tableList = contractText.match(/export const tablePrimitives = \[([\s\S]*?)\]/)[1];
const tableNames = new Set([...tableList.matchAll(/"([A-Za-z]+)"/g)].map((match) => match[1]));
const versionMatch = contractText.match(/UI_CONTRACT_VERSION = (\d+)/);

// ------------------------------------------------------------------------------------------------ ftg's own usage
function files(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : [];
  });
}
/** Where in ftg a file sits, in words a designer reads: an input type, a table part, the form. */
function area(file) {
  const path = relative(join(ftg, 'src'), file).split(sep);
  if (path[0] === 'widgets' && path.length > 2) return { group: 'input', name: path[1] };
  if (path[0] === 'widgets') return { group: 'input', name: 'shared input parts' };
  if (path[0] === 'table-features') return { group: 'table', name: path[1].replace(/\.tsx?$/, '') };
  if (path[0] === 'table' || path[0] === 'cells') return { group: 'table', name: path[0] === 'cells' ? 'cells' : 'table' };
  if (path[0] === 'form') return { group: 'form', name: 'form' };
  return undefined;
}
/** The text of a JSX opening tag from `<` to its `>` at brace depth 0. */
function openingTag(text, start) {
  let depth = 0;
  for (let index = start; index < text.length; index++) {
    const character = text[index];
    if (character === '{') depth++;
    else if (character === '}') depth--;
    else if (character === '>' && depth === 0) return text.slice(start, index + 1);
  }
  return text.slice(start);
}
const colourRoles = /(?<![\w-])(?:[a-z-]+:)*(?:bg|text|border|ring|fill|stroke|outline)-(background|foreground|primary-foreground|primary|secondary-foreground|secondary|muted-foreground|muted|accent-foreground|accent|popover-foreground|popover|card-foreground|card|destructive|border|input|ring)(?:\/\d+)?(?![\w-])/g;
const usage = new Map(); // primitive -> { areas:Set, values: Map<prop, Set> }
const inputs = new Map(); // input type -> { primitives:Set, colours:Set }
const tableParts = new Map();
const colourUse = new Map(); // role -> { count, areas:Set }
for (const file of files(join(ftg, 'src'))) {
  const where = area(file);
  if (!where) continue;
  const text = readFileSync(file, 'utf8');
  const label = where.group === 'input' ? where.name : where.group + ': ' + where.name;
  const bucket = where.group === 'input' ? inputs : where.group === 'table' ? tableParts : undefined;
  const entry = bucket && (bucket.get(where.name) ?? bucket.set(where.name, { primitives: new Set(), colours: new Set() }).get(where.name));
  // A reference through a variable (`const Badge = ui.Badge`) is use too; attributes are read from JSX tags only.
  for (const match of text.matchAll(/\bui\.([A-Z][A-Za-z]+)/g)) {
    const name = match[1];
    const record = usage.get(name) ?? usage.set(name, { areas: new Set(), values: new Map() }).get(name);
    record.areas.add(label);
    entry?.primitives.add(name);
    if (text[match.index - 1] !== '<') continue;
    const tag = openingTag(text, match.index);
    for (const attribute of tag.matchAll(/\s([a-zA-Z-]+)=(?:"([^"]*)"|\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\})/g)) {
      const values = attribute[2] !== undefined ? [attribute[2]] : [...attribute[3].matchAll(/"([^"]+)"/g)].map((value) => value[1]);
      if (!values.length) continue;
      const set = record.values.get(attribute[1]) ?? record.values.set(attribute[1], new Set()).get(attribute[1]);
      for (const value of values) set.add(value);
    }
  }
  if (where.group === 'input' && /from ["']\.\.\/shared["']/.test(text)) entry?.primitives.add('shared input parts');
  for (const match of text.matchAll(colourRoles)) {
    const role = match[1];
    const record = colourUse.get(role) ?? colourUse.set(role, { count: 0, areas: new Set() }).get(role);
    record.count++;
    record.areas.add(label);
    entry?.colours.add(role);
  }
}

// ---------------------------------------------------------------------------------------------- design guidance
// What the engines do with a primitive that its props do not say. Written by hand; keep it to what ftg relies on.
const notes = {
  Input: 'One-line text box used by most input types. Needs placeholder, filled, focus, invalid (red border plus the error line under the field), disabled. It also serves as the search box of lookups (`role="combobox"`, open list below) and keeps left-to-right text (`dir="ltr"`) for email, phone and URLs inside a right-to-left page.',
  Textarea: 'Multi-line text. Same states as Input; height grows with `rows`.',
  Button: 'Every action of forms and tables: submit, cancel, add line, row actions, paging, toolbar. Design each variant in every size, with hover, pressed, focus and disabled. `size="icon"` is a square icon-only button and must take an accessible name.',
  Label: 'The field label above each input. Also used for required marks and the label of grouped inputs.',
  Switch: 'On/off input. Needs on, off, focus, disabled, invalid.',
  Select: 'Closed dropdown (SelectTrigger with SelectValue) and its open list (SelectContent of SelectItem). Needs placeholder, chosen, open, disabled item, invalid trigger, and a long list that scrolls.',
  SelectTrigger: 'The closed box of a select. Same states as Input; shows a chevron.',
  SelectValue: 'The text in the closed box: the placeholder, or the chosen label (a tree select shows the full path).',
  SelectContent: 'The open list: surface, border, shadow, scrolling.',
  SelectItem: 'One option: normal, highlighted (keyboard or hover), chosen (check mark), disabled.',
  RadioGroup: 'A short list of choices, one chosen. Vertical and horizontal.',
  RadioGroupItem: 'One radio: off, on, focus, disabled, invalid.',
  Tabs: 'Sections of a long form. Needs the tab row and the panel.',
  TabsList: 'The row of tabs.',
  TabsTrigger: 'One tab: normal, selected, focus, and a tab whose section has errors (ftg adds a count).',
  TabsContent: 'The panel of one tab.',
  Table: 'The table frame: header, rows, horizontal scroll on narrow screens.',
  TableHeader: 'The header row group.',
  TableBody: 'The body row group.',
  TableRow: 'One row: normal, hover, selected (`data-state="selected"`), the expanded detail row, and the empty and loading rows.',
  TableHead: 'One header cell: plain, sortable (none, ascending, descending arrows), resizable edge, pinned column.',
  TableCell: 'One cell: text, number (end aligned), badge, link, actions; also a full-width cell for empty and error messages.',
  Checkbox: 'Row selection and the select-all box: off, on, indeterminate (some rows chosen), focus, disabled.',
  DropdownMenu: 'Row actions, column chooser, toolbar menus.',
  DropdownMenuTrigger: 'The button that opens a menu (usually an icon Button).',
  DropdownMenuContent: 'The open menu: surface, border, shadow; aligned to start, centre or end of its trigger.',
  DropdownMenuItem: 'One action: normal, highlighted, disabled, and destructive (delete) in red.',
  DropdownMenuCheckboxItem: 'An on/off entry, used by the column chooser: checked, unchecked, highlighted.',
  DropdownMenuLabel: 'A heading inside a menu.',
  DropdownMenuSeparator: 'A divider line between menu groups.',
  Badge: 'Status and enum values in cells, counts, chips. Every variant.',
  Skeleton: 'Loading placeholder for rows and cells: one bar, any width; usually a soft pulse.',
  Dialog: 'Confirmations (delete), record pickers, row editing and detail views.',
  DialogContent: 'The dialog surface over a dimmed page; scrolls inside when long; full width on a phone.',
  DialogHeader: 'Title and description block.',
  DialogTitle: 'Dialog title.',
  DialogDescription: 'Secondary text under the title.',
  DialogFooter: 'The action row: primary and secondary buttons, end aligned, stacked on a phone.',
};
// What ftg calls each colour role, what it is used for, and the MP token that should carry it.
const roleMeaning = {
  'muted-foreground': ['Secondary text: hints, helper text, empty states, counts, placeholders ftg draws', '--mp-foreground-secondary'],
  muted: ['Quiet surfaces: hover rows, chips, the header band of line items', '--mp-surface-subtle'],
  destructive: ['Errors: error text, invalid outlines, destructive actions', '--mp-status-error'],
  ring: ['Focus ring of controls ftg draws itself', '--mp-focus-ring'],
  background: ['The page or control background behind ftg-drawn parts', '--mp-surface-panel'],
  foreground: ['Main text in ftg-drawn parts', '--mp-foreground-primary'],
  accent: ['Highlighted item in lists ftg draws (calendar day, suggestion)', '--mp-action-secondaryhover'],
  'accent-foreground': ['Text on the highlighted item', '--mp-foreground-primary'],
  primary: ['Chosen item, filled stars, active step', '--mp-action-primary'],
  'primary-foreground': ['Text on a primary surface', '--mp-on-primary'],
  popover: ['Floating panels ftg draws (calendar, suggestions)', '--mp-surface-panel'],
  'popover-foreground': ['Text in floating panels', '--mp-foreground-primary'],
  secondary: ['Secondary surfaces (chips)', '--mp-action-secondary'],
  'secondary-foreground': ['Text on secondary surfaces', '--mp-foreground-primary'],
  card: ['Card surfaces (repeater items)', '--mp-surface-panel'],
  'card-foreground': ['Text on cards', '--mp-foreground-primary'],
  border: ['Borders ftg draws', '--mp-border-default'],
  input: ['Input borders ftg draws', '--mp-border-default'],
};

// The roles MP Frontend maps today, read from the UI package's Tailwind entry.
const uiTailwind = readFileSync(join(repo, 'packages/ui/src/tailwind.css'), 'utf8');
const mapped = new Map(
  [...uiTailwind.matchAll(/--color-([a-z-]+):\s*var\((--mp-[a-z0-9-]+)\)/g)].map((match) => [match[1], match[2]]),
);

// ----------------------------------------------------------------------------------------------------- the page
const list = (values) =>
  [...values]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => (value.includes(' ') ? value : '`' + value + '`'))
    .join(', ');
const lines = [];
const push = (...items) => lines.push(...items);
push(
  '# Figma coverage for ftg',
  '',
  `Generated by \`node tools/design/figma-coverage.mjs\` from ftg ${ftgVersion} (UI contract version ${versionMatch?.[1] ?? '?'}). Do not edit by hand:`,
  'run the script again when ftg is upgraded, and review what changed.',
  '',
  'ftg draws every form and table with the primitives below, imported once in `src/ftg/ftg.ui.ts` from',
  '`@mpfrontend/ui/ftg`. When the Figma library has a component for each, with the variants and states listed here, every',
  'generated form and table can follow the design. Use it as the brief for the design team and as the acceptance list',
  'for the kit.',
  '',
  '## How to read it',
  '',
  '- **One Figma component set per primitive**, named as in the table (`Button`, `SelectItem`, …), so Code Connect and',
  '  reviews can match it to the code by name.',
  '- **Variants** are Figma variant properties. Use the prop name and the values exactly as written (`variant=outline`,',
  '  `size=sm`). Values in **bold** are used by ftg today; the others are allowed by the contract and should exist too.',
  '- **States** are on/off conditions (disabled, invalid, checked). Design each one, also combined with focus.',
  '- **Behaviour** lists what the component reports back; the designer shows the result (open, chosen), not the event.',
  '- **Used by** names the inputs and table parts that draw with it, to find real examples in `ftg preview --inputs`.',
  '- Every item also needs **light and dark**, every **brand** of the product, and a **phone** width where it changes.',
  '',
  '## 1. Colour roles (do this first)',
  '',
  'Some parts ftg draws itself, without a kit component: the calendar of date inputs, chips, the lists of transfer',
  'lists, rating stars, helper and error text. They use these colour roles (shadcn names) as Tailwind classes. Figma',
  'needs a variable for each, and the app must map each role to an MP token.',
  '',
  '`@mpfrontend/ui/tailwind.css` maps each role to the MP token below (an inline Tailwind theme, so it follows',
  '`data-brand` and `data-mode`). A role marked **unmapped** compiles to nothing in an app: map it there first.',
  '',
  '| Role | Uses in ftg | What it is for | MP token | Figma variable |',
  '| --- | ---: | --- | --- | --- |',
);
for (const [role, record] of [...colourUse].sort((a, b) => b[1].count - a[1].count)) {
  const [meaning] = roleMeaning[role] ?? [''];
  const token = mapped.get(role);
  push(`| \`${role}\` | ${record.count} | ${meaning} | ${token ? '`' + token + '`' : '**unmapped**'} | [ ] |`);
}
push('', 'Token values themselves come from Figma Variables: one mode per brand and per light/dark, exported to each brand\'s', 'block of `--mp-*` variables in `theme.css`.', '');

const section = (title, intro, names) => {
  push(`## ${title}`, '', intro, '');
  for (const primitive of primitives.filter((item) => names.has(item.name))) {
    const used = usage.get(primitive.name);
    push(`### ${primitive.name}`, '', notes[primitive.name] ?? '', '');
    const variants = primitive.props.filter((prop) => prop.kind === 'variant');
    const states = primitive.props.filter((prop) => prop.kind === 'state');
    const content = primitive.props.filter((prop) => prop.kind === 'content');
    const behaviour = primitive.props.filter((prop) => prop.kind === 'behaviour');
    for (const prop of variants) {
      const seen = used?.values.get(prop.name) ?? new Set();
      const values = prop.literals.map((value) => (seen.has(value) ? `**${value}**` : value)).join(' / ');
      push(`- [ ] Variant \`${prop.name}\`: ${values}`);
    }
    for (const prop of states) {
      const extra = prop.literals.length ? ' (also `' + prop.literals.join('`, `') + '`)' : '';
      push(`- [ ] State \`${prop.name}\`${extra}`);
    }
    for (const prop of content) {
      // Scanned values are design facts only for the row kinds; elsewhere they are code (message keys, types).
      const rows = prop.name === 'data-state';
      const seen = rows ? used?.values.get(prop.name) : undefined;
      push(`- [ ] ${rows ? 'Row kinds' : 'Content'} \`${prop.name}\`${seen?.size ? ': ' + list(seen) : ''}`);
    }
    if (primitive.props.some((prop) => prop.name === 'children')) push('- [ ] Content: its children (text, icons or other primitives)');
    if (behaviour.length) push(`- Behaviour: ${behaviour.map((prop) => '`' + prop.name + '`').join(', ')}`);
    push(`- Used by: ${used ? list(used.areas) : 'not drawn by ftg today (required by the contract)'}`, '');
  }
};
const formNames = new Set(primitives.map((item) => item.name).filter((name) => !tableNames.has(name)));
section('2. Form primitives (always required)', 'Every app that uses ftg forms needs these.', formNames);
section('3. Table primitives (required once the app has a table)', 'Added to `ftg.ui.ts` by the first `ftg generate table`.', tableNames);

push(
  '## 4. Input types and what they are made of',
  '',
  'Each input type is assembled from the primitives above. "Draws itself" lists the colour roles of parts the input',
  'draws without a kit component: those parts need a Figma frame of their own (the calendar of `date`, the chips of',
  '`multi-select`). A product that wants a different look for one input registers its own widget under the same name',
  'in `src/ftg/registry` instead.',
  '',
  '| Input type | Primitives | Draws itself (colour roles) | Figma frame |',
  '| --- | --- | --- | --- |',
);
for (const [name, entry] of [...inputs].sort((a, b) => a[0].localeCompare(b[0])))
  push(`| \`${name}\` | ${entry.primitives.size ? list(entry.primitives) : 'none (native element)'} | ${entry.colours.size ? list(entry.colours) : ''} | [ ] |`);
push('', '## 5. Table parts', '', '| Part | Primitives | Draws itself (colour roles) | Figma frame |', '| --- | --- | --- | --- |');
// A table part that draws nothing (types, metadata, behaviour) is code, not design.
for (const [name, entry] of [...tableParts].sort((a, b) => a[0].localeCompare(b[0])).filter(([, part]) => part.primitives.size || part.colours.size))
  push(`| ${name} | ${entry.primitives.size ? list(entry.primitives) : ''} | ${entry.colours.size ? list(entry.colours) : ''} | [ ] |`);
push(
  '',
  '## 6. Screen states every form and table shows',
  '',
  'Not components, but frames the design must cover, because ftg draws them on every screen:',
  '',
  '- [ ] **Loading:** skeleton rows in a table; a form waiting for its record.',
  '- [ ] **Empty:** a table with no rows, and with no rows for the current search or filters.',
  '- [ ] **Error:** a table or form whose request failed, with a retry action.',
  '- [ ] **Denied:** a protected form or table the person may not use (ftg shows the denied fallback or nothing).',
  '- [ ] **Field errors:** the error line under a field, a server error on a field, an error summary on submit, and a',
  '  tab or section that holds errors.',
  '- [ ] **Saving:** a submit button that is busy, and a form that cannot be sent twice.',
  '- [ ] **Long content:** long labels, long values in cells, many columns (horizontal scroll), many options.',
  '- [ ] **Right to left:** the same frames mirrored, for when the product adds a right-to-left language.',
  '',
  '## Checking the result',
  '',
  '- `ftg preview --inputs` shows every input type, live, with the app\'s kit and theme: compare it with the Figma frames.',
  '- `ftg preview <form-or-table>` shows one generated screen with sample data.',
  '- `ftg.ui.ts` ends with `satisfies FtgUiContract`: a kit component that drifts from the props above fails',
  '  type-checking in the app.',
  '',
);
writeFileSync(out, lines.join('\n'));
console.log(JSON.stringify({ out: relative(repo, out), ftg: ftgVersion, primitives: primitives.length, inputs: inputs.size, tableParts: tableParts.size, colourRoles: colourUse.size }));
