# Frontend engineering conventions

This document is the default decision contract for product developers, reviewers, and coding agents that
use MP Frontend. It answers two recurring questions:

1. where a change belongs; and
2. how an API-backed feature moves from contract to verified product behavior.

These are defaults, not permission to invent a missing product decision. Record an approved exception in
the consumer repository before implementing it.

## The placement decision

```mermaid
flowchart TD
  CHANGE[New frontend change] --> GENERATED{Generated from an approved contract?}
  GENERATED -->|Yes| GEN[Generated output<br/>Never edit by hand]
  GENERATED -->|No| SURFACES{Used by which product surfaces?}
  SURFACES -->|Customer only| CUSTOMER[Customer feature]
  SURFACES -->|Admin or operations only| ADMIN[Admin feature]
  SURFACES -->|Two surfaces in one product| SHARED[Product-shared package]
  SURFACES -->|Only maps product design semantics| DLS[DLS adapter]
  SHARED --> NEUTRAL{Domain-neutral and proven by another product?}
  DLS --> NEUTRAL
  NEUTRAL -->|No| PRODUCT[Keep it in the product]
  NEUTRAL -->|Yes, with a stable public contract| FOUNDATION[Propose it to MP Frontend foundation]
```

| Destination | Put it here when | Never put here |
|---|---|---|
| Product shell (`packages/shell`) | The document, providers, header, preference controls, locales, brands or theme that every app of the product shares | A screen, a workflow, an app's navigation items, business state |
| Customer application | The route, copy, workflow, state, or composition exists only for an end-customer journey | Admin policy, reusable foundation behavior, provider credentials |
| Admin application | The behavior exists only for an operator, manager, courier, support, or governance journey | Customer presentation, cross-product primitives |
| Product-shared package | At least two product surfaces use the same product concept and the shared API is smaller than the duplicated implementation | A single caller, route composition, framework candidates, unrelated helpers |
| DLS adapter | Product tokens, typography, assets, direction, or component semantics are mapped onto foundation primitives | API calls, authorization policy, workflows, business state |
| BFF or presentation server | Session, token, trusted upstream, response validation, or server-only composition crosses a trust boundary | Visual state, browser-owned interaction, business authority |
| Generated output | The captured contract and its generator (ftg, or the design lifecycle) own the file | Handwritten fixes that the generator would lose, product copy, credentials |
| MP Frontend foundation | The capability is domain-neutral, has a stable contract, and is demonstrated by at least two independent product shapes or an explicit platform requirement | Product vocabulary, brand, routes, roles, endpoint choices, one-product convenience |

The default is to keep a capability in the product. Promotion into foundation is a compatibility and
maintenance commitment, not a refactoring shortcut.

## Separation of concerns

Use four collaborating parts for an API-backed feature. A small feature may keep them in one feature
folder, but it must preserve the responsibilities.

| Part | Owns | Must not own |
|---|---|---|
| View | Rendering, accessibility semantics, local input state, and emitting user intent | Fetching, token access, response parsing, authorization decisions, business invariants |
| Feature model or controller | Workflow state, use-case orchestration, optimistic presentation, and mapping technical outcomes to product states | Provider credentials, raw transport policy, reusable visual primitives |
| Contract boundary | The captured contract, the models, forms and tables that ftg generates from it, and a small handwritten adapter | Product copy, navigation, component state |
| Server adapter | Session lookup, CSRF/idempotency forwarding, trusted upstream selection, timeouts, and response validation | UI behavior or pretending that frontend visibility is backend authorization |

### Logic leaves components

This rule holds for every team, in every app and package, from the first line of a new feature. A React
component renders props and emits events. Any logic that can be extracted is extracted: plain logic to a util,
logic that needs React to a custom hook.

| Kind of logic | Examples | Goes to |
|---|---|---|
| Pure logic, no React | Parsing, validation, calculation, formatting, mapping data for display, building URLs | A function in `utils/` (or `model/` when it is a domain rule) |
| Logic that needs React | State, effects, data fetching, URL state, subscriptions, event handling with more than one step | A custom hook in `hooks/` |
| What may stay in the component | Choosing what to render, mapping a list to elements, passing props and handlers through | The component |

