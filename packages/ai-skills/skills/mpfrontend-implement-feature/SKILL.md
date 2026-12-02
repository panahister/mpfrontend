---
name: mpfrontend-implement-feature
description: Implement one approved MP Frontend feature slice across an existing consumer app, generated API boundary and UI, then verify its real states. Use only when story, contract, access and design decisions already exist.
---

# Implement an approved feature slice

Requires the reviewed MP Frontend CLI `2.0.0` cohort. Read repository instructions, the approved
story and acceptance criteria before editing. Stop when the API contract, permission, tenant rule,
business transition or DLS behavior is absent or contradictory; never invent it to complete a screen.

Map the slice before coding: route and entry point, approved OpenAPI operations, the forms and tables ftg
generates for them, authored domain transformations, access decisions, visual states and the smallest affected Nx
projects. Keep route files thin. Product rules and presentation stay consumer-owned. Change generated ftg files and
accepted design artifacts through their generator and its configuration (`ftg.config.ts`, the captured contract,
`ftg access`), then run `ftg validate`; do not hand-patch around the generator.

Create the structure with the generators, not by hand: `pnpm exec mpfrontend create feature --app
<app-directory> --name <feature> --dry-run --json`, then without `--dry-run`, and `mpfrontend create route` for
each screen (a detail view is a child route, for example `<feature>/[position]`). `create feature` writes a screen
feature; a form or a table comes from ftg, run inside the app: `pnpm exec ftg generate form --from <contract>
--operation <operationId>` or `pnpm exec ftg generate table --from <contract> --operation <operationId>`, which
write into the feature that owns them, with a Vitest test. A feature keeps views in `ui/`, workflow state in
`model/` and `hooks/`, requests and persistence in `api/` and pure helpers in `utils/`; code outside it imports
only its `index.ts`, which lint enforces. Types and rules that several features of one entity share go in
`src/entities/<entity>/`; code that two apps need goes in a package from `mpfrontend create package`. The document,
providers, header, preference controls, locales, brands and theme belong to the shell package (`packages/shell`);
a feature never adds its own. Never invent a contract or an endpoint; a screen feature stays unbound until an
approved contract exists. Every visible text of the feature is a message in its `model/messages/<locale>.ts`
catalogs, with named parameters placed by each message; translate the locales the generator reports as
`untranslated`, and keep `catalog-check` and the `no-literal-text` lint rule passing. A sensitive write sends an
`Idempotency-Key`; when the BFF answers `STEP_UP_REQUIRED`, keep the person's input, run the step-up and resubmit
only a request whose `resubmit` is `idempotent`, with the same key. Never replay a write without a key
automatically. A feature that uploads or downloads a file uses the app's transfer route (`/api/transfer/...`),
which relays a streamed BFF route as streams: send the file as the request body with its Content-Type and
Content-Length, the CSRF token and, for a sensitive write, an idempotency key; read a download as a stream; handle
411, 413, 415, 401, 502 and 504 as states of the slice. Never read a whole file into memory to send it, and never
invent a route, media type or size that the BFF's approved stream policy does not declare.

## Logic leaves components

A component renders props and emits events. Whatever logic can be extracted is extracted, from the first line of
the feature:

| Kind of logic | Examples | Goes to |
|---|---|---|
| Pure logic, no React | Parsing, validation, calculation, formatting, mapping data for display, building URLs | A function in `utils/` (or `model/` when it is a domain rule) |
| Logic that needs React | State, effects, data fetching, URL state, subscriptions, event handling with more than one step | A custom hook in `hooks/` |
| What may stay in the component | Choosing what to render, mapping a list to elements, passing props and handlers through | The component |

While writing and before handing over each component, check every line:

- Does it compute, parse, validate or format something? Move it to a util, with its own test.
- Does it hold state, run an effect or fetch data? Move it to a custom hook.
- Would you want a unit test for it? Then it does not belong in the component.
- Does another component have the same logic? Share it: `src/utils/`, `src/hooks/`, or a package when two apps
  need it.

Lint limits every function in a `ui/` folder to a complexity of 8 and 80 lines. A finding there means logic to
move, never a rule to switch off or a function to split only to pass.

## Data, access and UI

Use `mpfrontend-form-from-api` and `mpfrontend-table-from-api` for forms and tables, and
`mpfrontend-integrate-openapi` when the app is not yet wired to the contract. Every new route gets one entry in the
app's page manifest (`definePageManifest`) with the capability its page and menu entry need and its elements and
fields, and the manifest test (`assertPageManifest` with `appRoutes`) stays green; add the route to the app's
navigation in `src/config/navigation.ts`. Declare who may see and use a generated form or table with `ftg access`;
the app's `src/ftg/permissions.ts` reads it from the server's snapshot. Read and write server data in hand-written
client code only through `@mpfrontend/data-react` (`useScopedQuery`, `useScopedMutation`, under the shell's
`QueryScope`), through the app's own routes or the BFF; never retry a write automatically and never add a global
client store. Keep page, sort, filter and similar screen state in the URL, never the scope or a personal value; a
hand-written list over a backend declares its paging, sorting and filtering as a `ListProtocol` of
`@mpfrontend/data-react/shared`, checked against the contract. Present access from the server's snapshot with
`@mpfrontend/access-react` (`AccessProvider`, `AccessGuard`, `AccessLink`, `useCapability`, `useFieldState`) as
`mpfrontend-apply-access` describes; never from a role name. Publish protected asynchronous results through
`@mpfrontend/access-core` `AuthorityFence` (`useAccessCapture()` inside a provider) and keep backend/BFF
authorization authoritative. Compose `@mpfrontend/ui` primitives through the consumer DLS adapter; do not copy
sample branding into neutral code.

Implement loading, empty, success, validation, denied and recoverable error states required by the
criteria. Preserve unsaved input across safe retries and refuse stale identity/tenant/role-revision
results. Locale, theme, responsive and keyboard behavior are part of the slice when the approved
design includes them.

## Verify

Test utils and hooks directly, and components with Vitest and Testing Library by what a person does (role, label,
text), never by matching markup. Run the affected Nx `lint`, `typecheck`, `test`, `build`, `ftg-validate`,
`catalog-check` and `design-verify` targets uncached where defined. Exercise positive and negative API/access
states and inspect the actual browser surface at required viewports/locales/themes. Report exact commands and
counts plus any unverified criteria. Implementation does not authorize Git operations, deployment, publication,
Figma writes, role creation or acceptance-baseline changes.
