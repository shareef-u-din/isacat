# IsaCat learning workspace

Phase 1 provides a demo login, logout, protected routes, and role-based access.
Phase 2 provides product list, details, search, filters, pagination, and CRUD.
Phase 3 provides a product-family hierarchy and product assignment management.
Phase 4 provides facet definitions and schema-driven variant creation.
Phase 5 provides fixed bundles made from product quantities.
The market-catalog increment adds US/CA/European markets, product-linked facets,
configurable packs with price allocation, dated price cards, product promotions,
and market-specific unavailability.
Other catalog modules are intentionally deferred to later phases.

> **Learning demo only.** Accounts and passwords are public fixtures. This is not
> a production identity system and must not be used with real users or data.

## Run locally

Use Node.js 24 LTS, then run:

```powershell
npm ci
npm run setup:demo
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The setup command creates
an ignored `.env.local` containing a random local `SESSION_SECRET`; it will not
overwrite an existing file. If you already have `.env.local`, configure a
unique secret of at least 32 bytes yourself. Keep that file private.

| Demo role    | Email                        | Password            |
| ------------ | ---------------------------- | ------------------- |
| Admin        | admin@catalog.example        | `catalog-demo-2022` |
| Merchandiser | merchandiser@catalog.example | `catalog-demo-2022` |
| Analyst      | analyst@catalog.example      | `catalog-demo-2022` |

All three roles can browse catalog modules. Admins and Merchandisers can edit
families, products, assignments, packs, bundles, prices, promotions, and unavailability. Analysts are
read-only. Only Admin can view the Admin demonstration page. These permissions
are enforced in the APIs, not just by hiding buttons.

## Stack choices

### Version and architecture policy

Use **2022-style engineering practices with maintained dependencies**, not a
historical 2022 dependency snapshot. Favor explicit props, conventional hooks,
Context for a small auth snapshot, feature-based organization, and clear
service/repository boundaries. Keep App Router, but do not introduce experimental
APIs or newer patterns merely because they are available.

Prefer Active or Maintenance LTS where the publisher offers it. For libraries
without formal LTS, choose stable, compatible, patched releases. Pin direct
dependencies and commit the lockfile; use `npm ci` for reproducible installs.
Review upgrades intentionally rather than using `@latest` or automatic major
upgrades. A pinned version still needs regular security and compatibility review.

The existing baseline is retained below. Newer version numbers alone do not
require adopting newer application patterns.

- Next.js 15 App Router is on the maintenance LTS line until **January 31,
  2027**; schedule an upgrade before then. Node.js 24 is an LTS line.
- React 19 is the supported App Router pairing. Bootstrap 5.3.9 is pinned as
  the latest stable Bootstrap release; version 5.6 is not published. UI
  components use Bootstrap CSS classes without loading its JavaScript.
- Zod 4 and ESLint 10 are used because older lines have known vulnerabilities
  or have reached end of life. Next.js 15's standalone ESLint plugin is used
  with TypeScript and React Hooks rules because its full config does not declare
  ESLint 10 support.
- Next.js 15 pins an affected PostCSS version. The package manifest narrowly
  overrides it to a patched PostCSS 8 release; re-evaluate that override on
  upgrades. The production build and dependency audit should remain part of
  verification.

Not every library has an LTS designation. For those libraries, use stable,
compatible versions and review security updates rather than assuming an LTS
policy exists.

Support references: [Next.js support policy](https://nextjs.org/support-policy)
and [Node.js release status](https://nodejs.org/en/about/previous-releases).

## Architecture

```text
LoginForm (Client Component)
  -> AuthContext
  -> Axios auth client
  -> POST /api/auth/login (Next.js Route Handler)
  -> auth service
  -> demo user repository
  -> delayed mock auth API
  -> mock-data/users.json

Successful login -> signed, HTTP-only session cookie
Protected request -> middleware -> server session/role guard -> page

