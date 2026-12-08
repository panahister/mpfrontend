---
name: mpfrontend-table-from-api
description: Render a validated MP Frontend read model with ResourceTable and consumer-owned labels, formatting and detail navigation, with paging, sorting and filtering declared from the contract. Does not infer mutations, backend parameters or field permissions.
---

# Render a selected read model

Read the consumer instructions, approved operation and pinned public exports. Use the installed
`mpfrontend-integrate-openapi` procedure if the app is not yet wired to the contract. Missing success schemas
require API/projection review, not fabricated examples. Do not cast an unvalidated payload into table rows or
convert response fields into form inputs.

## A generated table (the default)

A list over an approved list operation is an ftg table. Inside the app run
`pnpm exec ftg generate table --from <contract> --operation <operationId> --features <list>`, choosing only the
features the endpoint supports (ftg shows what it cannot do and why). ftg writes the table into the feature that
owns it, its model into the entity and a Vitest test beside it; its paging, sorting and filtering are URL state
and use only the parameters the operation declares. It draws with `@mpfrontend/ui/ftg` through the app's
`src/ftg/ftg.ui.ts`; never install shadcn components, and report a primitive the kit lacks instead of writing one
into the app. Its labels come from `src/ftg/labels/<locale>.json`. Choices for a field that points at another
record come from a data source ftg names; register the ones it lists, never invent their endpoint. Declare who may
see the table, its columns and its row actions with `ftg access` (a rule names a capability that
`src/ftg/permissions.ts` reads from the server's snapshot); never derive permissions from fields or role names, and
do not reveal sensitive columns merely because the API describes them. Mount the table in a screen of the
feature, keep authorized detail navigation consumer-owned and render a detail link with `AccessLink`.

## A hand-written table

When the product writes a list itself, follow the same conventions with the framework parts. Declare how the
operation encodes paging, sorting and filtering as a `ListProtocol` of `@mpfrontend/data-react/shared` in the
entity of the resource (parameter names and encodings, where the answer holds the rows and the total) and keep its
test, `checkListProtocol` against the captured contract, green: send only parameters the operation declares,
never an invented one. Define the URL state with `listUrlState` of `@mpfrontend/data-react/shared`; the server
screen reads it for the first render and the client binds it with `useTableUrlState`. Read pages with
`useScopedQuery` through the app's own route, which calls the server boundary with `listSearchParams` and reads
the answer with `listPage`; validate the answer before it reaches state. Use `ResourceTable` from
`@mpfrontend/ui` with a caption, localized labels, a value formatter and stable domain row keys, and
`access={useAccess()}` from `@mpfrontend/access-react` when the page has an access snapshot: a column whose field
the person may not view is removed with its header. Give `ResourceTable` a declared `mode`: `server` when the
backend pages, sorts or filters (it never does so itself), `client` only when the whole data set is in hand; never
mix them. Its control texts come from the feature's catalog. Keep that logic in hooks and utils, not in the view.

## Both

Never put the scope, a token, a secret or a personal value in the URL. Untrusted text stays React text, not
injected HTML. Implement loading, error and empty states; do not pretend the table is a virtualized grid. Keep
horizontal overflow inside the table, not the viewport, and use logical alignment for right to left. Refresh must
not overwrite an unrelated editing draft.

Test the table with malformed data, nullable/optional values, empty results, meaningful row-key/detail behavior
and, with an access snapshot, a column the person may not view. Test a link and a refresh that restore the list,
back and forward, an invalid URL value that falls back to its default, and a change of access scope while a page is
loading. Check labels, number/date formatting, loading/retry and keyboard detail access left to right and right to
left, light/dark and mobile widths. Run `pnpm exec ftg validate` and the app's Nx `ftg-validate`, `test`, `lint`,
`typecheck` and `build` targets uncached.

Report the selected contract, the generated table or list protocol, rows actually observed and unresolved
grid/access features. No API exposure, business write, deployment or publication is authorized by this procedure.
