# @mpfrontend/ui

Part of [MP Frontend](https://github.com/panahister/mpfrontend), released to the public npm registry as one cohort: every `@mpfrontend`
package at the same exact version. Runtime: client. Install it through a workspace that `mpfrontend init`
created, which pins the cohort and binds the scope to the registry in `.npmrc`. [Versioning](https://github.com/panahister/mpfrontend#versioning)
states the compatibility policy and [Implementation status](https://github.com/panahister/mpfrontend/blob/main/docs/IMPLEMENTATION-STATUS.md) the
evidence.

Import `@mpfrontend/ui/tailwind.css` from the consumer's Tailwind v4 entry so its compiler scans the
published JavaScript for structural utility classes. It also maps the colour roles ftg's own
markup uses (`muted-foreground`, `destructive`, `popover`, `accent`, `ring` and the rest of the shadcn names) to MP
tokens in an inline Tailwind theme, so the parts ftg draws itself (helper and error text, pop-up lists, chips) follow
the brand and the mode. Import `@mpfrontend/ui/styles.css` for semantic
token-driven state and color rules. Product values, icons, typography and DLS composition remain in the
consumer adapter/theme. The application frame (skip link, header, navigation, page frame) is the separate
package `@mpfrontend/app-layout`.

## Base element rules

`@mpfrontend/ui/styles.css` starts with an `@layer base` that holds the rules every app shares: `box-sizing:
border-box` on every element, the `body` margin, background, colour and font family from tokens, links that
inherit their colour, form controls that inherit the font, and the `:focus-visible` outline in the focus ring
colour. Before 2.0.0 each app copied them into its own `globals.css`; an app's global entry now holds imports only.
The rules sit in the base layer, so a component rule or a utility class always wins over them.

## FTG kit: `@mpfrontend/ui/ftg`

The entry `@mpfrontend/ui/ftg` holds every primitive of the UI contract of `ftg` ([FTG-CLI](https://github.com/sina-developer/FTG-CLI)),
for forms and for tables: `Input`, `Textarea`, `Button`, `Label`, `Switch`, `Checkbox`, `Select` with
`SelectTrigger`, `SelectValue`, `SelectContent` and `SelectItem`, `RadioGroup` and `RadioGroupItem`, `Tabs` with
`TabsList`, `TabsTrigger` and `TabsContent`, `Table` with `TableHeader`, `TableBody`, `TableRow`, `TableHead` and
`TableCell`, `DropdownMenu` with `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`,
`DropdownMenuCheckboxItem`, `DropdownMenuLabel` and `DropdownMenuSeparator`, `Badge`, `Skeleton`, and `Dialog` with
`DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription` and `DialogFooter`.

They are native elements styled with MP tokens (`.mp-ftg-*` rules of `styles.css`): `Select` is a native select,
`DialogContent` a modal native dialog whose Escape asks the owner to close it, `Switch` a button with
`role="switch"`. The keyboard works as the WAI-ARIA patterns describe: arrows move between tabs (the reading
direction decides which arrow is next) and Home and End jump to the ends; in a menu, arrows move between items,
and Escape or a click outside closes it and returns focus to the trigger. Every text comes from ftg or the app.

The module does not import ftg. The contract is structural: the props are the props ftg's engines pass, and an
app proves the fit in its `src/ftg/ftg.ui.ts`, which imports the primitives from `@mpfrontend/ui/ftg` and checks
the object with `satisfies FtgUiContract`; a missing primitive or an incompatible prop fails type checking there.
The app's `ftg.config.ts` names the kit (`ui: { kit: 'custom', importPath: '@mpfrontend/ui/ftg' }`), so ftg never
runs the shadcn CLI. `mpfrontend create app` writes both files.

## Dialog and one-time code

`Dialog` is a modal dialog on the native `dialog` element: `aria-modal`, labelled by its `title` and described
by its `description`, Escape and the browser's cancel call `onClose`, a focus guard keeps Tab and Shift+Tab
inside it, and focus returns to the element that opened it. Every text is a prop (`closeLabel` names the
close button), and it uses logical properties only.

`OneTimeCodeField` accepts digits only, up to a configured `length` (4 to 10, 6 by default), with
`autocomplete="one-time-code"` and a numeric keyboard; a pasted code keeps its digits and drops spaces,
dashes and other characters, and a decimal digit of any script becomes its ASCII digit (`codeDigits`). It
has an error state and never logs or stores the value.

`ConfirmWithCode` confirms a sensitive action in a `Dialog`: `onConfirm(code, signal)` sends the code to
the server through the BFF (a same-origin request with the CSRF token and an idempotency key), the browser
never checks the code, and the code is cleared on close and on failure and never written to browser
storage, a URL or a log. DOM behaviour (keyboard, focus, names, clearing) is tested with happy-dom 21.0.4,
a test-only dependency chosen because the tests need focus and keyboard events without a browser.

## Tree

`Tree` is a controlled tree view on the WAI-ARIA tree pattern; with `columns` it is a tree table
(`treegrid`). The consumer owns `expanded` (`onExpandedChange`) and the per-node `states`, a set it defines,
with `stateLabels` for their visible text. Arrows move, open and close (the horizontal arrows swap in a
right-to-left context), Home and End jump, and Enter and Space call `onActivate`, where the consumer's own
rule decides what changes; `descendantIds(node)` helps a rule over the current children. The component has
no access decision and no inheritance between states, and never changes the nodes it receives. Rows are
virtualized at a fixed `rowHeight` inside a `height` viewport: ten thousand nodes render only the rows in
view, and the focused row stays rendered. Each item carries `aria-level`, `aria-setsize`, `aria-posinset`
and `aria-expanded`, and its accessible name includes its state label.


## Field access in tables and forms

`ResourceTable` and `ResourceForm` take `access`, a reader of `@mpfrontend/access-core` (from `useAccess()` of
`@mpfrontend/access-react`). A column whose field may not be viewed is removed with its header. A form field that
may not be viewed is not rendered, with its label, `helpers` text and `errors` text, and leaves validation and the
submitted values; a field that may not be edited is disabled; a save passes `onSubmit` only the changed fields that
may be edited, compared with `original` (`dirtyPatch`), and a changed field that may not be edited throws
`FORBIDDEN_FIELD` instead of being sent. With `access`, `ResourceForm` requires `original`, in its type and at run time
(`RESOURCE_FORM_ORIGINAL_REQUIRED`): without it every shown field would count as changed and be sent. A form for a new
record passes an empty `original`. Without `access` both components behave as before. A hidden field is a
presentation; the server still refuses a field the person may not write.

## Paging, sorting and filtering

`ResourceTable` takes `control`, a declared `mode` with controlled `page`, `size`, `sort` and `filters` and their
change events, with the visible text of its controls from the consumer's catalog. In `server` mode it shows the rows
the server returned and never sorts, filters or pages them itself; in `client` mode it filters, sorts and pages the
rows it is given. The mode is never switched by the data. Sortable headers carry `aria-sort`; filters submit
together; the pagination is a labelled navigation. A sort or a filter on a column the person may not view is
ignored. `useTableUrlState` of `@mpfrontend/data-react` binds the controlled values to the URL. Without `control`,
the table renders exactly as before.
