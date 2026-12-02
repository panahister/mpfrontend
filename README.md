<div align="center">

# MP Frontend

**A contract-driven frontend foundation for React and Next.js product teams.**

Build product frontends from reviewed API and design contracts without surrendering runtime security,
product ownership, or human review to generators or AI agents.

[![Verification](https://github.com/panahister/mpfrontend/actions/workflows/ci.yml/badge.svg)](https://github.com/panahister/mpfrontend/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-4f46e5.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-24.19.0-0891b2.svg)](.node-version)
[![pnpm](https://img.shields.io/badge/pnpm-11.25.0-0f766e.svg)](package.json)
[![Version](https://img.shields.io/badge/version-2.0.0-7c3aed.svg)](#versioning)

[Start here](#choose-your-starting-point) ·
[Conventions](docs/FRONTEND-CONVENTIONS.md) ·
[Architecture](#architecture) ·
[Packages](#package-catalog) ·
[Design systems](#design-system-workflow) ·
[AI procedures](#governed-ai-engineering) ·
[Security](#security-model) ·
[Evidence](#verification-and-evidence) ·
[FAQ](#frequently-asked-questions) ·
[MP ecosystem](https://github.com/panahister/mp-platform)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/ecosystem-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/ecosystem-light.svg">
  <img alt="MP Frontend ecosystem: reviewed inputs flow through deterministic frontend tooling into consumer-owned product runtimes" src="docs/images/ecosystem-light.svg" width="100%">
</picture>

> [!IMPORTANT]
> **MP Frontend 2.0.0** is the current version and the second major version: only a major version breaks the public API
> ([Versioning](#versioning)). Its fifteen packages share one version and are released to the public npm registry under
> `@mpfrontend` by a release workflow, with npm provenance; every build compares the API with the last published
> archives. Forms, tables and their permissions come from `ftg` ([FTG-CLI](https://github.com/sina-developer/FTG-CLI)),
> a private git dependency of every generated workspace. Start a product with the
> [Quick start](#quick-start-a-new-product-workspace); a 1.x workspace follows [Upgrading from 1.x](#upgrading-from-1x). The
> [Tiffin reference](https://github.com/panahister/mpfrontend-tiffin-reference) still uses its own vendored,
> hash-checked development cohort until it moves to a published 1.x version. See [Maturity and scope](#maturity-and-scope) for what a
> product still owns before production.

## What MP Frontend is

MP Frontend is a pnpm/Nx foundation for teams that need more than a component library but do not want a
framework to own their product. It provides a governed path from reviewed contracts to a secure,
internationalized, realtime-capable frontend while keeping business behavior, brand expression, and
deployment policy in the consumer repository.

The foundation has three responsibilities:

1. **Deterministic tooling** — scaffold workspaces with one product shell, wire `ftg` (FTG-CLI) for forms and
   tables generated from OpenAPI, attach an optional consumer-owned design contract, and detect drift.
2. **Reusable runtime boundaries** — provide product-neutral UI primitives, server-side presentation,
   OIDC session handling, access-state fences, internationalization, and realtime recovery mechanics.
3. **Governed engineering procedures** — install a finite set of repository-scoped Codex and Claude Code
   workflows that use the same CLI, ownership rules, refusal behavior, and review gates as a developer.

It is deliberately **not** a SaaS platform, hosted design service, low-code screen builder, arbitrary
OpenAPI interpreter, backend authorization system, or replacement for product engineering judgment.

## The problem it solves

Frontend platforms usually become fragile at the boundaries: API schemas drift, generated files collide
with authored code, tokens leak into the browser, reconnects restore stale state, design files become an
untracked second source of truth, and AI agents invent a different architecture in every task.

MP Frontend makes those boundaries explicit:

| Product risk | MP Frontend response |
|---|---|
| Backend contracts and UI assumptions diverge | Capture reviewed OpenAPI inputs; generate forms and tables from them with `ftg` and check them with `ftg validate` |
| A generator overwrites product work | Separate generated ownership from handwritten adapters and refuse unexpected collisions or drift |
| Two apps of one product drift apart | One shell package owns the document, providers, preferences, locales, brands and theme of every app |
| Provider tokens or internal URLs reach browser code | Keep OIDC tokens and upstream routing in the Security BFF and presentation server |
| Client-side roles are mistaken for authorization | Treat UI access rules as presentation only; gateway and domain services remain authoritative |
| Realtime recovery publishes stale data | Bind tickets, authority revision, replay, snapshots, quotas, and revocation to explicit server contracts |
| Every team has a different design starting point | Support code-first products and reviewed exports from any consumer-owned DLS |
| A private Figma library leaks into a public codebase | Store only the consumer-approved local contract; never fetch, mutate, or publish the source design |
| AI agents improvise architecture or bypass gates | Install finite procedures that call deterministic tooling and preserve human approval boundaries |
| A green unit test is presented as production readiness | Record scoped evidence and name every unproved deployment, security, and accessibility gate |

## Choose your starting point

| Your situation | Recommended path |
|---|---|
| You want to understand the complete ecosystem | Start with [MP Platform](https://github.com/panahister/mp-platform), then return to this repository for frontend internals |
| You want to evaluate the foundation source | Follow [Verify the repository](#verify-the-repository) |
| You want to see a real product using it | Run the [Tiffin frontend reference](https://github.com/panahister/mpfrontend-tiffin-reference) with the [Tiffin backend](https://github.com/panahister/mpcore-tiffin-sample) |
| Your product has no existing design system | Initialize with design source `none`; own tokens and composition in your product repository |
| Your product already has a Figma file or DLS | Initialize with `existing`; attach a reviewed normalized export without changing or publishing the source file |
| You want AI assistance | Install the Base or Design procedure profile into the consumer repository; keep the same human review gates |
| You start a product | Follow the [Quick start](#quick-start-a-new-product-workspace): the CLI of `2.0.0` creates a workspace that pins the cohort from npm and binds the scope in `.npmrc` |
| You have a workspace created by `1.x` | Read [Upgrading from 1.x](#upgrading-from-1x) |
| You have a workspace created by `0.1.0` | Read [Upgrading from 0.1.0](#upgrading-from-010), then [Upgrading from 1.x](#upgrading-from-1x) |

For a guided source walkthrough, read [Getting started](docs/GETTING-STARTED.md). For the exact current
capability and limitation matrix, read [Implementation status](docs/IMPLEMENTATION-STATUS.md).

## Quick start: a new product workspace

You need Node.js 24 and pnpm `11.25.0`. The CLI of a release creates the workspace; every `@mpfrontend` package is then
pinned to that exact version and the scope is bound to the public npm registry in `.npmrc`:

```bash
pnpm --package=@mpfrontend/cli@2.0.0 dlx mpfrontend init --name my-product --directory ./my-product --design-source none
cd my-product
pnpm install
pnpm exec mpfrontend create app --name customer --directory apps/customer
pnpm install
```

`init` refuses a directory that exists and changes nothing else: it installs nothing, runs no Git command and calls no
design tool. Use `--design-source existing` when your product already owns an approved Figma file or design system.
`init` also writes the product shell, `packages/shell`: the document, providers, preference controls, locales, brands
and theme that every app renders. `pnpm check` runs formatting, lint, type checks, tests, builds, `ftg-validate` and the
catalog check of every project. Forms and tables come from `ftg` (FTG-CLI), which every app pins as
`github:sina-developer/FTG-CLI#v0.16.0`. It is a private repository, so `pnpm install` on a developer machine and in CI
needs read access to it. Supply your approved OpenAPI contract as the workspace's `contracts/README.md` says, then run
`ftg generate form` or `ftg generate table` inside an app. The workspace's own README lists the next steps (features,
routes, shared packages, the optional design source and AI procedures), and the [CLI guide](docs/CLI-GUIDE.md)
describes every command.

pnpm 11 resolves a version only after it has been published for a day; on the first day of a release it says so and adds
the version to `minimumReleaseAgeExclude` in its default mode.

## Upgrading from 1.x

2.0.0 removes public API: `@mpfrontend/ftg-cli` is now `@mpfrontend/cli` with the `mpfrontend` binary only,
`@mpfrontend/ftg-core` is gone (its list protocol is in `@mpfrontend/data-react/shared`), and the former
`ftg generate --config`, `ftg check`, `ftg.config.json`, `create feature --resource` and the catalog example no longer exist. The
[2.0.0 release notes](docs/releases/2.0.0.md) give the steps: run `mpfrontend create shell`, move preferences and the
theme into the shell, replace each app's `layout.tsx`, reduce `globals.css` to imports, switch app tests to Vitest,
add the `ftg` dependency and replace list features with `ftg generate table`. The `mpfrontend-upgrade-project` AI
procedure follows the same steps.

## Upgrading from 0.1.0

Set every `@mpfrontend/*` version of the workspace to `1.2.0`, the last 1.x version (they are exact pins in the root
`package.json` and in each app and package), run `pnpm install`, then `pnpm check`; 1.1.0 and 1.2.0 only add to 1.0.0. Then follow [Upgrading from 1.x](#upgrading-from-1x). The [changelog](CHANGELOG.md), in its 1.0.0 section, lists
every change since `0.1.0`, the behaviour changes first: a streamed answer that a browser would run as a document needs
an attachment or a sandboxing policy; the server entry of the access bindings refuses to load where a `document` exists;
server data seeds only the scope it was read in; the URL state keeps its sort and filters under a closed or expired
snapshot; and `ResourceForm` with `access` needs `original`. Exports that moved to an `internal` entry are listed there by
package; none of them is imported by a template or a generator. The `mpfrontend-upgrade-project` AI procedure follows the
same steps.

## See the reference product running

The diagrams describe the platform; these are the actual public Tiffin reference surfaces running
against its gateway, identity, media, and food-delivery services. The screenshots contain only public
demo content and empty authentication fields.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/tiffin-customer.png"><img src="docs/showcase/tiffin-customer.png" alt="Tiffin customer discovery page with Seattle delivery context and an editorial food hero"></a>
      <br><strong>Customer discovery</strong><br>
      Responsive product chrome, city context, locale and appearance controls, and an anonymous discovery
      journey backed by the public reference application.
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/tiffin-catalog.png"><img src="docs/showcase/tiffin-catalog.png" alt="Tiffin Seattle restaurant catalog showing Harbor and Pine and Rain City Noodle House with real menu media"></a>
      <br><strong>Live catalog data and media</strong><br>
      US-only demo data, city-scoped discovery, restaurant availability, and provenance-tracked restaurant
      images served through the implemented Media boundary.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/tiffin-operations.png"><img src="docs/showcase/tiffin-operations.png" alt="Tiffin operations landing page showing restaurant, kitchen, courier, and role-aware capabilities"></a>
      <br><strong>Operations workspace</strong><br>
      One role-aware entry point for restaurant control, kitchen decisions, courier dispatch, and
      Keycloak-backed capability boundaries.
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/tiffin-identity.png"><img src="docs/showcase/tiffin-identity.png" alt="Custom Tiffin Keycloak sign-in screen with empty username and password fields, locale selection, recovery, and registration"></a>
      <br><strong>Product-owned identity experience</strong><br>
      A custom Keycloak theme for sign-in, registration, recovery, locale handoff, and the OIDC boundary;
      seeded roles and resources are exercised by the reference scenario suite.
    </td>
  </tr>
</table>

### Identity is not a mocked login

The reference identity layer seeds **five business roles, eight resources, sixteen scopes, and twenty
role/resource permissions**. Keycloak remains the credential source of truth; Tiffin receives durable
user-lifecycle events and keeps an idempotent, credential-free business projection keyed by the immutable
Keycloak subject.

```mermaid
sequenceDiagram
  participant U as Customer or operator
  participant F as MP Frontend and Security BFF
  participant K as Tiffin Keycloak
  participant E as User lifecycle events
  participant A as Tiffin Access projection
  participant D as Domain services

  U->>F: Sign in or register
  F->>K: OIDC Authorization Code + PKCE
  K-->>F: Verified identity and business-role claims
  K->>E: Versioned user lifecycle event
  E->>A: Idempotent credential-free projection
  F->>D: Server-side request through the gateway
  D->>D: Enforce identity, tenant, role, and resource policy
  D-->>F: Authorized product result
  F-->>U: Role-appropriate customer or operations UI
```

| Seeded role | Reference responsibility |
|---|---|
| `customer` | Browse, place or cancel own orders, track delivery, and manage own notifications |
| `restaurant-manager` | Manage one restaurant's catalog and media and operate its kitchen queue |
| `courier` | Participate in dispatch and report delivery position |
| `city-admin` | Govern city-scoped business identities and role decisions |
| `platform-admin` | Govern cross-city identity and authorization state |

Tiffin owns its visual theme and food-delivery composition. MP Frontend supplies the contracts,
runtime boundaries, and verification model that let a consumer build a distinct product rather than a
rebranded template. Image provenance and exact digests are recorded in
[the showcase manifest](docs/showcase/README.md).

## Architecture

MP Frontend separates a **build-time contract plane** from a **runtime trust plane**. Build tooling may
produce owned artifacts; it never becomes runtime authority. Browser code may shape the user experience;
it never becomes the policy decision point.

```mermaid
flowchart LR
  subgraph Inputs[Reviewed build-time inputs]
    API[OpenAPI 3.1 contracts]
    DESIGN[Optional normalized design export]
    INTENT[Developer or AI procedure intent]
  end

  subgraph Tooling[Deterministic tooling]
    CLI[MP Frontend CLI]
    FTG[ftg: forms, tables, permissions]
    PLAN[Owned generation plan]
    VERIFY[Drift and evidence gates]
    CLI --> PLAN --> VERIFY
    FTG --> VERIFY
  end

  subgraph Consumer[Consumer-owned product repository]
    GENERATED[Generated forms and tables]
    AUTHORED[Handwritten features and adapters]
    APP[React or Next.js application]
    PRESENTATION[Presentation server]
    BFF[Security BFF]
    REDIS[(Redis session authority)]
    GENERATED --> AUTHORED --> APP --> PRESENTATION --> BFF
    BFF <--> REDIS
  end

  IDP[OIDC identity provider] <--> BFF
  BFF --> EDGE[API gateway]
  EDGE --> SERVICES[Domain services]
  SERVICES --> EVENTS[Realtime source]
  EVENTS --> PRESENTATION

  API --> FTG
  DESIGN --> CLI
  INTENT --> CLI
  PLAN --> GENERATED
  FTG --> GENERATED
```

### Architectural invariants

- **The consumer owns the product.** Screens, workflows, domain language, product policy, brand assets,
  fonts, icons, and deployment configuration stay outside the reusable foundation.
- **The server owns authority.** Browser visibility and capability rules improve UX; they never authorize
  an API request.
- **Tokens stay out of browser JavaScript.** The BFF retains provider credentials and exposes only an
  opaque, origin-bound application session.
- **Generation is checked.** `ftg validate` checks generated forms and tables against the contract, and a generated
  workspace fails `pnpm check` when they drift.
- **Authored code is not generator output.** Owned generated paths, manifests, locks, and hashes protect
  handwritten files from accidental replacement.
- **Design integration is local and consumer-controlled.** MP Frontend does not call Figma, scrape a file,
  publish a library, or imply redistribution rights.
- **Failure is part of the contract.** Session-store uncertainty fails closed; stale authority cannot
  publish a refreshed session; realtime recovery is bounded.
- **AI follows the same rules.** Procedures sequence reviewed tools; they do not gain extra permissions or
  bypass an unsupported profile.
- **Evidence is scoped.** A passing source gate proves that gate, not production HA, security approval,
  accessibility certification, or every consumer deployment.

Read [Architecture](docs/ARCHITECTURE.md) for trust boundaries, failure behavior, package dependency
direction, design lifecycle, deployment model, and non-goals.

## From contract to product

The normal delivery loop keeps generated and authored responsibilities visible:

```mermaid
flowchart LR
  REVIEW[Approve API and design inputs] --> CAPTURE[Capture immutable local revisions]
  CAPTURE --> NORMALIZE[Normalize a supported finite profile]
  NORMALIZE --> GENERATE[Generate owned contracts]
  GENERATE --> IMPLEMENT[Implement product-owned UI and policy]
  IMPLEMENT --> VERIFY[Run source, consumer, visual, and runtime checks]
  VERIFY --> REVIEW2[Human review]
  REVIEW2 --> PROMOTE[Promote an accepted product revision]
  VERIFY -->|failure or drift| FIX[Repair contract or implementation]
  FIX --> VERIFY
```

### Generated versus product-owned

| Foundation/tooling may own | Consumer product must own |
|---|---|
| Forms, tables, their tests and permissions generated by `ftg` | Business language and domain decisions |
| The product shell and app skeleton written by the generators | Feature composition and interaction design |
| The FTG kit of `@mpfrontend/ui` that ftg draws with | Product routes and workflow orchestration |
| The relay route and request wiring of the app template | Brand tokens, assets, fonts, icons, and visual acceptance |
| Generated token CSS and component metadata for an accepted design plan | React component adapters and component behavior tests |
| Manifests, hashes, plans, and ownership receipts | Deployment topology, secrets, observability, and production acceptance |

The generator does not turn an arbitrary API or Figma file into a finished application. It creates a
reviewable contract surface so product engineers can implement the behavior that only the product owns.

## Capability map

| Capability | What exists today | Boundary |
|---|---|---|
| Workspace scaffolding | New pnpm/Nx workspace with a product shell package; application, feature, route, shell and shared-package generators with explicit design-source mode; see the [CLI guide](docs/CLI-GUIDE.md) | Refuses existing or symlink destinations; does not install dependencies, initialize Git, or deploy |
| Workspace quality profile | Shared formatter, lint and TypeScript configuration; module boundaries, raw-colour and hand-written-CSS rules, imports-only global entry and app theme files, complexity and function-length limits for `ui/` files; a workspace `check` and a CI-neutral gate | Rules cover literals and stylesheets, not colours computed at run time |
| Forms and tables from OpenAPI | `ftg` (FTG-CLI) wired into every app: `ftg generate form`, `ftg generate table`, `ftg access`, `ftg validate`, drawn with `@mpfrontend/ui/ftg` | ftg is a private git dependency pinned to a tag; what it supports is documented in its own repository |
| UI foundation | Product-neutral interaction primitives, semantic tokens, Tailwind v4 integration, composable React UI, and a shared application frame | No product theme, icons, typography, or screen ownership |
| Internationalization | English built in; left to right and right to left as a base capability: a locale registry where a product registers its own locales with direction and digits, typed ICU catalogs and their check, and allowlisted Accept-Language negotiation | Every other language, its copy and its locale QA belong to the product's own repository |
| Access presentation | Capability, field, and record visibility plus stale-authority fences | Not backend authorization |
| OIDC session boundary | Authorization Code + PKCE, opaque cookies, Redis-backed encrypted records, refresh coordination, revocation, CSRF and allowlists, and an explicit production profile | The production profile names each unmet startup condition; HA, key custody, and security review remain deployment gates |
| Realtime | Single-use tickets, bounded admission, reconnect, replay/snapshot coordination, revocation, and diagnostics | Current presentation relay is a validation profile, not a durable production event bus |
| Design synchronization | Code-first `none` and consumer-owned `existing`, immutable candidates, diff/plan/apply/accept/check | No Figma API, extractor, watcher, Community library, or automatic React implementation |
| AI procedures | Fourteen Base and four Design procedures for Codex and Claude Code | Format and workflow evidence do not guarantee identical model decisions |
| Distribution verification | Fifteen archives, manifest and digest checks, negative controls, a fresh independent consumer, a release workflow and install tests against local registries | `1.0.0` is published with provenance by trusted publishing; every build compares the API with the last published archives, and a break waits for the next major version |

## Forms and tables from OpenAPI

Since 2.0.0, forms, tables and their permissions come from `ftg`, the CLI of
[FTG-CLI](https://github.com/sina-developer/FTG-CLI). MP Frontend's own generator, which also answered to `ftg`, is
retired. Every generated app pins `ftg` as `github:sina-developer/FTG-CLI#v0.16.0`, and the workspace allows pnpm to
build it (`ftg: true` under `allowBuilds`).
The repository is private, so every machine and CI runner that installs the workspace needs read access to it.

Every app that `mpfrontend create app` writes is ready for ftg:

| File | Role |
|---|---|
| `ftg.config.ts` | Kit `custom` with import path `@mpfrontend/ui/ftg`, folders `src/features/{feature}` and `src/entities/{entity}`, labels in `src/ftg/labels` |
| `src/ftg/ftg.ui.ts` | The primitives of `@mpfrontend/ui/ftg`, checked with `satisfies FtgUiContract` |
| `src/ftg/ftg-provider.tsx` | `FtgRoot`, which the layout mounts, with the app's request and permissions |
| `src/ftg/request.ts` | Sends ftg's requests through the app's relay route `src/app/api/core/[...path]/route.ts` |
| `src/ftg/permissions.ts` | Bridges ftg permissions to the MP access snapshot |
| `src/ftg/apis/core/conventions.ts`, `src/ftg/registry/index.ts` | API conventions and the registry of widgets, data sources and transforms |

Inside an app, `ftg generate form` and `ftg generate table` write a form or a table into the feature that owns it,
with Vitest tests; `ftg access` manages permissions; the app's `ftg-validate` target runs `ftg validate`, and the
workspace `check` runs it for every app. `ftg init --kit custom --ui <module>` (ftg 0.16.0) is what lets an MP
Frontend app draw with its own kit instead of shadcn/ui. [Generated reads](docs/R4-GENERATED-READS.md) and
[Generated requests](docs/R4-GENERATED-REQUESTS.md) remain as the record of the retired generator.

## Design system workflow

MP Frontend supports products **with or without** an existing design system. It does not require a public
MP Frontend Figma library.

| Mode | Use it when | Initial state |
|---|---|---|
| `none` | The product is code-first or will introduce a design contract later | `disabled` and immediately usable |
| `existing` | The team already owns an approved private or public Figma/DLS source | `pending` until a reviewed local binding is attached |

The former public-template mode is deliberately refused because no MP Frontend Community DLS ships in
this MVP.

```bash
# Code-first product
mpfrontend init --name acme-portal --directory ./acme-portal \
  --design-source none --json

# Product with its own approved design system
mpfrontend init --name acme-portal --directory ./acme-portal \
  --design-source existing --json
mpfrontend design attach --directory ./acme-portal --source existing \
  --binding ./design.binding.json --dry-run --json
mpfrontend design attach --directory ./acme-portal --source existing \
  --binding ./design.binding.json --json
mpfrontend design status --directory ./acme-portal --json
```

### What happens to an existing Figma/DLS

```mermaid
flowchart LR
  FIGMA[Consumer-owned Figma or DLS] --> EXPORT[Reviewed normalized local export]
  EXPORT --> IMPORT[Immutable candidate]
  IMPORT --> DIFF[Validate and diff]
  DIFF --> PLAN[Review bound plan]
  PLAN --> APPLY[Apply owned token and metadata outputs]
  APPLY --> ADAPTERS[Implement product component adapters and tests]
  ADAPTERS --> EVIDENCE[Attach visual, RTL, keyboard, contrast, and unit evidence]
  EVIDENCE --> ACCEPT[Human-reviewed acceptance]
  ACCEPT --> CHECK[Continuous drift check]
```

The CLI can generate owned token CSS and component metadata. It does **not** generate a finished React
component library, judge screenshots, run Figma, grant asset rights, or accept a baseline on behalf of a
reviewer. Private bindings, raw exports, evidence, and licensed assets remain in the consumer repository
under that team's publication policy.

The complete lifecycle is documented in
[Reviewed export synchronization](packages/cli/DESIGN-SYNC.md).

## Governed AI engineering

`@mpfrontend/ai-skills` installs one canonical procedure catalog into repository-local discovery paths:
`.agents/skills/` for Codex and `.claude/skills/` for Claude Code. It never writes personal/global agent
configuration and never runs from package post-install.

```mermaid
flowchart LR
  TASK[Developer intent] --> MATCH[Select a finite procedure]
  MATCH --> INSPECT[Inspect repository and contracts]
  INSPECT --> TOOL[Run deterministic CLI or Nx targets]
  TOOL --> CHANGE[Produce bounded source changes]
  CHANGE --> EVIDENCE[Run declared verification]
  EVIDENCE --> HUMAN[Human review and authority]
  INSPECT -->|missing approval or unsupported profile| REFUSE[Refuse and explain the gate]
  EVIDENCE -->|failure| CHANGE
```

### Base profile: fourteen procedures

| Area | Procedures |
|---|---|
| Start and evolve | `mpfrontend-scaffold-app`, `mpfrontend-implement-feature`, `mpfrontend-upgrade-project`, `mpfrontend-prepare-release` |
| API and data UX | `mpfrontend-integrate-openapi`, `mpfrontend-form-from-api`, `mpfrontend-table-from-api` |
| Identity and authority | `mpfrontend-integrate-auth`, `mpfrontend-apply-access` |
| Runtime behavior | `mpfrontend-integrate-realtime`, `mpfrontend-configure-i18n`, `mpfrontend-configure-theme` |
| UI and evidence | `mpfrontend-use-ui`, `mpfrontend-verify-frontend` |

### Design profile: four additional procedures

- `mpfrontend-import-design-system`
- `mpfrontend-sync-design-tokens`
- `mpfrontend-reconcile-design-components`
- `mpfrontend-review-design-drift`

```bash
mpfrontend skills list --json
mpfrontend skills install --directory ./acme-portal --for both \
  --profile base --dry-run --json
mpfrontend skills install --directory ./acme-portal --for both \
  --profile base --json
mpfrontend skills check --directory ./acme-portal --json
```

Use `--profile design` when the repository needs all eighteen procedures. Installation is idempotent,
lock-protected, and refuses conflicting, partially owned, or locally modified procedure files. AI agents
receive no deployment credentials, design rights, or approval authority from these files. Read the
[AI skills package](packages/ai-skills/README.md) for ownership and recovery behavior.

## Security model

The runtime follows a BFF model: browser JavaScript never receives provider access or refresh tokens.

```mermaid
sequenceDiagram
  participant U as Browser
  participant P as Presentation server
  participant B as Security BFF
  participant R as Redis
  participant I as OIDC provider
  participant G as API gateway
  participant S as Domain service

  U->>P: Request with opaque application cookie
  P->>B: Server-to-server request
  B->>R: Read encrypted session record
  alt refresh required
    B->>R: Acquire bounded refresh lease
    B->>I: Refresh provider token
    B->>R: Compare-and-swap new authority
  end
  B->>G: Forward provider access token
  G->>S: Route request
  S->>S: Enforce identity, tenant, policy, and input
  S-->>B: Typed response through gateway
  B-->>P: Sanitized result
  P-->>U: Product representation
```

Implemented validation-profile controls include:

- OIDC Authorization Code with S256 PKCE, state, nonce, RS256 JWT/JWKS validation, and single-use login state.
- Opaque `HttpOnly` cookies, same-origin and CSRF checks, method/endpoint/role allowlists, and bounded bodies.
- AES-256-GCM Redis session records, hashed session keys, key identifiers, bounded refresh leases, atomic
  compare-and-swap, revocation protection, absolute expiry, and fail-closed storage behavior.
- Authority fences that stop stale browser work from publishing after identity, tenant, role revision, or
  session authority changes.
- Realtime tickets bound to the opaque session and authority revision, bounded connection/subscription
  limits, snapshot recovery, stale-authority rejection, and privacy-minimal diagnostics.

A production profile starts only when every named condition holds (https origins, a durable vault over
TLS with authentication and a host key ring, client authentication, Secure cookies). Production TLS, secrets and key custody,
HA Redis policy, regional failure behavior, global realtime quotas, load evidence, and independent
security review remain deployment gates. Read [Security BFF](packages/security-bff/README.md),
[Shared runtime](docs/R2-SHARED-RUNTIME.md), and [Security policy](SECURITY.md).

## Package catalog

The workspace contains fifteen domain-neutral packages:

| Package | Runtime | Responsibility |
|---|---|---|
| [`@mpfrontend/cli`](packages/cli) | Tooling | The `mpfrontend` binary: workspace lifecycle, product shell, design-source commands, catalog check, and skills installation |
| [`@mpfrontend/nx-plugin`](packages/nx-plugin) | Tooling | Repeatable Nx workspace, shell, application, feature, route and package generators and project wiring |
| [`@mpfrontend/ai-skills`](packages/ai-skills) | Tooling | Eighteen repository-scoped Codex and Claude Code engineering procedures |
| [`@mpfrontend/workspace-config`](packages/workspace-config) | Tooling | Shared ESLint, Prettier and TypeScript profile with module-boundary, raw-colour, hand-written-CSS and view-size rules |
| [`@mpfrontend/primitives`](packages/primitives) | Universal | Pure product-neutral interaction and accessibility state contracts |
| [`@mpfrontend/tokens`](packages/tokens) | Universal | Semantic token types and product-theme boundaries |
| [`@mpfrontend/i18n`](packages/i18n) | Universal | Locale negotiation and direction-aware foundations |
| [`@mpfrontend/access-core`](packages/access-core) | Universal | Presentation capabilities, field/record visibility, snapshot validation, page manifest, and authority fences |
| [`@mpfrontend/access-react`](packages/access-react) | Client, with a server-only entry | Access provider, hooks, guard, link and navigation over a server-resolved snapshot, and a server-only loader |
| [`@mpfrontend/ui`](packages/ui) | Client | Token-driven React composition, base element rules, Tailwind v4 integration, and the FTG kit (`@mpfrontend/ui/ftg`) |
| [`@mpfrontend/data-react`](packages/data-react) | Client, with a universal shared entry | Server data keyed by the access scope over TanStack Query, typed URL state over nuqs, and the list protocol |
| [`@mpfrontend/app-layout`](packages/app-layout) | Universal | Server-safe, direction-aware application frame: skip link, header, navigation slot, and page frame |
| [`@mpfrontend/presentation-server`](packages/presentation-server) | Server | Authenticated API mediation and bounded realtime presentation transport |
| [`@mpfrontend/security-bff`](packages/security-bff) | Server | OIDC lifecycle, opaque sessions, encrypted Redis records, refresh coordination, and revocation |
| [`@mpfrontend/realtime-core`](packages/realtime-core) | Universal | Ticket admission, reconnect, replay/snapshot recovery, revocation, and diagnostics |

Packages are modular, but they are released and verified as one cohort with one version. Install them from the
public npm registry with the `@mpfrontend` scope bound to it in `.npmrc`, every package at the same exact version;
[Versioning](#versioning) states the compatibility policy.

Forms and tables are not one of these packages. They come from `ftg` ([FTG-CLI](https://github.com/sina-developer/FTG-CLI)),
a separate tool with its own versions, which a generated workspace pins to a git tag.

## Versioning

MP Frontend releases its fifteen packages as one cohort under one version. The CLI, the Nx generators and the
application template write that exact version, never a range, and a test fails on a pin that differs from it.

- Versions are semantic. From 1.0.0 on, only a major version breaks, and its release notes say how to move; a patch
  never breaks. Before 1.0.0, while the major version was 0, a minor version could break.
- The public API is the exports of each package's entry points (the `exports` of its `package.json`): their names
  and declarations. Anything a package does not export, a file reached by a deep import, and a package that is not
  one of the fifteen are not public, and may change in any version. `packages/<name>/api-report.json` records the
  API. Every build compares the built declarations with it and with the last published version, whose archives
  `tools/distribution/api-baseline.json` names with the integrity of their bytes: a change needs a new version, a
  build that cannot fetch the published archives fails, and nothing is skipped.
- An entry point named `internal` (`@mpfrontend/<package>/internal`) is for the cohort's own packages: it is outside the
  compatibility guarantee, the API report does not hold it, and it may change in any version. No template or generator
  imports one: a test reads the templates and the generators, and the packed-consumer check reads the files they write.
- From 1.0.0 a breaking change (a removed or renamed export, a changed declaration, a changed documented behavior)
  waits for the next major version. A minor version only adds, and a patch changes no export.
- An export is marked deprecated for at least one minor version before it goes, with the version that removes it and
  what to use instead; it goes only in a major version.
- After a new major version, the previous major version receives security fixes and fixes of defects that lose data
  or break security for 12 months from the release of the new one, and never past the end of support of the Node
  version it targets (`engines` of the root `package.json`, Node 24 for the first major version).
- A published version is never published again with other bytes and never unpublished: a corrected build takes
  the next version, and a bad version is deprecated with a message.
- Releases go to the public npm registry under `@mpfrontend`, from main, by `.github/workflows/release.yml`, with
  npm provenance. Each release has a record, `docs/releases/<version>.md`, with the SHA-256 and the integrity of
  every archive; the [release guide](docs/RELEASE-GUIDE.md) describes the procedure.

## Verify the repository

### Prerequisites

- Git
- Node.js `24.19.0`
- pnpm `11.25.0`
- Docker for Redis-backed integration scenarios

Pinned tool versions are part of the reproducibility contract.

```bash
git clone https://github.com/panahister/mpfrontend.git
cd mpfrontend
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm check --skip-nx-cache
```

`pnpm check` runs the public-boundary verifier plus lint, type checking, tests, and builds across the Nx
workspace. `--skip-nx-cache` proves the current source instead of replaying earlier output.

Prove the package boundary and a fresh independent consumer:

```bash
pnpm pack:local
pnpm exec nx run distribution:consumer-check
```

Run the Redis-backed session profile and deliberate negative controls:

```bash
pnpm exec nx run security-bff:test-redis --skip-nx-cache
pnpm exec nx run distribution:negative-controls --skip-nx-cache
```

The negative controls intentionally remove required guards and pass only when the expected tests fail.
Generated archives and temporary consumers are verification output, not published releases.

## Verification and evidence

The last published source checkpoint (1.2.0, sixteen packages) recorded the counts below. The 2.0.0 counts are
recorded in [Implementation status](docs/IMPLEMENTATION-STATUS.md) once it is published.

| Evidence | Observed result |
|---|---:|
| Complete Nx workspace | 66/66 uncached lint, typecheck, test, build, and API-check targets |
| Package cohort | 16/16 archives, manifests, digests, and export checks |
| Distribution negative controls | 100/100 expected failures observed |
| AI procedure format validation | 18/18 procedures |
| Installed independent-consumer security assertions | 12/12 |
| Installed independent-consumer realtime assertions | 5/5 |
| Tiffin reference gate | 19/19 lint, typecheck, test, build, generated-contract, and design checks |
| Current public CI | [The CI workflow and its runs](https://github.com/panahister/mpfrontend/actions/workflows/ci.yml) |

These counts are scoped engineering evidence, not a readiness percentage. The exact package versions,
fixture boundaries, and remaining gates are maintained in
[Implementation status](docs/IMPLEMENTATION-STATUS.md).

## Reference implementation

[MP Frontend Tiffin Reference](https://github.com/panahister/mpfrontend-tiffin-reference) is the selected
public end-to-end consumer. It uses an independently authored public theme and contains no private Figma
key, export, binding, or design provenance.

Together with the [Tiffin backend](https://github.com/panahister/mpcore-tiffin-sample),
[Tiffin Keycloak](https://github.com/panahister/tiffin-keycloak), and
[Tiffin APISIX](https://github.com/panahister/tiffin-apisix), it exercises:

- Anonymous restaurant and menu discovery with real media.
- OIDC login, registration, recovery, and Keycloak-owned customer identity.
- Customer ordering, payment outcomes, kitchen decisions, courier dispatch, tracking, delivery, and
  notifications.
- Role-aware restaurant, courier, city, and platform boundaries.
- English and a second, right-to-left language of the product, light/dark/system theming, customer and
  operations surfaces.
- Positive journeys, failure behavior, idempotency, stale authority, outage, and generated-contract gates.

The reference proves the selected product scenario. It does not convert every package or topology into a
production-certified platform.

## Repository structure

```text
.
|-- packages/
|   |-- cli/                   the mpfrontend binary: workspace, shell, design, catalog, and skills commands
|   |-- nx-plugin/             deterministic Nx generators and templates, the product shell among them
|   |-- ai-skills/             canonical repository-scoped AI procedures
|   |-- workspace-config/      shared formatter, lint and TypeScript profile
|   |-- primitives/            pure interaction and accessibility state
|   |-- tokens/                semantic design-token boundaries
|   |-- i18n/                  locale and direction foundations
|   |-- access-core/           presentation access, page manifest, and authority fences
|   |-- access-react/          access provider, guard, link, and server-only loader
|   |-- data-react/            server data by access scope, typed URL state, and the list protocol
|   |-- ui/                    React/Tailwind composition and the FTG kit
|   |-- app-layout/            application frame, header, navigation, and page frame
|   |-- presentation-server/   server mediation and realtime transport
|   |-- security-bff/          OIDC and encrypted session authority
|   `-- realtime-core/         client admission and recovery
|-- tools/distribution/        pack, consumer, negative-control, registry, API and release gates
|-- docs/                      architecture, decisions, evidence, release guide, and runtime contracts
`-- .github/workflows/         verification CI, and the release workflow started by hand
```

## Maturity and scope

### Implemented and verified

- Deterministic workspace/application scaffolding, with one product shell per workspace (2.0.0).
- Forms and tables from OpenAPI through `ftg` (FTG-CLI), drawn with the FTG kit of `@mpfrontend/ui` (2.0.0).
- Generated ownership, preservation, drift, and negative controls.
- Product-neutral UI, token, i18n, access, server, session, and realtime foundations.
- Code-first and consumer-owned design-source workflows.
- Eighteen finite repository-scoped AI procedures.
- Packed-cohort and independent-consumer verification.
- A real Tiffin product reference with backend, gateway, identity, media, and role scenarios.

### Not shipped or not claimed

- A public MP Frontend Figma Community library.
- Automatic Figma extraction, watching, mutation, or publication.
- Arbitrary OpenAPI support or automatic screen generation.
- `ftg` on the public npm registry: it is a private git dependency, so a 2.0.0 workspace needs read access to FTG-CLI.
- Production HA, TLS/key custody, multi-region failover, or load qualification.
- Formal accessibility certification across a complete product matrix.
- Independent production security approval.

The project chooses explicit refusal over a misleading fallback when a profile, permission, artifact, or
piece of evidence is missing.

## Frequently asked questions

<details>
<summary><strong>Is MP Frontend ready for production?</strong></summary>

2.0.0 is a stable public API under a stated compatibility policy, with a verified source, package boundary, independent
consumer and Tiffin reference. It is not a production-certified platform: production HA, TLS and key custody, load
qualification, formal accessibility acceptance and an independent security review of a product remain that product's own
gates.
</details>

<details>
<summary><strong>Can I install the packages from npm?</strong></summary>

Yes. Every `@mpfrontend` package is on the public npm registry at one version, published from the main branch by the
release workflow with npm provenance; `npm audit signatures` verifies the registry signature and the provenance of each.
A workspace that `mpfrontend init` created binds the scope to the registry and pins the cohort exactly. Each release has a
record under [`docs/releases/`](docs/releases) with the SHA-256 and the integrity of every archive. The Tiffin reference
still uses its own vendored, hash-checked package cohort. Do not trust an arbitrary registry package using these names.
</details>

<details>
<summary><strong>Do I need Figma or a design system?</strong></summary>

No. Choose design source `none` for a code-first product. If your team already owns an approved Figma or
DLS, choose `existing` and attach a reviewed normalized local export.
</details>

<details>
<summary><strong>Does MP Frontend connect directly to Figma?</strong></summary>

No. It does not request Figma credentials, call the Figma API, scrape nodes, mutate a file, or publish a
library. The consumer supplies and owns the normalized local contract and all distribution rights.
</details>

<details>
<summary><strong>Will the CLI implement my Figma components automatically?</strong></summary>

No. The current design lifecycle can validate mappings, generate owned token CSS and component metadata,
create implementation tasks, and verify reviewed evidence. Product engineers still implement and review
React adapters, behavior, visual fidelity, accessibility, and product composition.
</details>

<details>
<summary><strong>Will it generate an application from any OpenAPI document?</strong></summary>

No. `ftg` (FTG-CLI) generates a form or a table for an operation you choose, into the feature that owns it, and
`ftg validate` checks it against the contract. Screens, workflows and composition remain product code.
</details>

<details>
<summary><strong>Does client-side access control secure the backend?</strong></summary>

No. Access rules in the frontend are presentation projections. The gateway and every domain service must
validate the token, tenant, policy, and input independently.
</details>

<details>
<summary><strong>What do the AI procedures actually do?</strong></summary>

They give Codex and Claude Code the same finite repository workflows for scaffolding, features, APIs,
auth, access, realtime, i18n, theming, verification, upgrades, releases, and optional design lifecycle
tasks. They call deterministic tooling and preserve repository ownership and human approval. They do not
grant credentials, approve a design, publish a release, or guarantee identical decisions across models.
</details>

<details>
<summary><strong>Can I use only one package?</strong></summary>

The packages are intentionally modular and have explicit runtime roles. However, the current public
distribution evidence validates one locked fifteen-package cohort under one version, and the compatibility
policy of [Versioning](#versioning) applies to the cohort. Evaluate isolated adoption against the package's
documented boundary and your own tests.
</details>

<details>
<summary><strong>Is MP Frontend tied to the MP Core backend?</strong></summary>

No. MP Frontend consumes explicit HTTP/OIDC/realtime contracts and can be evaluated independently. The
Tiffin reference uses MP Core because it provides the ecosystem's complete real-world proof, not because
the frontend packages import backend framework code.
</details>

<details>
<summary><strong>What remains in my product repository?</strong></summary>

All product decisions: business workflows, copy, routes, brand and design assets, component adapters,
authorization policy on the backend, API selection, environment configuration, secrets, observability,
deployment, visual acceptance, accessibility acceptance, and release approval.
</details>

## Documentation map

| Document | Use it for |
|---|---|
| [Getting started](docs/GETTING-STARTED.md) | Toolchain setup, source verification, package proof, and evaluation path |
| [Frontend conventions](docs/FRONTEND-CONVENTIONS.md) | Placement rules, logic out of components, test runners, API-to-feature workflow, generated ownership, and review checklist |
| [Architecture](docs/ARCHITECTURE.md) | Trust boundaries, dependency direction, runtime flow, failure model, and non-goals |
| [Implementation status](docs/IMPLEMENTATION-STATUS.md) | Exact versions, evidence, capability state, and open release gates |
| [Release guide](docs/RELEASE-GUIDE.md) | The release workflow, the owner's steps for a publication, records, deprecation, and the offline path |
| [Design synchronization](packages/cli/DESIGN-SYNC.md) | Binding/export schemas, lifecycle commands, ownership, evidence, and refusal behavior |
| [Shared runtime](docs/R2-SHARED-RUNTIME.md) | Redis-backed session and admission validation contract |
| [Reference CI](docs/R3-REFERENCE-CI.md) | Reproducible consumer artifact and CI expectations |
| [Release 2.0.0](docs/releases/2.0.0.md) | What 2.0.0 changes and how to upgrade a 1.x workspace |
| [Generated reads](docs/R4-GENERATED-READS.md) | Retired in 2.0.0: the record of the former read generator |
| [Generated requests](docs/R4-GENERATED-REQUESTS.md) | Retired in 2.0.0: the record of the former request generator |
| [AI skills](packages/ai-skills/README.md) | Procedure profiles, installation ownership, concurrency, and recovery |
| [Contributing](CONTRIBUTING.md) | Contribution workflow and evidence expectations |
| [Security](SECURITY.md) | Private vulnerability reporting and security scope |

## Ecosystem

| Repository | Role |
|---|---|
| [MP Platform](https://github.com/panahister/mp-platform) | Ecosystem landing page, adoption paths, architecture, AI model, and maturity boundaries |
| [MP Frontend](https://github.com/panahister/mpfrontend) | This reusable frontend foundation |
| [MP Frontend Tiffin Reference](https://github.com/panahister/mpfrontend-tiffin-reference) | Public customer and operations reference consumer |
| [MP Core](https://github.com/panahister/mpcore) | Reusable .NET backend foundation |
| [MP Core Tiffin Sample](https://github.com/panahister/mpcore-tiffin-sample) | Nine-service food-delivery backend and scenario suite |
| [Tiffin Keycloak](https://github.com/panahister/tiffin-keycloak) | Identity, seeded roles/resources, lifecycle events, and themed authentication |
| [Tiffin APISIX](https://github.com/panahister/tiffin-apisix) | Gateway profiles and Tiffin edge routing |

## Contributing, security, and license

Read [CONTRIBUTING.md](CONTRIBUTING.md) before proposing a change. Report vulnerabilities privately as
described in [SECURITY.md](SECURITY.md). Participation is governed by
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

Licensed under the [Apache License 2.0](LICENSE).
