---
name: mpfrontend-form-from-api
description: Bind a scalar MP Frontend ResourceForm to an explicitly generated required JSON request, with authored defaults and protected submission. Not response-to-form inference, nested widgets or guarded PATCH generation.
---

# Bind a selected request form

Read the consumer instructions, pinned package exports and approved operation first. A review does
not authorize a mutation. Use `mpfrontend skills list --json` and the installed
`mpfrontend-integrate-openapi` procedure when the app is not yet wired to the contract. Do not invent a
mutation or turn response fields into editable inputs.

## A generated form (the default)

A form for an approved mutation is an ftg form. Inside the app run
`pnpm exec ftg generate form --from <contract> --operation <operationId>`. ftg writes the form into the feature
that owns it, its model and validation into the entity and a Vitest test beside it; validation errors from the
backend land on their fields as the app's `src/ftg/apis/core/conventions.ts` describes. It draws with
`@mpfrontend/ui/ftg` through the app's `src/ftg/ftg.ui.ts`; its labels come from `src/ftg/labels/<locale>.json`.
Defaults, layouts, choices from the API and anything ftg asks you to register are product decisions: take them from
the approved design, never guess them. Declare who may see and change the form, its sections and fields with
`ftg access`; `src/ftg/permissions.ts` reads the capability from the server's snapshot. A field the person may not
change is never sent; with a full-replacement (PUT) endpoint, follow what `ftg validate` warns about instead of
assuming the backend keeps the value. Mount the form in a screen of the feature; its submission goes through
`src/ftg/request.ts` and the app's relay route to the BFF, with the CSRF token and the session cookie.

## A hand-written scalar form

When a product binds a form itself, use `ResourceForm` from `@mpfrontend/ui`. Its default fields are string,
boolean, number and integer; refuse object/array fields rather than serialize them into scalar controls. Nullable,
enum and optional-field UX needs an explicit authored adapter. Pass controlled values, a localized saveLabel,
labels, helpers, errors and onChange. A required JSON boolean can validly be false: do not interpret it as
mandatory consent. When the page has an access snapshot, pass `access={useAccess()}` from
`@mpfrontend/access-react` and the loaded values as `original`: a field the person may not view is not rendered
(its label, helper and error with it) and leaves validation and the submitted values, a field they may not edit is
disabled, and `onSubmit` receives only the changed fields they may edit (`dirtyPatch`); a changed field they may
not edit throws `FORBIDDEN_FIELD` instead of being sent. Build the declared body in a util and validate it against
the approved request schema immediately before submission, in a hook that keeps the existing protected transport,
CSRF, idempotency and authority fencing.

## Both

Field access comes from the server's snapshot only, never from the schema, a role name or a guess. Keep busy
disabled states, empty-form rejection, integer/decimal behavior and errors accessible. Remount or clear the draft
when authority or the edited resource changes. A remote refresh must not silently overwrite an active editing
draft. Validate at the server boundary too; never trust a browser-only guard. Backend business rules and
permissions remain authoritative. Handle actual 200/201/202 response contracts independently; no fallback
success, read-derived partial PUT, guessed PATCH or field-access inference.

Test valid and rejected inputs, unknown/read-only fields, disabled and empty forms, both boolean values and
relevant domain limits, and with an access snapshot a hidden field, a field without edit and a save that sends only
the changed editable fields. Prove invalid input never reaches the transport; remove that guard only in an
isolated negative-control fixture and require the real assertion to fail. Verify labels and focus/error behavior
left to right and right to left, and light/dark. Run `pnpm exec ftg validate` and the app's Nx `ftg-validate`,
`lint`, `typecheck`, `test` and `build` targets uncached.

Report the selected operation, observed tests and remaining widget/access/concurrency gaps.
No live write, deployment, publication or complete production-form acceptance is implied.