Why it matters:

- **Testing.** A util or a hook has its own unit test; logic left in a component is logic left untested.
- **Reuse.** The same logic is written once, not copied between features.
- **Reading.** A component shows its markup and its states, not its calculations.

While writing or reviewing a component, check:

- Does this line compute, parse, validate or format something? Move it to a util.
- Does it hold state, run an effect or fetch data? Move it to a custom hook.
- Would I want a unit test for it? Then it does not belong in the component.
- Does another component have the same logic? Share it: `src/utils/`, `src/hooks/`, or a package when two apps
  need it.

Some logic has a destination because of trust, not size:

| Question | Destination |
|---|---|
| Does it parse or validate an external payload? | The contract boundary, preferably generated |
| Does it touch a token, trusted URL, cookie, or service credential? | A server-only adapter or BFF |
| Does it coordinate more than one request or state transition? | A hook over a feature model or use-case function |
| Is it only visual behavior with no product vocabulary? | A foundation primitive only after the promotion test above |

Lint enforces what it can. The block `mpfrontend/views` of `@mpfrontend/workspace-config` applies to every file in
a `ui/` folder (`**/src/**/ui/**`, tests excepted): a function may have a complexity of at most 8 and at most 80
lines. Code that MP Frontend and ftg generate follows the same rule.

For example, a route parameter is parsed by a util with its own test, and the screen only uses it:

```ts
// utils/parse-position.ts
export function parsePosition(value: string | undefined): number | undefined {
  return value !== undefined && /^\d+$/.test(value) ? Number(value) : undefined;
}

// ui/order-detail-screen.tsx
const position = parsePosition((await params)?.position);
if (position === undefined) notFound();
```

### Preferred shape

```tsx
function OrderActions({order, onCancel}: Props) {
  const canCancel = cancellationPresentation(order.status);
  return canCancel.visible
    ? <Button disabled={canCancel.disabled} onClick={() => onCancel(order.id)}>Cancel order</Button>
    : null;
}
```

The view renders product state and emits intent. A feature controller performs the request, validates the
response, refreshes dependent reads, and maps expected failures to localized feedback. The backend still
owns the real cancellation rule and authorization.

Avoid a component that reads provider tokens, constructs an internal service URL, calls `fetch`, accepts
any successful JSON shape, decides whether the actor is authorized, and renders the result. That combines
five owners and makes both security and testing ambiguous.

## Workspace and feature layout

The generators write this layout; the [CLI guide](CLI-GUIDE.md) lists what each one writes and refuses.

```text
packages/shell/                the product shell: document, providers, preferences, locales, brands, theme
apps/<app>/
├── docs/                      overview.md, api-contracts.md; business-rules.md and adr/ when needed
├── .env.example               variable names only, never values
├── ftg.config.ts              where ftg writes forms, tables and models; the UI kit @mpfrontend/ui/ftg
└── src/
    ├── app/                   thin routes, the root layout and route handlers; one route per screen
    ├── features/<feature>/    one user workflow
    │   ├── index.ts           the public entry; code outside the feature imports only this
    │   ├── ui/                views: render state, emit intent
    │   ├── model/             types, validation, constants and workflow rules
    │   ├── hooks/             feature-specific React state and orchestration
    │   ├── api/               feature requests and persistence
    │   └── utils/             small pure helpers used only by this feature
    ├── entities/<entity>/     types and rules shared by the features of one entity, with an index.ts
    ├── ftg/                   ftg wiring only: ftg.ui.ts, provider, request, permissions, conventions, registry, labels
    ├── api/server/            the hand-written server boundary
    ├── config/                typed, validated configuration and the app's navigation
    └── theme/                 an import of the shell's theme and a re-export of its brands
packages/<name>/               code that two apps need: tags, a public entry and the quality targets
```

