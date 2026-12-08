# Architecture

MP Frontend separates product-owned behavior from reusable frontend infrastructure. The architecture is
designed around four boundaries: reviewed build inputs, generated ownership, the browser trust boundary,
and server-side authority.

## System context

```mermaid
flowchart TB
  subgraph Inputs[Reviewed inputs]
    OAS[OpenAPI documents]
    DESIGN[Optional normalized design export]
  end

  subgraph Tooling[Deterministic tooling]
    CLI[MP Frontend CLI]
    FTG[ftg, FTG-CLI]
    GEN[Generated shell, app, forms, and tables]
    SKILLS[Finite AI procedures]
    CLI --> GEN
    FTG --> GEN
    SKILLS --> CLI
    SKILLS --> FTG
  end

  subgraph Runtime[Consumer runtime]
    BROWSER[Browser]
    APP[Next.js presentation application]
    BFF[Security BFF]
    SESSION[(Redis session authority)]
    BROWSER --> APP --> BFF
    BFF <--> SESSION
  end

  IDP[OIDC provider] <--> BFF
  BFF --> GATEWAY[Internal gateway]
  GATEWAY --> DOMAIN[Domain APIs]
  DOMAIN --> EVENTS[Realtime event source]
  EVENTS --> APP

  OAS --> FTG
  DESIGN --> CLI
  GEN --> APP
```

## Architectural rules

1. **The consumer owns product behavior.** Reusable packages contain domain-neutral mechanics. Business
   language, screens, workflows, brand assets, and product policy stay in the consumer repository.
2. **The server owns authority.** Client-side visibility rules improve the experience; they never
   authorize a request. The gateway and every domain service enforce access independently.
3. **Tokens do not enter browser JavaScript.** The Security BFF owns provider tokens and exposes an
   opaque, origin-bound application session.
4. **Generation is reviewable.** The generators write only new files and refuse an existing destination;
   `ftg validate` checks generated forms and tables against the contract, and the workspace check runs it.
5. **Design integration is consumer-owned.** The CLI validates reviewed local exports. It does not read
   from or write to a remote design tool.
6. **Failure is a contract.** Session-store outages fail closed, replay is bounded, and stale authority
   cannot publish a refreshed session.
7. **AI procedures do not bypass tooling.** Repository-scoped procedures choose and sequence deterministic
   commands; they preserve human approval and refusal boundaries.
8. **One shell per product.** The document, providers, preference controls, locales, brands and theme of every app
   belong to the workspace's shell package. An app chooses its navigation and its screens.