Product page (Client Component)
  -> Redux Toolkit product slice and thunks
  -> Axios product client
  -> authenticated Next.js Route Handler
  -> product service -> product repository
  -> delayed in-memory mock API -> mock-data/products.json

Family page (Client Component)
  -> Axios family client
  -> authenticated Route Handler
  -> family service/repository -> mock-data/families.json
  -> product service -> normalized Redux product state

Variant form (Client Component)
  -> facet definitions -> generated React Hook Form controls + Zod validation
  -> Axios variant client -> authenticated Route Handler
  -> variant service/repository -> delayed mock API -> variants.json

Bundle workspace (Client Component)
  -> local state for fixed composition edits; Redux Toolkit for saved bundles
  -> Axios bundle client -> authenticated Route Handler
  -> bundle service -> bundle repository -> delayed mock API -> bundles.json

Market catalog pages (Client Components)
  -> validated page-local snapshot + shared pure commercial rules
  -> Axios commerce client -> authenticated Route Handler
  -> commerce service -> commerce repository -> in-memory mock -> commerce.json
  -> product and bundle repositories for reference validation
```

- `src/app` owns routes, layouts, and the mock HTTP handlers. A route group
  shares the protected layout without changing the URL.
- `src/features/auth` owns the auth schema and interactive feature components.
- `src/features/products` owns product contracts, validation, and UI.
- `src/features/families` owns family contracts, hierarchy validation, and CRUD UI.
- `src/features/facets` owns facet contracts and their read-only UI.
- `src/features/variants` owns variant contracts and schema-driven form UI.
- `src/features/bundles` owns bundle contracts, validation, and nested editor UI.
- `src/features/markets` defines supported countries and their currencies.
- `src/features/packs` owns configurable pack contracts and exact price allocation.
- `src/features/commerce` owns price-card, promotion, and unavailability contracts,
  pure business rules, and the market management screens.
- `src/store` owns the Redux store, typed React Redux hooks, and catalog slices.
- `src/contexts` shares a small client-side user snapshot and sign-in/out actions.
- `src/services` separates HTTP, business decisions, fixture access, and the
  simulated transport. The repository validates unknown data before returning
  a domain object.
- `src/mock-data` contains public demo fixtures; UI components never import them.
- `src/lib` contains shared session utilities. `components/ui` contains small
  local React wrappers that apply Bootstrap button and input styles.
- `scripts` initializes the local demo key. `tests` exercises the HTTP and
  authorization boundaries together.

The Route Handlers run inside Next.js; there is no separate backend or database.
Existing mock transports add short delays so loading states are observable.
All mutable catalog data is held in memory: edits reset when the server restarts
and are not shared reliably across multiple server processes. This is not a
transactional database or an inventory/checkout system. Fixtures contain only
invented demo products, prices, and availability reasons.

The authenticated workspace uses a teal top bar, a left navigation rail, and
responsive Bootstrap content. The layout is inspired by the supplied reference;
no account names, addresses, environment identifiers, or other screenshot data
were reused.

## Phase 2: Products

All authenticated roles can view products. Admins and Merchandisers can create,
update, and delete; Analysts are read-only. This is a demo policy, enforced in
product Route Handlers as well as reflected in the UI. Route Handlers validate
request bodies, reject duplicate SKUs, return explicit errors, and disable
caching for user-specific responses.

`createEntityAdapter` stores product records by ID. The component keeps search,
filter, and page selection local because they are transient presentation state;
a memoized selector derives the visible records from normalized Redux state.
The form uses React Hook Form and Zod. Client-side validation improves feedback,
while the server repeats validation because requests are untrusted.

Create a family first, then use **Products > Create product** at `/products/new`.
A family is mandatory; products cannot be left unassigned.
Each product opens at `/products/{id}` with these tabs, in order:
**Details, Markets, Price Cards, Facets, Promotions, Availability**.
Details contains core product fields and a family dropdown; other tabs manage
only the opened product. The listing no longer contains inline edit forms.

The detail page loads through the product service on the server. Its tabbed
workspace is interactive. The
interactive catalog is a Client Component because it needs event handlers,
Redux dispatch, local form state, and asynchronous loading feedback. The Redux
store is created per provider instance rather than at module scope, avoiding
shared store state across server requests.

## Phase 3: Product Families

Families use a flat `parentId` relationship. Users can create, rename, reparent,
and delete family definitions, inspect their products, and move products
between existing families. Duplicate sibling names, missing parents, and
cycles are rejected. Move products and child families before deleting a family.
Products always retain a family; removing an assignment returns a conflict
and instructs the caller to move the product instead.

Admins and Merchandisers can change assignments; Analysts can browse. Both the
product and family Route Handlers validate family references and enforce
permissions. Family definitions use the same restart-reset in-memory storage
policy as other demo records.

## Phase 4: Variants and Facets

Facet definitions declare field type, requiredness, and type-specific
constraints. Use **Products > open a product > Facets** to assign
definitions to a product. The variant form renders only that product's assigned
fields; switching products resets the facet values. The server uses the same
assignments and rejects unassigned fields. Assignment changes that would
invalidate existing variants return a conflict instead of corrupting them.
Facet definitions themselves remain read-only fixtures.
Admins and Merchandisers can create variants; Analysts can browse them.

Facet and variant reads are page-local rather than Redux state because only
these screens consume them so far. Product records remain normalized in Redux.
The form uses React Hook Form for field state and submits a single validated
variant payload; facet definitions are not duplicated into UI-specific config.
Legacy shake fixtures retain their original facet assignments. New products
start without assigned facets unless chosen in the editor/API.

## Phase 5: Bundles

Bundles are non-configurable packs containing fixed product quantities and market-specific
SKU/currency settings. All authenticated roles can view them; Admins and
Merchandisers can create, edit, and delete. The API validates the full nested
payload, verifies referenced products exist, and rejects duplicate bundle SKUs
and market codes.

The form uses local state for in-progress composition edits because those draft
operations are confined to one editor. Saved bundle records use a normalized
Redux entity adapter because the workspace lists and updates them across CRUD
requests. This keeps transient form mechanics out of shared application state.
The server remains authoritative: it repeats Zod validation and product
reference checks, regardless of client-side validation.

Bundle contents are visible to read-only users through each row's
**Fixed contents** disclosure. Editors manage products, quantities, and
per-country SKU/enabled settings. Currency is fixed by the country.
Products and item identities must be unique within the bundle.

## Market catalog: markets, packs, prices, and unavailability

### Supported markets

| Code | Country       | Currency |
| ---- | ------------- | -------- |
| US   | United States | USD      |
| CA   | Canada        | CAD      |
| DE   | Germany       | EUR      |
| FR   | France        | EUR      |
| NL   | Netherlands   | EUR      |

**Markets** lists these fixed country definitions and provides an item/market/
date preview. EU is not treated as a country or currency. Products default to
all five markets; change their enabled countries in the product's Markets tab.
Bundles use their explicit enabled market configurations. Packs have their own
enabled-country list.

### Packs versus bundles

Create **families**, then **products**, then configurable **packs** or fixed
**bundles**. Packs contain selectable product groups with minimum/maximum
choices and a quantity per option. Group allocation percentages are whole
integers from 0 to 100 and must total exactly 100%. A group with a positive
price share must require at least one choice. Product options are unique
within each group. Quantities are positive integers up to 1,000. Pack SKUs
are case-insensitively unique, and at least one market must be enabled.
Neither packs nor bundles can contain other compositions.

A pack requires enough available distinct product options to meet **each
group's minimum selection**; the actual quote also validates every selected
product. A zero-share optional group can be skipped. A fixed bundle requires
**every** included product to be available. The composition itself must also
be active, market-enabled, and not explicitly unavailable.
Quantities describe composition, not stock counts;
there is no inventory reservation or stock-quantity calculation.

### Pack price distribution

Save a single retail/member **pack price card**, then select product options
under **Packs > Configure pack and distribute its price**. The server reads
the effective saved pack price; submitted prices are never trusted.
Each group receives its configured percentage of that total. The group's
amount is divided among its selected products in proportion to their quantities.
Retail and member amounts are allocated independently in integer minor units.

Both stages use largest remainders: floor each proportional share, then assign
remaining cents to the largest remainders, with saved group/option order
breaking ties. Allocations therefore sum exactly to the saved total.
For a 1.01 retail price, 70%/30% groups receive 0.71/0.30. Selecting quantities
2 and 1 in the first group yields line totals 0.47 and 0.24. Each quote line
reports `totalMinor`, `unitBaseMinor`, and `unitsWithExtraCent` for both tiers;
the latter counts units receiving one cent above the base unit amount.
Configuration quotes are previews, not saved carts or checkout orders.

### Price cards

Use **Price cards** to create retail/member prices for a product, pack, or
bundle in a selected market. Cards have a required start date and optional end
date. All dates are calendar dates interpreted in UTC; both endpoints are
**inclusive**. Two cards for the same item and market cannot overlap, even at
one endpoint. Schedule the next card on the following day.

Prices are integer minor units in the API (`4999` means `49.99`). The editor
accepts up to two decimal places without silently rounding. Prices range from
zero through 1,000,000.00; member price cannot exceed retail. Currency must
match the market. Missing effective pricing is explicitly shown as **no price
card**, never as zero. Availability and pricing are evaluated separately.
Pack/bundle prices are explicit offers, not sums of component prices.
Tax, VAT calculation, FX conversion, and subscriptions are excluded.

### Product promotions

Use the opened product's **Promotions** tab to create, edit, disable, or delete
scheduled discounts for a specific market. Discounts are either a whole
percentage from 1 through 100 or a positive fixed amount in the market currency.
Dates use inclusive UTC endpoints and an optional open-ended end date.
Enabled promotions for one product and market cannot overlap; disabled
promotions may overlap but are never applied. There is no stacking.

The commercial preview applies the effective discount independently to retail
and member prices. Percentage discount amounts round to the nearest minor unit
(half up); resulting prices floor at zero. Missing base prices remain missing.
Product promotions do not alter the independently priced packs or bundles that
contain them, or the pack allocation percentages.

### Unavailability

Use **Unavailability** to create, edit, or delete market-specific unavailable
periods with a reason. Start/end dates use the same inclusive UTC rules.
A blank end date means indefinitely unavailable. Multiple periods can overlap;
all applicable reasons are shown. Product periods propagate to fixed bundles
and can make pack group minimums impossible. Direct pack/bundle periods
override otherwise available components.

The market/date preview is available on all four commercial screens. Price
cards and unavailability lists filter by the selected market, but retain past
and future periods for editing. Saving a card or period selects its market and
item in the preview so the saved configuration remains visible.
A draft/archived product or draft composition
is unavailable regardless of dated rules. Product deletion is blocked while
variants, fixed bundles, pack options, prices, promotions, or unavailable periods reference it.
Pack/bundle deletion likewise requires clearing commercial references first.

### API and state boundaries

| Method | Endpoint                        | Purpose                                               |
| ------ | ------------------------------- | ----------------------------------------------------- |
| GET    | `/api/commerce`                 | Products, bundles, and commercial snapshot            |
| POST   | `/api/commerce/{kind}`          | Create configuration                                  |
| PUT    | `/api/commerce/{kind}/{id}`     | Replace configuration                                 |
| DELETE | `/api/commerce/{kind}/{id}`     | Delete configuration                                  |
| POST   | `/api/packs/{id}/configuration` | Quote selected options and allocate saved pack prices |
| POST   | `/api/families`                 | Create family                                         |
| PUT    | `/api/families/{id}`            | Edit or reparent family                               |
| DELETE | `/api/families/{id}`            | Delete unused leaf family                             |

`kind` is `pack`, `price-card`, `promotion`, or `unavailability`. Commercial writes return
`{ "records": { "packs": [], "priceCards": [], "promotions": [], "unavailability": [] } }`
with the current saved collections; DELETE returns 200 with that same shape.
The server generates IDs/timestamps. Unknown kinds/IDs return 404, malformed
fields return 400, invalid references return 422, and conflicts return 409.
All endpoints require authentication, enforce role permissions, and disable
caching. For example, a price-card request body is:

```json
{
  "target": { "kind": "product", "id": "product-1001" },
  "marketCode": "US",
  "currency": "USD",
  "retailMinor": 4999,
  "memberMinor": 3999,
  "validFrom": "2027-01-01",
  "validTo": null
}
```

End the fixture's existing open-ended US price card before creating this
example, or use PUT to replace that card.

A pack quote accepts `{ "marketCode": "CA", "date": "2026-06-15",
"selections": [{ "groupId": "...", "itemIds": ["..."] }] }` and returns
`{ "quote": { "packId": "...", "marketCode": "CA", "currency": "CAD",
"retailMinor": 13900, "memberMinor": 11900, "lines": [] } }`.
Supply exactly one selection record per group, including optional empty groups.
Unknown/duplicate selections, unavailable selected products, missing effective
prices, or out-of-range choice counts return explicit validation errors.
Any authenticated role can request a quote; the endpoint does not mutate data.

The commercial workspace keeps a validated page-local snapshot and applies
write responses directly; **Refresh** reloads external changes. Pure rules
are shared with unit tests without a Next.js server. This increment retains
the existing Axios boundary rather than adding a second request-cache layer.
The mock validates price conflicts immediately before its synchronous write,
but a real backend must enforce uniqueness, references, and period conflicts
transactionally across processes.

## Code and rendering flow

1. The login form uses React Hook Form and Zod. Validation runs in the browser
   for feedback and again on the server because browser input is untrusted.
2. Context invokes the Axios client. The Route Handler calls the service, which
   asks the repository for a demo user. An invalid login returns an explicit
   error; a valid login sets the session cookie and returns only safe user fields.
3. Middleware redirects requests without a valid session. The protected layout
   checks the session again, and the Admin page independently checks the role.
   Context and hidden UI are never the authorization authority.
4. The root Server Component reads the cookie and passes a user snapshot to the
   Client Component provider. Server Components are rendered on the server;
   Client Components can also be pre-rendered and then hydrated with event
   handlers in the browser.
   The sidebar navigation is a small Client Component because it uses
   Next.js 15 `usePathname` to mark the active route; the surrounding shell
   remains server-rendered.
5. The form's submitting state disables repeated clicks. On success, the
   provider updates its user and navigation refreshes server-rendered state.
   Logout clears the cookie, updates Context, and navigates to login.
6. Bundle edits update local draft state. Saving sends one validated
   bundle payload through the Axios client and API; successful responses update
   the normalized Redux collection.

Reading cookies makes the root layout request-dependent. This is simple for
the demo but means the root is not a fully static shell. Keep shared context
values stable to avoid unnecessary consumer renders, but measure before adding
more memoization. Props remain preferable for explicit parent-child data flow;
Context avoids repetitive prop passing for a small shared auth snapshot. Redux
Toolkit is used for normalized product and bundle state. RTK Query remains a
separate learning step for shared request caching and invalidation; the current
commercial screens deliberately use page-local snapshots and explicit refresh.

## Security boundaries

The JWT is **signed, not encrypted**: never put sensitive data in its claims.
The cookie is HTTP-only, SameSite=Lax, time-limited, and Secure in production.
The browser cannot read it through JavaScript. The test server and default
development server listen on loopback.

This demo deliberately lacks a real identity provider, hashed user passwords,
rate limiting, MFA, audit logging, complete CSRF defenses, and server-side
session revocation. Clearing the cookie on logout does **not** invalidate a
previously copied token. Use a trusted identity provider and an appropriate
revocable session design before handling real data. Middleware is an early
redirect, not a substitute for authorization at every data or mutation boundary.

## Verify

```powershell
npm run lint
npm run typecheck
npm run build
npm test                    # Unit and integration suites
npm run format:check
npm audit
```

Use `npm run test:unit` for fast, isolated schema tests without a build or
server. Use `npm run test:integration` to run only the HTTP integration suite.
The unit tests use Node 24's built-in test runner and native TypeScript support,
so no additional test framework is required. They cover login and product
normalization, product-specific facet selection, bundle configuration, packs,
market currencies, decimal price parsing, effective/overlapping price periods,
unavailability boundaries, and component-derived availability. Shared domain
modules use explicit `.ts` imports where needed for native Node execution;
`allowImportingTsExtensions` is enabled with `noEmit`. Node may emit a harmless
module-type detection warning because the application package does not declare
itself entirely ESM.

The integration tests require the production build. They start an isolated
loopback server on an OS-assigned port and use a test-only session key. They
cover anonymous access, bad credentials, all three roles, tampered/expired
cookies, logout, product/family/variant operations, bundle validation and CRUD,
commercial CRUD/permissions, concurrent price conflicts, protected market
screens, product-facet assignment conflicts, family CRUD/cycle/deletion rules,
six product tabs, server-authoritative pack quotes, and promotion conflicts.

## Interview discussion

**Why Context instead of Redux for auth?** A small, infrequently changed user
snapshot is convenient in Context. Context does not provide normalized data,
request caching, or fine-grained subscriptions by itself; Redux Toolkit and
RTK Query are better candidates for complex shared catalog and server state.
Neither mechanism enforces authorization.

**What is the repository pattern?** A repository shields the service from the
details and shape of a data source. It makes replacing the mock easier, at the
cost of an extra boundary. Avoid adding layers that do not clarify a real
responsibility.

**Why use an entity adapter?** Products are frequently looked up and updated
by ID. Normalization avoids nested duplicate copies and provides memoized
selectors; it does not replace server-side persistence or solve every cache
invalidation problem.

**Why keep table filters out of Redux?** Search text, status filter, and current
page are local to this screen and can be recreated. Redux is for shared domain
state, not a default home for every input value.

**Why validate twice?** Browser validation supports a better form experience;
the Route Handler is a trust boundary and must validate the incoming JSON
independently. TypeScript alone cannot validate runtime requests.

**Why keep parent IDs instead of nested family objects?** A flat relation
avoids duplicating child records and makes assignment/lookup straightforward.
The view can derive a tree from that normalized relation when it needs to
render hierarchy.

**Why keep composition drafts local?** Product quantities and group choices
belong to one editor until saved. Local state keeps these transient form
updates out of Redux, which remains responsible for saved bundle records.
A reducer can be introduced if draft transitions become more complex.

**What is schema-driven UI?** A data description determines which controls
and validation rules to render. It reduces duplicated field logic, but schemas
must be validated and versioned carefully so old variant data remains readable.

**Why `interface` for a user and `type` for a role?** An interface expresses an
object contract and can be extended; a type alias can represent a union such as
the allowed roles. Both are erased at runtime, so Zod validates external data.

**Middleware, Route Handler, or Server Action?** Middleware runs before matched
routes and is useful for early redirects. A Route Handler exposes an explicit
HTTP API, which this Axios-based demo uses. A Server Action is another way to
perform a server-side mutation from a React form. Every option still needs
server-side input validation and authorization.

**Common mistakes:** trusting client state, assuming a signed token is encrypted
or revocable, skipping server validation, caching user-specific output
incorrectly, and adopting an unsupported dependency because it was once LTS.
Future refactoring should replace demo authentication with a real provider,
centralize permissions as catalog features arrive, and add revocation and
security controls rather than extending the public fixture scheme.