- `mpfrontend create feature` writes a screen feature. `ftg generate form` and `ftg generate table` write a form
  or a table into the feature that owns it. `mpfrontend create route` writes one thin page per screen.
  `mpfrontend create package` writes a shared package. The MP Frontend commands are also Nx generators of
  `@mpfrontend/nx-plugin`.
- An app's `src/app/layout.tsx` renders `<ProductDocument>` of the shell with the app's preferences, navigation and
  access snapshot. The app never writes `<html>`, `<body>`, providers or the header itself.
- Every screen is a route that can be linked and refreshed. Tabs and detail views are child routes or URL
  state; a page number or a search lives in the URL, not in component state.
- The lint rule `mpfrontend/public-entry` refuses an import into another feature's or entity's folders.
- Code that two apps need is a shared package with `type:package` and `scope:shared` tags; copying it
  between apps is never the answer. Lint refuses an import from one app into another.
- Tests sit beside the code they test (`*.test.ts`, `*.test.tsx`); app-level integration tests go in
  `src/tests/`.

## Tests

| Where | Runner | Why |
|---|---|---|
| Apps and the shell package of a workspace | Vitest 5, Testing Library and jsdom; the `test` target runs `pnpm exec vitest run` | A component is tested by what a person does: clicks, typing, focus and URL state need a DOM. ftg writes its generated form and table tests with Vitest too |
| Framework packages of MP Frontend | `node:test` through `tsx` | They hold logic and server code; the built-in runner needs no DOM and no dependency |

- Query the rendered output by role, label and text, as a person finds it; do not match markup with regular
  expressions.
- Test a util or a hook directly. A component test covers what the component renders and the events it emits.
- A test of server code in an app (a route handler, a server boundary) starts with `// @vitest-environment node`.

## Text and catalogs

Every user-visible text is a catalog message. An app keeps its app-wide catalog set in
`src/i18n/messages/<locale>.ts`, and each feature its own set in `model/messages/<locale>.ts`; the default
locale's catalog defines the keys and, through its literal types, the parameters of each message, and every
other locale has the same keys. Messages use ICU MessageFormat with named parameters, so each locale
places the values; never join a translated message to other text or a value. `pnpm check` runs
`catalog-check`, which fails on a key missing in a locale, a key that no code uses, a key that code uses
and the base does not define, and a parameter that differs between locales, and lint fails on literal text in JSX. Free text that users wrote is shown as it
is, never translated.

MP Frontend ships English only, and no other language belongs in it. A product adds its own locales, left
to right or right to left, in its own repository: it registers each one with its direction in the app's
registry, which the shell owns (`packages/shell/src/config/app.ts`) and every app re-exports from
`src/config/app.ts`, and adds a `messages/<code>.ts` catalog to every set of every app and of the shell (and an ftg
label catalog in `src/ftg/labels/`); it may also make its own locale the default and only locale. The document's `lang` and `dir` follow the registry, and layout
uses logical properties (start and end), never left and right.

## State, effects, and data access

- Derive values during render when they follow from props or state; do not synchronize derived values with
  an effect. This follows React's guidance in *You Might Not Need an Effect*.
- Keep state at the lowest common owner of the views that coordinate it. Do not create a global store to
  avoid passing a small, stable feature value.
- Use an effect only to synchronize with an external system. Event-driven work belongs in the event path,
  not in an effect that watches a flag.
- Keep server data authoritative. Optimistic UI is a reversible presentation choice and must reconcile
  with a validated server result.
- Never infer authorization from a hidden control. The server decides; capability-driven UI only explains
  and presents that decision.
- Preserve cancellation through every asynchronous layer and place explicit time bounds at network
  boundaries.
- Treat external data as `unknown` until the generated or approved handwritten boundary validates it.

### Server data in client components

A client component reads and writes server data through `@mpfrontend/data-react`, over TanStack Query; the app
owns its `QueryClient`, and `QueryScope` sits inside the `AccessProvider`. There is no other client store of server
data, and no global client store.

- **Keys.** `useScopedQuery` keys every read by its scope (the context reference and revision of the access
  snapshot in use), its operation and its parameters. Without a valid snapshot a read does not run.