9. **Logic leaves components.** A component renders props and emits events; plain logic goes to `utils/` or `model/`,
   React logic to `hooks/` (see [Logic in components](#logic-in-components)).

## Product shell

`mpfrontend init` writes `packages/shell`, and `mpfrontend create shell` adds it to a workspace created before 2.0.0.
It is the one place where the product decides how its document looks and behaves:

| Export | Contents |
|---|---|
| `@<scope>/shell` | `<ProductDocument>`, which renders `<html>` (with `lang`, `dir`, `data-brand` and `data-mode`) and `<body>`, the client providers (query client, URL state adapter, access provider), `AppFrame`, `AppHeader` and `Navigation` of `@mpfrontend/app-layout`, and the preference controls; `readPreferences` for a server request and `browserPreferences` for the browser |
| `@<scope>/shell/config` | The product locale registry, the preference cookie and the brand list |
| `@<scope>/shell/theme.css` | The product theme: the only file that sets token values |

Next.js requires the root layout to render `<html>` and `<body>`; a component imported from a package meets that
rule. An app's `src/app/layout.tsx` reads the cookie, passes the preferences, its brand link, its navigation
(`src/config/navigation.ts`) and its access snapshot, and renders `<ProductDocument>`. `global-error.tsx` renders the
same document. The shell never calls a Next.js request API: the app passes what it read as props, so the shell stays
testable. An app's `src/theme/theme.css` only imports `@<scope>/shell/theme.css` and `src/theme/config.ts`
re-exports the brands; lint refuses a token value there. A white-label app is a named brand of the shell.

## Logic in components

A component renders props and emits events. Whatever logic can leave it does:

| Kind of logic | Examples | Goes to |
|---|---|---|
| Pure logic, no React | Parsing, validation, calculation, formatting, mapping data for display, building URLs | A function in `utils/` (or `model/` when it is a domain rule) |
| Logic that needs React | State, effects, data fetching, URL state, subscriptions, event handling with more than one step | A custom hook in `hooks/` |
| What may stay in the component | Choosing what to render, mapping a list to elements, passing props and handlers through | The component |

Lint enforces what it can: a function in a `ui/` folder (`**/src/**/ui/**`) may have a complexity of at most 8 and
at most 80 lines. Generated code follows the same rule. [Frontend conventions](FRONTEND-CONVENTIONS.md) holds the
review checklist.

## Test runners

| Where | Runner | Why |
|---|---|---|
| Apps and the shell package of a workspace | Vitest, Testing Library and jsdom; the `test` target runs `pnpm exec vitest run` | Components are tested by what a person does: clicks, typing, focus and URL state need a DOM. ftg's generated form and table tests are Vitest tests too |
| Framework packages of this repository | `node:test` through `tsx` | They hold logic and server code; the built-in runner needs no DOM and no dependency |

A unit test sits beside the file it tests.

## Runtime trust boundaries

```mermaid
sequenceDiagram
  participant U as Browser
  participant P as Presentation server
  participant B as Security BFF
  participant R as Redis
  participant I as OIDC provider
  participant G as Gateway
  participant S as Domain service

  U->>P: Product request with opaque session cookie
  P->>B: Server-to-server request
  B->>R: Read encrypted session record
  alt token refresh is required
    B->>R: Acquire bounded refresh lease
    B->>I: Refresh provider token
    B->>R: Compare-and-swap refreshed authority
  end
  B->>G: Forward with provider access token
  G->>S: Route request
  S->>S: Validate token, tenant, policy, and input
  S-->>G: Typed response
  G-->>B: Typed response
  B-->>P: Sanitized result
  P-->>U: Product representation
```

The BFF is not the only authorization wall. A compromised or misconfigured gateway must not turn an
internal service into an unauthenticated API. Likewise, a client-side capability snapshot is a display
projection, not a policy decision point: a hidden control is not authorization.

## Build-time contract flow

1. A product approves an OpenAPI source and captures an immutable local revision.
2. Inside an app, `ftg generate form` or `ftg generate table` (FTG-CLI) writes a form or a table, its tests and its
   permissions into the feature that owns it (`src/features/{feature}`), and models into their entity
   (`src/entities/{entity}`). The forms and tables draw with `@mpfrontend/ui/ftg`, named in the app's `ftg.ui.ts`.
3. At run time, ftg's requests go through the app's relay route (`src/app/api/core/[...path]/route.ts`) to the
   presentation server and the BFF, and ftg's permissions read the MP access snapshot (`src/ftg/permissions.ts`).
4. The app's `ftg-validate` target runs `ftg validate`; CI fails when a generated form or table no longer matches
   the contract or the configuration.

MP Frontend's own generator of read models and Ajv validators (`ftg generate --config`, `ftg check`) was retired in
2.0.0; [R4-GENERATED-READS.md](R4-GENERATED-READS.md) and [R4-GENERATED-REQUESTS.md](R4-GENERATED-REQUESTS.md) keep its
record.

## Design-source lifecycle

```mermaid
stateDiagram-v2
  [*] --> CodeFirst: design source = none
  [*] --> AwaitingAttachment: design source = existing
  AwaitingAttachment --> Attached: reviewed binding + normalized export
  Attached --> Attached: matching content hash
  Attached --> Refused: source identity or content drifts
  Refused --> Attached: explicit reviewed re-attachment
```

The binding records only the local normalized contract required for deterministic work. Private Figma
keys, credentials, raw design files, and redistribution rights are outside this repository's contract.

## Package dependency direction

- `primitives`, `tokens`, `i18n` and `access-core` are low-level, domain-neutral libraries.
  `access-core` holds the access snapshot, its run-time validation, field state and the page manifest.
- `data-react` holds the conventions for server data and URL state in client components: reads keyed by the access
  scope over TanStack Query, and typed URL state over nuqs that the server reads the same way. Its shared entry also
  holds the list protocol (moved from the removed `ftg-core` in 2.0.0): how a backend operation pages, sorts and
  filters, checked against the captured contract.
- `access-react` binds an access snapshot to React: a provider, hooks, a guard and a link for the client, and a
  server-only loader entry that a browser bundle cannot include. It decides no rule and reads no role name or token
  claim; the consumer's server resolves its rules into the snapshot.
- `ui` composes primitives and semantic styling but does not own a product theme. Its table and form take field
  access from an access reader, and its table takes a declared client or server mode with controlled paging,
  sorting and filtering. Its `./ftg` entry is the FTG kit: every primitive of ftg's UI contract, typed structurally,
  so `ui` does not depend on ftg. Its stylesheet carries the base element rules in an `@layer base`.
- `presentation-server`, `security-bff`, and `realtime-core` own server/runtime boundaries.
- `cli` and `nx-plugin` operate on repositories; runtime packages do not depend on them. `ftg` (FTG-CLI) is not part
  of the cohort: a generated workspace pins it to a git tag.
- The workspace's shell package (`packages/shell`, product code) depends on `app-layout`, `access-react`,
  `data-react`, `i18n`, `tokens` and `ui`; apps depend on the shell, never the other way round.
- `ai-skills` describes bounded procedures and invokes supported tooling; it does not become an alternate
  generator.

Circular dependencies and imports from a consumer back into the foundation are architectural defects.

## Realtime consistency model

Realtime connections require bounded admission. A server issues a short-lived ticket, enforces quotas,
tracks a single authority generation, and coordinates reconnect/replay with a snapshot. Recovery waits
for the requested snapshot before publishing a resumed state. Revocation and stale-authority fences take
precedence over convenience: when authority cannot be established, the connection closes and the product
returns to a recoverable signed-out or retry state.

## Deployment model

The packages are deployment-neutral. A reference deployment uses independently deployable Next.js
applications and BFFs, a shared highly available Redis boundary, an OIDC provider, an internal gateway,
and domain services. This source release has local multi-replica Redis evidence. Kubernetes topology,
production TLS and key custody, regional failover, and load acceptance are not claimed.

## Non-goals

- Replacing backend authorization.
- Owning a product's domain model or UI composition.
- Scraping or mutating Figma.
- Generating screens or workflows from an arbitrary OpenAPI document.
- Hiding generated drift or overwriting handwritten files.
- Claiming production readiness from a local build alone.

## Evidence

The exact package cohort, positive and negative controls, reference applications, and remaining work are
maintained in [IMPLEMENTATION-STATUS.md](IMPLEMENTATION-STATUS.md). Architectural decisions are recorded
under [decisions](decisions/).
