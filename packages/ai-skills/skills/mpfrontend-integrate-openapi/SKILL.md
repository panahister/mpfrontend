---
name: mpfrontend-integrate-openapi
description: Integrate approved local OpenAPI 3.1 responses or explicitly selected required JSON requests with FTG models and standalone validators, preserving authored overrides. Does not invent APIs, authorize writes or infer form transforms.
---

# Integrate an explicit API contract

Requires MP Frontend CLI `2.0.0`. Read the consumer instructions and the named API owner's
contract before edits. An implementation request permits scoped integration; a review alone does not.

Since 2.0.0 the models, validators, forms and tables of an operation come from `ftg`, the CLI of the
`ftg` package (FTG-CLI), which every app depends on. MP Frontend's own generator (`ftg.config.json`,
read models, standalone Ajv validators) is retired; never recreate it, and treat a leftover
`ftg.config.json` or generated read-model folder as an upgrade item (`mpfrontend-upgrade-project`).

Establish the public presentation boundary: browser paths, server operation bindings, auth/roles,
errors and the fields intentionally exposed. A backend URL, response example or DTO is not an
approved browser contract. Preserve the internal/private boundary and any existing exposure policy.
Record upstream identity/digest and explicit projection differences; do not fabricate missing success
schemas. Ask the API owner to correct its OpenAPI or get a reviewed projection before proceeding. The
rules a contract must follow for generation are in ftg's own `docs/openapi-backend-rules.md`.

Place the approved, immutable contract at `contracts/openapi/presentation/<app>/openapi.json`, as the
workspace's `contracts/README.md` says. Check that the app has its ftg wiring, as `mpfrontend create app`
writes it: `ftg.config.ts` (kit `custom`, import path `@mpfrontend/ui/ftg`), `src/ftg/ftg.ui.ts`,
`src/ftg/ftg-provider.tsx`, `src/ftg/request.ts`, `src/ftg/permissions.ts`,
`src/ftg/apis/core/conventions.ts`, `src/ftg/registry/index.ts` and the relay route
`src/app/api/core/[...path]/route.ts`. Describe how the backend reports validation errors in
`conventions.ts`; change only what differs from the preset. Do not run `ftg init` over an app that already
has this wiring, and never switch the kit to shadcn.

The browser never calls a backend. ftg's requests go through `src/ftg/request.ts` to the app's relay
route, which forwards them to the BFF with the session cookie, the CSRF token and the content headers only;
the BFF allowlist decides which operations exist. Add an operation to the BFF's approved route allowlist
only with the API owner's decision; never widen it to make a form work.

Check `pnpm exec mpfrontend --version` and `pnpm exec ftg doctor`. Generate within the requested scope,
inside the app: `pnpm exec ftg generate form --from <contract> --operation <operationId>` or
`pnpm exec ftg generate table --from <contract> --operation <operationId> --features <list>`. ftg writes
each form or table into the feature that owns it (`src/features/{feature}`) and its model into the entity
(`src/entities/{entity}`), with a Vitest test. Inspect the diff and the names it asks you to register (data
sources, actions) instead of inventing their behavior. Record each operation in the app's
`docs/api-contracts.md`.

Declare access with `ftg access` (an `ftg access` rule names a capability; `src/ftg/permissions.ts` asks
the MP access snapshot for it). This is presentation only: CSRF, identity, roles and backend enforcement
stay authoritative, and a field the person may not change is never sent.

Run `pnpm exec ftg validate` and the app's Nx `ftg-validate`, `test`, `lint`, `typecheck` and `build`
targets uncached. After a contract change, run `pnpm exec ftg api diff` and regenerate what it names;
never edit around a validation failure. Verify valid and malformed responses, validation errors placed on
their fields, nullable/optional fields and a denied operation in the generated tests or your own.

Report observed commands, counts, contract identities and gaps. Format/source installation does not
prove Codex/Claude behavioral parity. Do not change Figma, publish, deploy or claim production-ready
authorization, HA or complete write-model acceptance from generated forms and tables.