- **A change of scope.** When the context or the revision changes, in-flight reads are aborted, the data of the old
  scope and every unscoped entry are removed from the cache, and a late answer is dropped (`AuthorityFence`). Data
  read for one person, context or revision never shows under another.
- **Reads** go through the app's own routes (`src/app/api/...`) or the BFF, never to a backend directly, and pass the
  `AbortSignal` on.
- **Writes.** `useScopedMutation` invalidates the reads it names in the current scope after it succeeds. A write is
  never retried automatically, after a refusal or any other failure.

### URL state

Paging, sorting and filtering of a list are URL state, so a link or a refresh restores the screen and back and
forward move through it. `listUrlState` of `@mpfrontend/data-react/shared` defines typed keys (`page`, `size`,
`sort` and one per declared filter) with defaults and limits, over nuqs parsers. The server reads them for the first
render (`read`) the same way the browser does (`useTableUrlState`); an invalid value falls back to its default, and a
sort or a filter on a column the person may not view is dropped and removed from the URL on load, when a valid
snapshot says so; a closed or expired snapshot says nothing and leaves the URL as it was linked. Each change is a
new history entry, and a new size, sort or filter starts at the first page. The scope, a token and a secret never
enter the URL. A declared filter does: its value is in the URL the person sees and, as the backend's parameter, in the
query of the request, so a filter on personal data (an identifier of a person) is not declared. No list read that
carries a filter in a request body is shipped.

### Backend paging, sorting and filtering

How each backend operation pages, sorts and filters (its parameter names and encodings, and where the answer holds
the rows and the total) is declared as data: a `ListProtocol` of `@mpfrontend/data-react/shared` in the entity of the
resource (it was in `@mpfrontend/ftg-core` before 2.0.0). A test runs `checkListProtocol` against the captured contract, which refuses a parameter the operation does
not declare, a type or limit it does not accept and a required parameter that is not sent; `listSearchParams` sends
only the declared parameters. `ResourceTable` takes a declared `mode`: `server` shows the rows the server returned and
never sorts, filters or pages them itself; `client` does all three over the rows it is given. There is no automatic
switch between them. A table that `ftg generate table` writes carries its own paging, sorting and filtering from the
contract; `ListProtocol` and `ResourceTable` remain for a list a product writes by hand.

### Preferences, rendering and headers

- **Read the visitor's preferences through one helper.** On the server, `requestPreferences()` and
  `requestLocale()` of `src/i18n/server.ts`; in the browser, `browserPreferences()` of the shell. Do not parse the
  preference cookie anywhere else.
- **Routes render per request.** Reading the cookie makes a route dynamic; that is the price of a first paint in the
  visitor's language and theme. A page that must be static does not call the helper.
- **Security headers live in `next.config.mjs`.** Add an origin to the Content Security Policy only when the browser
  itself must reach it; the BFF is reached through the app's relay routes.

## Access in the UI

The consumer's server decides what each person may see and do. It resolves its own rules (for example, a menu
entry closed until granted, or the elements of a granted page open unless denied) into an explicit snapshot: a
context reference, a revision, an expiry, capabilities and field access. The snapshot reaches the browser through
the BFF, and the UI shows menus, pages, actions and fields from it only. The browser decides no rule and never reads
a role name or a token claim.

- **One page manifest per app.** `definePageManifest` of `@mpfrontend/access-core` lists every route once: the
  capability its page needs, the capability of its menu entry, its elements (an element's own stable id is its
  capability key unless it names another) and the field keys its components read, plus the navigation groups.
  Ids are stable strings, defined once. A test runs `assertPageManifest(manifest, {routes: await appRoutes('src/app'),
  ids})`, which fails on a duplicate id, an id the app uses that the manifest does not register, and a route with
  no manifest entry.
- **Load on the server, once per request.** A server component reads the snapshot with `createAccessLoader` of
  `@mpfrontend/access-react/server`, which validates it (shape, revision, expiry, context reference, known keys)
  and refuses a malformed, expired or mismatched one. It passes `clientSnapshot(result, pageKeys(manifest, page))`
  to an `AccessProvider`: the page's part only, never identity or token data. The server entry cannot enter a
  browser bundle.
- **Present from the provider.** `AccessGuard`, `AccessLink`, `useCapability`, `useFieldState`, `useNavigation`,
  and the `access` property of `ResourceTable` and `ResourceForm`. A denied element is hidden by default; a guard
  shows a fallback or a disabled state only when it asks for it. A missing provider, a missing, malformed or expired
  snapshot and an unknown id close every kind of entry. At expiry the provider closes everything, on an idle screen
  too, and it asks the loader again when the window regains focus; a new revision or context replaces the snapshot
  whole and aborts the work captured under the old one.
- **ftg reads the same snapshot.** `src/ftg/permissions.ts` reports a granted snapshot as `ready` and any other as
  `error`: ftg then shows the denied state of a protected form or table, never an endless loading state.
- **A hidden control is not authorization.** The BFF, the gateway and every service still refuse each request the
  person may not make. A save sends only the changed fields the person may edit (`dirtyPatch`), and the server still
  checks them.

## Standard API-backed feature path

```mermaid
flowchart LR
  CONTRACT[Approved backend contract] --> CAPTURE[Checked-in OpenAPI input]
  CAPTURE --> GENERATE[ftg generate form or table]
  GENERATE --> ACCESS[ftg access]
  ACCESS --> FEATURE[Feature hooks, utils and UI]
  FEATURE --> TARGETED[Focused tests and Nx targets]
  TARGETED --> DRIFT[ftg validate]
  DRIFT --> PRODUCT[Selected live product mode]
  PRODUCT --> REVIEW[Evidence and human review]
```

1. **Start with an approved API contract.** Confirm operation id, method, path, request-body profile,
   success status, response schema, failure identities, authorization, and idempotency behavior.
2. **Update the captured contract.** The consumer repository owns an immutable, reviewable OpenAPI input.
   Do not generate from an unpinned live endpoint during a normal feature change.
3. **Generate the form or table you need.** Inside the app, run `ftg generate form` or `ftg generate table` with
   the captured contract and the operation; ftg writes it into the feature that owns it, its model into the
   entity, and a Vitest test beside it. Inspect the diff.
4. **Limit it.** Declare who may see and use it with `ftg access`; the app's `src/ftg/permissions.ts` reads the
   permissions from the MP access snapshot. The server still refuses what the person may not do.
5. **Bind at the trusted boundary.** ftg's requests go through the app's relay route
   (`src/app/api/core/[...path]/route.ts`) to the presentation server and the BFF, never to a backend directly.
6. **Implement product behavior.** Put orchestration and product state in hooks and the feature model, plain
   logic in utils; keep the view focused on rendering and intent.
7. **Test the contract and the experience.** Cover valid and invalid payloads, expected failures,
   cancellation, accessibility, localization, and the state transition the user sees.
8. **Run focused targets first.** Use the app's format, lint, typecheck, test, and build targets for fast
   feedback.
9. **Run the drift gate.** `ftg-validate` must prove that the generated forms and tables match the contract and
   the configuration.
10. **Run the repository gate and a real mode.** Complete the uncached gate, then exercise the feature in
    the consumer's documented local workflow. Report exactly what ran.

Typical commands in a consumer Nx workspace are:

```bash
cd apps/<app> && pnpm exec ftg generate table --from <captured-contract> --operation <operationId> && cd -
pnpm exec nx run <app>:format
pnpm exec nx run <app>:format:check --skip-nx-cache
pnpm exec nx run <app>:test --skip-nx-cache
pnpm exec nx run <app>:lint --skip-nx-cache
pnpm exec nx run <app>:typecheck --skip-nx-cache
pnpm exec nx run <app>:build --skip-nx-cache
pnpm exec nx run <app>:ftg-validate --skip-nx-cache
pnpm check --skip-nx-cache
```

`mpfrontend init` and `mpfrontend create app` write every target above. Use the consumer repository's
exact project names and live workflow. A passing generation command alone does not prove the feature.

## Quality profile

A generated workspace takes its formatter, lint and TypeScript configuration from
`@mpfrontend/workspace-config`, upgraded with the MP Frontend cohort. The root `eslint.config.mjs` and
`prettier.config.mjs` re-export the shared profile; an app or a package appends only its own additions.
`pnpm check` runs the format check, then lint, typecheck, test, build, ftg-validate and catalog-check of every
project. `tools/ci/check.sh` runs a frozen install and the uncached check in any CI.

| Rule | What fails lint |
|---|---|
| Module boundaries | An app importing another app; a shared package importing an app; a dependency that crosses the `type:*`, `scope:*`, or `runtime:*` tag constraints |
| No raw colour | Hex, `rgb()`, `rgba()`, `hsl()`, `hsla()`, and named colours in TS, TSX, and CSS, and Tailwind palette or arbitrary colour utilities such as `bg-[#123456]`, outside the theme files |
| No hand-written CSS | A stylesheet outside the product theme; any rule in an app's global entry or theme file, which hold imports only; inline style objects other than CSS custom properties |
| View size | A function in a `ui/` folder with a complexity above 8 or longer than 80 lines |
| Logical properties | Physical left and right in class names (`ml-2`, `left-0`, `border-l`, `text-right`), inline styles (`marginLeft`) and CSS (`margin-left`, `text-align: left`), unless the workspace allows the value with a reason; use start and end forms |
| Absolute imports | A relative import (`./x`, `../x`) under `src/`: an app imports its own files as `@/…`, a package as `#src/…` |
| Import groups | Package imports and the project's own imports mixed, or without one blank line between the two groups |
| Blank lines | A missing blank line after `'use client'` or the imports, before `return`, after a group of declarations, around a multi-line statement, or between top-level declarations |

### Imports and blank lines

Code under `src/` names the project's own files by absolute path, so a file reads the same wherever it sits and a
move changes no import inside it. An app uses the `@/` alias of its tsconfig (`@/features/orders/ui/orders-view`);
a workspace package uses `#src/`, which its package.json `imports` field maps to the built files and its tsconfig
`paths` to the source. Imports come in two groups, packages first, then the project's own, separated by one blank
line. A blank line follows a directive and the imports, precedes `return`, follows a group of declarations, and
surrounds multi-line statements and top-level declarations:

```tsx
'use client';

import { useState } from 'react';
import { Button } from '@mpfrontend/ui';

import { messages } from '@/features/orders/model/messages';
import { formatTotal } from '@/features/orders/utils/orders';

export function OrdersTotal({ total }: { total: number }) {
  const t = messages.translator('en');
  const [open, setOpen] = useState(false);

  if (!open) return <Button onClick={() => setOpen(true)}>{t('show')}</Button>;

  return <output>{formatTotal(total)}</output>;
}
```

The `format` target of every project runs Prettier and then `eslint --fix`, which writes the absolute paths, the
groups and the blank lines; it fails only when lint finds something it cannot fix. ftg writes absolute imports itself
(`importStyle: "alias"` in the app's `ftg.config.ts`); run `nx run <app>:format` after `ftg generate`.

Colours come from design tokens (`var(--mp-*)`) and the theme file; layout comes from framework
components and utility classes. Every app is framed by `@mpfrontend/app-layout` (skip link, header,
navigation slot, page frame) through the shell's `<ProductDocument>`. An app's two stylesheets hold imports only:
the global entry `src/app/globals.css` imports Tailwind, the framework styles, ftg's styles and the app theme, and
the app theme `src/theme/theme.css` imports `@<scope>/shell/theme.css`. The base element rules (box sizing, body,
links, form controls, focus ring) come from an `@layer base` of `@mpfrontend/ui/styles.css`. Token values live once,
in the shell's `src/theme/theme.css`, which loads after the neutral token fallback and may import the generated
tokens of an attached design source; a white-label app is a named brand there. The allowed paths and tag
constraints are options of the shared
configuration, not edits to it. Fix the code rather than weakening a rule to make the check pass.

## Generated and handwritten ownership

| Change needed | Edit | Then |
|---|---|---|
| API shape changed | Captured OpenAPI contract | Regenerate and review compatibility |
| App starts using an existing operation | `ftg generate form` or `ftg generate table` in that app | Limit it with `ftg access`, run `ftg-validate` |
| Generated output is wrong for every consumer | Generator source in FTG-CLI or MP Frontend | Add a failing generator regression and prove an independent consumer |
| Product flow or copy changed | Product feature or adapter | Run focused product tests; do not regenerate unrelated files |
| Design semantics changed | Consumer DLS adapter or reviewed token source | Run theme/design verification; do not add business logic to the adapter |

Generated files are checked in so drift and review are possible. They are output, not an extension point.

## Review checklist for developers and agents

- [ ] The product owner and surface are named.
- [ ] The placement decision follows the table, or an approved exception is recorded.
- [ ] UI renders state and emits intent. No line in a component computes, parses, validates or formats (a util),
  holds state, runs an effect or fetches (a hook), or is logic another component repeats (shared).
- [ ] Trusted session and upstream behavior stays server-side.
- [ ] No generated file was edited by hand.
- [ ] Contract method, path, body profile, success status, and response are validated.
- [ ] Backend authorization is not replaced by UI visibility.
- [ ] Expected failure, loading, empty, success, and retry states are deliberate.
- [ ] Accessibility, localization, direction, and cancellation are covered where applicable.
- [ ] Utils and hooks have their own tests; app and shell tests use Vitest and Testing Library.
- [ ] Focused targets, `ftg-validate`, the uncached repository gate, and a real local mode are reported.
- [ ] A product-specific workaround was not placed in foundation.

An agent must stop and ask when the business owner, API contract, permission model, or target surface is
ambiguous. It must not choose a business rule merely because one implementation is convenient.

## Sources and why they apply

| Source | Convention used here |
|---|---|
| React, [Thinking in React](https://react.dev/learn/thinking-in-react) and [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) | Component decomposition, one-way data flow, derived state, and effect discipline |
| Next.js, [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components) | Explicit server/client and trust boundaries |
| Nx, [Enforce Module Boundaries](https://nx.dev/features/enforce-module-boundaries) | Dependency direction and tag-enforced repository boundaries |
| Feature-Sliced Design, [Public API](https://feature-sliced.design/docs/reference/public-api) | One public entry per feature or entity, with deeper imports refused |
| ESLint, [Configuration Files](https://eslint.org/docs/latest/use/configure/configuration-files), and [Prettier](https://prettier.io/docs/) | One shared flat configuration and formatter profile that each project extends |
| TanStack, [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview) | Server state is a cache owned by the app and keyed by what it depends on, apart from client state |
| nuqs, [Type-safe search params state](https://nuqs.dev/docs) | Typed URL state with defaults, read the same way on the server and in the browser |
| OWASP, [A01:2021 Broken Access Control](https://owasp.org/Top10/A01_2021-Broken_Access_Control/) | Access is enforced in trusted server code; the UI's snapshot only presents the server's decision, and whatever it does not grant is denied |
| Testing Library, [Guiding Principles](https://testing-library.com/docs/guiding-principles), and [Vitest](https://vitest.dev/guide/) | Tests emphasize observable behavior over implementation detail, in a DOM for apps and the shell |
| Frontend Patterns, [Separation of concerns](https://frontendpatterns.dev/separation-of-concerns) | Logic leaves components: plain logic to utils, React logic to hooks |
| Unicode, [ICU MessageFormat](https://unicode-org.github.io/icu/userguide/format_parse/messages/) | Messages with named parameters, plural and select rules per locale, placed by each translation |
| OpenAPI Initiative, [Specification](https://spec.openapis.org/oas/latest.html) | The captured API description is a reviewed contract input |
| Robert C. Martin, *Clean Architecture* (2017) | Dependencies point toward stable policy rather than transport and frameworks |
| MP Frontend [Architecture](ARCHITECTURE.md) | Product/foundation ownership, browser/BFF trust, generation, and failure model |

