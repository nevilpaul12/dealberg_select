# DealBerg Select: System Design & Status Report

> **As of:** 26 Nov 2026 · branch `dev` · commit `1d30ccb`
> **Measured against:** the requirements in [src/KNOWLEDGE.md](../src/KNOWLEDGE.md), plus the code,
> `reference/DealBerg Select DB Schema.pdf` and the Postman collection.
> **What this is:** how the system works today, how each requirement is covered, what's missing,
> designs for the missing parts, and how to reach high availability, 1M users and sub-100 ms fetches.

---

## 0. Summary

- **What's built is solid.** Login, the product catalogue, cart, checkout, orders, and org/user
  administration are well layered and secure, with exact money maths and correct concurrency handling.
- **Against the KNOWLEDGE.md requirements, about 35% is complete.** The features that make Select
  *Select* are not built yet: **catalogs (org/team offers), teams, the 2-hour price challenge,
  BYOD reimbursement, the transaction/cashback ledger, and order emails**.
- **Non-functional requirements are not met yet.** It's a single server (no high availability),
  there are known bottlenecks before 1M users, and the <100 ms target isn't measured. The
  architecture is stateless, though, so all three are reachable without a rewrite.
- **Launch blocker:** login codes aren't emailed in production (`sendLoginCode()` throws).
- **Next three to build:** (1) email delivery + outbox, (2) teams + catalogs + price resolution,
  (3) the price-challenge backend with a 2-hour SLA. Full list in §12.

---

## 1. Requirements traceability

Legend: ✅ done · 🟡 partial · ❌ not started

### 1.1 Functional requirements

| # | Requirement (from KNOWLEDGE.md) | Status | What exists / what's missing |
|---|---|---|---|
| FR1 | Employees log into the portal | 🟡 | Email-OTP login, domain → org membership, JWT session ✅. **Codes are not emailed in production** ❌ |
| FR2 | View products | ✅ | Home, shop, brand and product pages; search, filters, facets (from the products API) |
| FR3 | Check his profile | ✅ | `/account`, `GET/PATCH /api/me`, addresses |
| FR4 | Order a product | ✅ | Cart (guest + server), checkout with a live price/stock re-check, order snapshots. Payment = method recorded only |
| FR5 | See **catalogs** (offers available to his org) | ❌ | No catalog tables, no per-org pricing. Everyone sees the same price. **Design: §5** |
| FR6 | **Teams** (tech, ops, finance…), admin assigns catalogs team-wise | ❌ | No team tables. **Design: §5.1** |
| FR7 | Edge case: user in **2–3 catalogs** with different prices for the same product | ❌ | **Design: §5.3** (price-resolution rule) |
| FR8 | Edge case: user in **2 teams** | ❌ | **Design: §5.1** (many-to-many membership) |
| FR9 | **Price challenge**: paste a competitor URL and challenge the price | 🟡 | Full UI exists, but it's stored in **browser localStorage only** (`src/lib/challenges.ts`). The pricing team never sees it. **Design: §6** |
| FR10 | Respond to a challenge **within 2 hours** | ❌ | Only a UI constant (`APPROVAL_WINDOW_MS`). No queue, SLA timer, alerts or notification |
| FR11 | See order items | ✅ | `/orders`, `/orders/[id]`, line snapshots |
| FR12 | **Track shipments**: reuse the existing tracking system | ❌ | Select has its **own** order state machine. No integration with backend-api's orders/shipments yet. **Design: §8** |
| FR13 | **BYOD**: pay full price, company reimburses later | ❌ | **Design: §7.2** |
| FR14 | **Order confirmation email** | ❌ | No email sending at all. **Design: §9** |
| FR15 | **Invoice / bill** email | ❌ | **Design: §9** |
| FR16 | Purchase history per employee, visible to the org **and** DealBerg | 🟡 | Orders exist and admins can filter by `userId` / `orgId` via the API. No org-admin UI, no reports |
| FR17 | **Transaction log**: spend, cashback, everything, for org and DealBerg | ❌ | No ledger, no cashback concept. **Design: §7.1** |
| FR18 | Org admins manage their employees | 🟡 | API ✅ (scoped to own org). No UI |
| FR19 | DealBerg staff manage everything | 🟡 | API ✅. Console spec in [super-admin-app-spec.md](super-admin-app-spec.md), not built |

**Count:** 4 done · 6 partial · 9 not started → **about 35% of the stated requirements.**

### 1.2 Non-functional requirements

| # | Requirement | Status | Detail |
|---|---|---|---|
| NFR1 | Highly available | ❌ | One process, no load balancer, no redundancy. §10 |
| NFR2 | 1 million users without problems | ❌ (not yet) | Data volume is fine. Connection pooling, per-instance caches, search, rate limiting and spike handling are not. §11 |
| NFR3 | Fetch time < 100 ms | 🟡 unmeasured | Warm catalogue reads are in-memory and very likely fast. Cold starts and checkout are not. Catalogs make prices **per user**, which changes the caching strategy. §11.4 |

---

## 2. How the system works today

```
                         ┌──────────────────────────────────────────────────────────┐
  Browser                │  dealberg_select  (ONE Next.js 16 app, Node runtime)      │
  ───────                │                                                          │
  React 19 pages ───────▶│  src/proxy.ts      optimistic "has a valid JWT?" check     │
  (Server Components     │        ▼                                                  │
   + Client Components)  │  app/**/page.tsx   Server Components: first paint          │
  lib/api.ts ───────────▶│  app/api/**/route.ts  REST API (24 route files)           │
  (fetch /api/*,         │        ▼                                                  │
   cookie sent auto)     │  server/http.ts    route() wrapper, error envelope, zod    │
                         │  server/auth/*     OTP, JWT cookie, guards                  │
                         │  server/services/* business rules + state machines         │
                         │  server/catalog/*  in-memory product snapshot (5 min SWR)   │
                         └────────┬─────────────────────────┬─────────────────────────┘
                                  │ Prisma 7 + pg pool       │ fetch (no-store, timeouts)
                                  ▼                          ▼
                         ┌──────────────────┐     ┌────────────────────────────────┐
                         │  PostgreSQL      │     │  DealBerg products API         │
                         │  8 tables        │     │  PRODUCTS_URL (read-only)      │
                         └──────────────────┘     └────────────────────────────────┘

  Related systems in this workspace (not yet integrated with Select):
   backend-api (Express + Sequelize + MySQL): orders, shipments, invoice, catalog,
     dedicatedProducts, budget, costCenters, coupons, notification ...
   dealberg_admin_gatsby: internal admin portal (orders, shipments, POs)
```

**Design decisions that are already right:**

1. **Modular monolith.** Route → validator → service → Prisma. One deployable, clean seams.
2. **External catalogue.** Products, brands and categories come from `PRODUCTS_URL`. A 5-minute
   in-memory snapshot serves browsing, and checkout re-reads each product **live**.
3. **Order lines are snapshots** (name, SKU, image, MRP, price, tax at purchase time).
4. **Stateless sessions, authorisation checked against the DB on every request.** Suspensions
   and deactivations take effect immediately, and any server can serve any user, which is what
   makes horizontal scaling possible.
5. **One response envelope** (`{data, meta}` / `{error}`).

### 2.1 Request lifecycle: placing an order

```
POST /api/orders
 │ route()            every throw → correct HTTP status + envelope
 │ requireUser()      JWT verify → SELECT user+org → active? org ACTIVE?
 │ parseBody(zod)     400 with per-field details
 │ placeOrder()
 │   ├─ address must belong to this user
 │   ├─ load cart (or "buy now" items)
 │   ├─ Promise.all(getLiveProduct)   ← network calls OUTSIDE the transaction
 │   ├─ stock / availability check    → 409 { items: [...problems] }
 │   ├─ priceLine() with Decimal      GST-inclusive, ROUND_HALF_UP
 │   └─ $transaction
 │        ├─ INSERT order + order_items
 │        └─ DELETE cart rows; count mismatch → rollback (stops double-submit)
 └─ 201 { data: order }
```

Once catalogs exist (§5), the `priceLine()` step changes. It will resolve each line's
**effective price for this user** before pricing it.

---

## 3. Completion scorecard (what's built)

These are estimates from reading the code. There are no automated tests.

| Area | Status | Est. |
|---|---|---|
| DB schema & migrations (current scope) | 8 tables, 4 migrations, seed | **95%** |
| Auth (OTP + session) | Done. Email delivery missing | **85%** |
| Organisations / Users / Addresses APIs | Complete, with role scoping | **100%** |
| Cart | Guest + server + merge on login | **100%** |
| Catalogue integration | Snapshot, search, facets, live checkout re-read | **90%** |
| Orders (own workflow) | Checkout, list, detail, cancel, admin status | **90%** |
| Storefront UI | All shopper pages | **85%** |
| **Teams** | — | **0%** |
| **Catalogs + per-user pricing** | — | **0%** |
| **Price challenges** | UI only, localStorage | **20%** |
| **BYOD + reimbursement** | — | **0%** |
| **Transaction ledger + cashback** | — | **0%** |
| **Emails (confirmation, invoice)** | — | **0%** |
| **Tracking integration (backend-api)** | — | **0%** |
| Payments gateway | Method recorded only | **10%** |
| Super admin / org admin UIs | Spec only / nothing | **5% / 0%** |
| Tests · CI/CD · deploy config · observability | — | **0–5%** |
| Rate limiting | OTP only | **25%** |

**Overall:** the code that exists is good quality. About **35% of the stated requirements** are
met, and **production readiness is about 25%**.

---

## 4. Database

### 4.1 Current tables: 8

The schema PDF lists 10. `products`, `brands` and `categories` were deliberately dropped (migration
`20261123102308_external_catalogue`) because the catalogue is external. `otp_codes` was added for login.

| # | Table | Purpose | Key constraints / indexes |
|---|---|---|---|
| 1 | `organizations` | Partner companies | `gstin` unique, `domain_id` unique, index `status` |
| 2 | `org_domains` | Email domain → org | `domain` unique |
| 3 | `users` | Everyone who signs in | `email` unique, `phone` unique, index `org_id` |
| 4 | `addresses` | User + org addresses | index `user_id` |
| 5 | `cart` | Server cart lines | unique (`user_id`, `product_id`) |
| 6 | `orders` | Order header | `order_number` unique, index (`user_id`, `placed_at`), index `status` |
| 7 | `order_items` | Line snapshots | index `order_id`, `product_id` |
| 8 | `otp_codes` | Hashed login codes | index (`email`, `created_at`) |

### 4.2 Tables the requirements need: +11 (→ 19 total)

| # | New table | For | Section |
|---|---|---|---|
| 9 | `teams` | FR6 | §5.1 |
| 10 | `team_members` | FR6, FR8 (many-to-many) | §5.1 |
| 11 | `catalogs` | FR5 | §5.2 |
| 12 | `catalog_products` | FR5, FR7 | §5.2 |
| 13 | `catalog_audiences` | FR5, FR6 (org / team / user targeting) | §5.2 |
| 14 | `price_challenges` | FR9, FR10 | §6 |
| 15 | `transactions` (ledger) | FR16, FR17 | §7.1 |
| 16 | `reimbursements` | FR13 | §7.2 |
| 17 | `outbox_events` | FR12, FR14, FR15 (reliable emails + sync) | §9 |
| 18 | `invoices` | FR15 (if Select issues invoices, see §9.2) | §9 |
| 19 | `audit_log` | Who changed what (admins) | §12 |

**Columns to add to existing tables:**

| Table | New columns |
|---|---|
| `orders` | `purchase_type` (`STANDARD` \| `BYOD`), `external_order_ref` (backend-api id), `tracking_status`, `tracking_updated_at` |
| `order_items` | `list_price` (price before any offer), `discount_amount`, `catalog_id` (which catalog gave the price), `price_challenge_id` |

### 4.3 Entity relationships (current + proposed)

```
organizations 1──* org_domains
organizations 1──* users
organizations 1──* teams ──* team_members *──1 users        (user can be in many teams)
organizations 1──* catalogs
catalogs      1──* catalog_products          (product_id → external API)
catalogs      1──* catalog_audiences ──▶ ORG | team | user
users         1──* cart · addresses · orders · price_challenges · transactions
orders        1──* order_items ──▶ catalog? · price_challenge?
orders        1──0..1 reimbursements          (BYOD only)
orders        1──* transactions               (PURCHASE, REFUND, CASHBACK…)
```

---

## 5. Teams, catalogs and price resolution (FR5–FR8)

### 5.1 Teams: yes, you need team tables

A user can be in **several** teams, so a `team_id` column on `users` won't work: it holds only
one. Use a join table:

```prisma
model Team {
  id        BigInt   @id @default(autoincrement())
  orgId     BigInt   @map("org_id")
  name      String   @db.VarChar(100)      // "Tech", "Operations", "Finance"
  createdAt DateTime @default(now()) @map("created_at")
  @@unique([orgId, name])
  @@map("teams")
}

model TeamMember {
  teamId    BigInt   @map("team_id")
  userId    BigInt   @map("user_id")
  isPrimary Boolean  @default(false) @map("is_primary") // for reporting (see below)
  addedAt   DateTime @default(now()) @map("added_at")
  @@id([teamId, userId])                 // can't join the same team twice
  @@index([userId])                      // "which teams is this user in?"
  @@map("team_members")
}
```

**Rules:**
- A team belongs to one org, and only that org's users can join it (check in the service, not just the UI).
- **User in two teams (FR8):** they get the **union** of both teams' catalogs (§5.3 handles the
  overlapping prices).
- **Reporting by team:** a user in two teams would be counted twice in "spend by team". Attribute
  each purchase to the team **whose catalog gave the price** (`order_items.catalog_id` → its
  audience). If no team catalog applied, use the user's `is_primary` team.
- Admins add people to a team in bulk (CSV upload or multi-select). Catalogs are then assigned to the team, not to people one by one.

### 5.2 Catalogs

A **catalog** is a named set of offers for an organisation, aimed at the whole org, some teams,
or specific people, and optionally limited to a date window.

```prisma
model Catalog {
  id          BigInt    @id @default(autoincrement())
  orgId       BigInt    @map("org_id")
  name        String    @db.VarChar(150)  // "Diwali 2026 — Finance"
  description String?
  startsAt    DateTime? @map("starts_at")
  endsAt      DateTime? @map("ends_at")
  isActive    Boolean   @default(true) @map("is_active")
  priority    Int       @default(0)       // tie-breaker in §5.3
  createdById BigInt    @map("created_by_id")
  @@index([orgId, isActive])
  @@map("catalogs")
}

model CatalogProduct {
  catalogId   BigInt   @map("catalog_id")
  productId   BigInt   @map("product_id")         // external products API id
  priceType   CatalogPriceType @map("price_type") // FIXED | PERCENT_OFF
  value       Decimal  @db.Decimal(12, 2)          // ₹ price, or % off the member price
  maxQtyPerUser Int?   @map("max_qty_per_user")    // optional limit
  @@id([catalogId, productId])
  @@index([productId])
  @@map("catalog_products")
}

model CatalogAudience {
  id        BigInt  @id @default(autoincrement())
  catalogId BigInt  @map("catalog_id")
  target    AudienceType                 // ORG | TEAM | USER
  teamId    BigInt? @map("team_id")      // set when target = TEAM
  userId    BigInt? @map("user_id")      // set when target = USER
  @@index([catalogId])
  @@index([teamId])
  @@index([userId])
  @@map("catalog_audiences")
}
```

**A user is eligible for a catalog when** the catalog is in their org, it's active, now is inside
`startsAt..endsAt`, and at least one audience row matches: `ORG`, a team they belong to, or them
personally.

There are no catalog *product* rows to sync, because products stay external. A catalog only stores
the product id and the offer. If the product disappears from the products API, the offer is simply
ignored.

> **Check first:** backend-api already has `catalog`, `catalogue`, `dedicatedProducts`, `budget`
> and `costCenters` modules. Before building §5.2, confirm with the backend team whether these
> are the same concept for dealberg.com corporate clients. If they are, Select should read from
> them rather than create a second source of truth (the same reasoning as the external products API).

### 5.3 Same product in 2–3 catalogs (FR7)

Example: Rahul is in **Tech** and **Finance**. A laptop's member price is ₹64,990. The org-wide
catalog offers ₹62,000, the Tech catalog ₹59,500, and the Finance catalog 10% off (₹58,491).

**Recommended rule: one product, one price, and the best one wins.**

```
candidates = [ member price ]
           + [ price from each eligible catalog that contains the product
               and whose per-user quantity limit isn't used up ]
           + [ approved price challenge for this user + product, if still valid ]

effective  = lowest candidate
tie-break  = higher catalogs.priority, then the older catalog
```

Rahul sees **one** card at **₹58,491** with a badge "Finance team offer · save ₹6,499".
Product detail can show "Also available: Tech offer ₹59,500" for transparency.

**Why one card and not two:**
- Two cards for the same product clutter search, and they make the cart ambiguous: the cart is
  unique per (user, product).
- Nobody wants the higher price. Showing it as a separate buyable option only invites mistakes.
- One deterministic function, `resolvePrice(user, productId)`, is easy to **unit test** and is used
  everywhere: listing, cart, checkout.

**Where the rule runs, and what gets saved:**
- Listing and cart: resolved for display (cached, §11.4).
- **Checkout: always resolved again, live**, using the same function. Never trust a price from the browser.
- `order_items` saves `list_price`, `unit_price`, `discount_amount`, `catalog_id` and
  `price_challenge_id`, so the org can later see **which offer funded each discount**.

**When "lowest wins" is NOT right:** if a catalog is **company-funded with a budget** (e.g.
"Finance team: company pays 50% up to ₹20,000/year"), the employee may want to save that budget
for later. In that case let the user pick the offer at add-to-cart, and store `catalog_id` on the
cart row. Decide this before building. It's listed in §13.

---

## 6. Price challenge with a 2-hour SLA (FR9, FR10)

```prisma
model PriceChallenge {
  id              BigInt   @id @default(autoincrement())
  userId          BigInt   @map("user_id")
  orgId           BigInt   @map("org_id")
  productId       BigInt   @map("product_id")
  quantity        Int
  ourUnitPrice    Decimal  @map("our_unit_price") @db.Decimal(12, 2)   // effective price when raised
  competitorUrl   String   @map("competitor_url") @db.VarChar(1000)
  competitorPrice Decimal? @map("competitor_price") @db.Decimal(12, 2)
  note            String?
  status          ChallengeStatus  // SUBMITTED | IN_REVIEW | APPROVED | REJECTED | EXPIRED | WITHDRAWN
  approvedPrice   Decimal? @map("approved_price") @db.Decimal(12, 2)
  offerValidUntil DateTime? @map("offer_valid_until")   // e.g. 48 h to buy at the approved price
  reviewedById    BigInt?  @map("reviewed_by_id")
  slaDueAt        DateTime @map("sla_due_at")           // createdAt + 2 h
  respondedAt     DateTime? @map("responded_at")
  createdAt       DateTime @default(now()) @map("created_at")
  @@index([status, slaDueAt])     // the pricing team's queue, oldest deadline first
  @@index([userId, createdAt])
  @@map("price_challenges")
}
```

**Flow:**

```
Employee submits URL ─▶ SUBMITTED (slaDueAt = now + 2h) ─▶ notify pricing team (email/Slack)
                                   │
            pricing team opens ─▶ IN_REVIEW
                                   ├─▶ APPROVED (approvedPrice, offerValidUntil) ─▶ email employee
                                   │      └─ resolvePrice() includes it as a candidate (§5.3)
                                   ├─▶ REJECTED (reason) ─▶ email employee
   no answer by slaDueAt ─────────▶ escalate at T-30 min; mark breach at T+0 (stays open)
   offerValidUntil passes ────────▶ EXPIRED
```

**What makes the 2-hour promise real:**
- A **queue screen** in the super admin console, sorted by `slaDueAt`, with a countdown.
- A **worker job every minute** that alerts at 30 min remaining and records breaches.
- A **metric**: "% answered within 2 h", shown on the dashboard. You can't keep a promise you don't measure.
- Business hours: decide whether the 2 h clock runs at night (§13).

**Security:** if the server ever fetches the competitor URL (e.g. to read its price), that's an
**SSRF risk** (someone pastes `http://169.254.169.254/...`). Allowlist domains (amazon.in,
flipkart.com, croma.com …), block private IPs, and set short timeouts.

---

## 7. Money: ledger, cashback, BYOD (FR13, FR16, FR17)

### 7.1 Transaction ledger

The org and DealBerg both need to answer "how much did each employee spend, how much cashback was
given, what was refunded". Use an **append-only ledger**. Rows are never updated or deleted, and
mistakes are corrected with a new reversing row. This is the standard accounting pattern, and it
gives you a full history for free.

```prisma
model Transaction {
  id         BigInt   @id @default(autoincrement())
  userId     BigInt   @map("user_id")
  orgId      BigInt   @map("org_id")
  orderId    BigInt?  @map("order_id")
  type       TxnType  // PURCHASE | REFUND | CASHBACK_EARNED | CASHBACK_REVERSED | CASHBACK_REDEEMED | REIMBURSEMENT
  amount     Decimal  @db.Decimal(12, 2)   // + money in to the employee's favour, − out
  catalogId  BigInt?  @map("catalog_id")
  meta       Json?
  createdAt  DateTime @default(now()) @map("created_at")
  @@index([orgId, createdAt])
  @@index([userId, createdAt])
  @@index([orderId])
  @@map("transactions")
}
```

- Write ledger rows **in the same DB transaction** as the event that causes them (order placed,
  order cancelled, cashback granted), so the ledger can never disagree with the orders.
- **Cashback** is not defined in KNOWLEDGE.md (who funds it, %, when it's earned, can it be spent).
  The ledger supports any answer. Earn it on **delivery**, not on order, so cancellations don't
  need clawbacks (§13).
- **Reports** (org admin + DealBerg): spend per employee / team / month, savings per catalog,
  cashback given. Run them on a **read replica** or nightly roll-up tables so they never slow the storefront.

### 7.2 BYOD: pay full price, the company reimburses

```
Employee orders with purchase_type = BYOD
   → pays full price online (needs the payment gateway, §12 P0)
   → order delivered (status from the tracking system, §8)
   → reimbursements row created: REQUESTED
   → org admin reviews → APPROVED / REJECTED
   → company pays the employee outside Select (payroll) → admin marks PAID + reference
   → ledger: REIMBURSEMENT row; both org and DealBerg see the full trail
```

```prisma
model Reimbursement {
  id           BigInt  @id @default(autoincrement())
  orderId      BigInt  @unique @map("order_id")   // one claim per order
  userId       BigInt  @map("user_id")
  orgId        BigInt  @map("org_id")
  amount       Decimal @db.Decimal(12, 2)
  status       ReimbursementStatus  // REQUESTED | APPROVED | REJECTED | PAID
  decidedById  BigInt? @map("decided_by_id")
  paidAt       DateTime? @map("paid_at")
  reference    String? @db.VarChar(100)          // payroll / UTR reference
  createdAt    DateTime @default(now()) @map("created_at")
  @@index([orgId, status])
  @@map("reimbursements")
}
```

Open question: is "full price" the **MRP** or the **member price**? (§13)

---

## 8. Shipment tracking: reuse the existing system (FR12)

KNOWLEDGE.md says tracking is "already built in another system". In this workspace that's
**backend-api** (Express + MySQL). Its routes include `orders/create`, `shipment/create`,
`updateTrackingDetails/:shipmentId`, `order-status/:refno` and `downloadInvoicePDF/:shipmentId`.
I only read route names, not the contracts, so confirm them with the backend team.

**Proposed integration:**

```
Select places order ─(same DB txn)─▶ outbox_events: ORDER_PLACED
        worker ─▶ POST backend-api /orders/create ─▶ store orders.external_order_ref
backend-api status changes ─▶ webhook POST /api/integrations/order-status (signed, idempotent)
        (fallback: worker polls /order-status/:refno every few minutes for open orders)
        ─▶ update orders.tracking_status ─▶ email the employee on SHIPPED / DELIVERED
```

- Select's own `orders.status` state machine then becomes a **mirror** of the real fulfilment
  status. Keep the admin `PATCH /status` endpoint only as a manual override.
- Use a **webhook signature** (HMAC with a shared secret) and an **idempotency key** (event id),
  so a replayed or duplicated webhook can't corrupt state.

---

## 9. Emails: order confirmation and invoice (FR14, FR15)

### 9.1 Reliable sending: the outbox pattern

Sending an email inside the checkout request is fragile. If the email provider is slow, checkout
is slow, and if it fails after the order is saved, the email is lost. Instead:

1. In the **same DB transaction** that creates the order, insert `outbox_events` (`ORDER_PLACED`, payload).
2. A **worker** (cron every few seconds, or a queue such as SQS) reads pending events, sends via
   **SES/SendGrid**, and marks them sent. Failures retry with backoff, and after N failures it alerts.
3. The same outbox carries login codes, challenge updates, reimbursement updates, and the
   backend-api sync from §8.

### 9.2 Invoice / bill

A GST tax invoice is issued by whoever **sells and ships**. backend-api already has invoice PDF
generation per shipment (`downloadInvoicePDF/:shipmentId`, using pdfmake). So:
- **At order time**, Select emails an **order confirmation** (items, prices, savings, address). It's not a tax invoice.
- **At shipment**, the tracking webhook brings the invoice reference, and Select emails the
  **tax invoice** PDF from backend-api (or a link to it).
- Only build an `invoices` table and PDF generation in Select if the business confirms Select is the invoicing entity (§13).

---

## 10. High availability (NFR1) and load balancing

**Today:** no deployment config in the repo, so it's one `next start` process with **no load
balancer and no redundancy**. If it crashes, the site is down.

**Already HA-friendly:** the app is **stateless**. Sessions are signed cookies, durable state is in
Postgres, and the only per-instance state is the catalogue snapshot, which is a cache.

**Target:**

| Layer | HA setup |
|---|---|
| Edge | CDN + WAF (CloudFront / Cloudflare) |
| Load balancer | ALB (or Vercel's built-in), health check on a cheap `/api/health/live` |
| App | **≥ 2 instances across 2 availability zones**, rolling deploys, autoscaling |
| Database | Managed Postgres **Multi-AZ** with automatic failover, point-in-time backups |
| Cache | Redis with a replica |
| Workers | ≥ 2 (outbox, SLA timer, catalogue rebuild). Jobs are idempotent so a double run is harmless |
| External products API | Already tolerated for **browsing** (a stale snapshot keeps serving). **Checkout** fails fast with a clear message, behind a circuit breaker |

Self-hosting several Next.js instances also needs a shared `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`,
a deployment ID and a shared cache handler. See
`node_modules/next/dist/docs/01-app/02-guides/self-hosting.md`.

**Suggested targets:** 99.9% uptime (≈ 43 min/month), RPO ≤ 5 min (PITR), RTO ≤ 30 min.

---

## 11. Scale (NFR2) and speed (NFR3)

### 11.1 Capacity maths

These are assumptions, so replace them with analytics later.

| | Value |
|---|---|
| Registered users | 1,000,000 |
| Daily active (10%) | 100,000 |
| Requests / active user / day | ~30 |
| Average | ≈ **35 req/s** |
| Normal peak (10×) | **≈ 350 req/s** |
| Sale spike (50–100×) | **≈ 2,000–3,500 req/s** |
| Orders / day | ~5,000. Tiny for Postgres |

1M users is **not a big-data problem**. One well-sized Postgres holds this easily. The risks are
**spikes, DB connections, per-user pricing cost, the external products API, and abuse**.

### 11.2 Bottlenecks found in the code

| # | Bottleneck | Fix |
|---|---|---|
| **B1** | `issueCode()` runs `DELETE … WHERE created_at < now()-1day` on **every** OTP request, with no index on `created_at` alone. That's a full scan in the login path | Move the cleanup to a cron job and add `@@index([createdAt])` |
| **B2** | Each instance has its own `pg` pool (default 10). 20 instances → 200 connections, and Postgres's default max is ~100 | **PgBouncer / RDS Proxy** (transaction pooling) |
| **B3** | Catalogue snapshot is **per instance**. Every cold start rebuilds it (dozens of paged calls, 45 s timeouts) | Build it **once** in a worker and store it in **Redis**. Instances read Redis |
| **B4** | `ILIKE '%q%'` user/org search → full table scan | `pg_trgm` GIN indexes |
| **B5** | Offset pagination on big admin lists | Keyset pagination (`WHERE id < :last ORDER BY id DESC`) |
| **B6** | Checkout calls the products API **per line**, with a 20 s timeout | 3–5 s timeout + 1 retry + circuit breaker. Ask for a batch endpoint |
| **B7** | Catalogue search is a linear JS scan | Fine at 1.5k products. Use Meilisearch/Typesense/OpenSearch past ~50k |
| **B8** | `/api/health` runs `COUNT(*)` on two tables | `/health/live` (no DB) + `/health/ready` (`SELECT 1`) |
| **B9** | Order-number collision isn't retried | Retry once on Prisma `P2002` |

### 11.3 Rate limiting

**What exists:** per-email OTP limits in Postgres (60 s cooldown, 5 codes/hour, 5 guesses, 10-min expiry).

**What's missing:** per-IP limits (one attacker can request codes for 10,000 emails, which costs
money once emails send and reveals which emails are members), limits on every other endpoint, and
bot protection on login.

```
Layer 1  CDN/WAF            per-IP coarse limits, bot score
Layer 2  proxy.ts + Redis   sliding window by route class:
           auth 10/10min/IP · writes 60/min/user · reads 300/min/IP
           price challenges 10/day/user · admin 120/min/user
Layer 3  otp.ts (existing)  per-email backstop: keep it
```

An in-memory counter doesn't work behind a load balancer (each instance counts separately), so
**Redis is required**.

### 11.4 Hitting < 100 ms (NFR3)

**First, define it.** Target: **p95 server response time < 100 ms for page loads and read APIs,
measured in-region.** Exempt **checkout and other writes** (target p95 < 500 ms), because checkout
deliberately calls the external products API live, and that call alone can exceed 100 ms.

**Where it stands today (estimates; nothing is measured yet):**
- Warm catalogue reads come from memory, plus 1 indexed auth query (~1–5 ms in-region). These are
  **likely well under 100 ms.**
- Cold snapshot build: **seconds** (B3). Checkout: depends on the products API.

**The catch catalogs introduce:** prices become **per user**, so you can't cache a whole product
page at the CDN anymore. Rahul and Priya see different prices. The approach is to split shared
data from personal data:

```
Product data (same for everyone)          Personal price (per user)
  ─ cached: 'use cache' + cacheLife,        ─ resolvePrice() result cached in Redis
    CDN-friendly static shell                 key = hash(user's eligible catalog ids)
  ─ rendered instantly                        → users with the same team set share one entry
                                            ─ streamed into the page inside <Suspense>,
                                              or one small batch call /api/prices?ids=…
                                            ─ invalidated by a version bump when a catalog,
                                              its products, or team membership changes
```

Keying the price cache by the **set of catalogs** rather than by user is the important trick. An
org with 50,000 employees in 6 teams might have only a few dozen distinct catalog sets, so the
cache hit rate stays very high.

**Other speed work, in order of payoff:**
1. Next 16 **Cache Components** (`cacheComponents: true`, `'use cache'` + `cacheLife`) for the
   shared parts. Read `node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md` first.
2. Shared snapshot in Redis (B3), so there are no cold rebuilds.
3. Co-locate the app, Postgres and Redis in **one region** (ap-south-1, Mumbai, where the S3 buckets already are).
4. Images via the CDN with long cache headers. `priority` only on the hero image.
5. **Measure.** Add server timing logs, Web Vitals, and a p95 dashboard. Load-test before every sale.

### 11.5 Target architecture

```
  Users ─▶ CDN + WAF ─▶ Load balancer ─▶ Next.js ×N (stateless, 2+ AZs, autoscale)
                                              │        │         │
                         ┌────────────────────┘        │         └──────────────┐
                         ▼                             ▼                        ▼
                 Redis (rate limits,            PgBouncer ─▶ Postgres     Products API
                  catalogue snapshot,                       primary (Multi-AZ)  (circuit breaker)
                  price cache, cache tags)                  + read replica
                         ▲                                   (reports, admin)
                         │
                 Workers: outbox (emails, backend-api sync) · SLA timer · catalogue rebuild
                          · OTP cleanup · nightly report roll-ups
                         │
                         ▼
                 SES / SMS · backend-api (orders, shipments, invoices) · S3 (uploads)
                 Observability: Sentry · structured logs · metrics · alerts
```

### 11.6 Staged plan

| Stage | Users | Add |
|---|---|---|
| **1. Launch** | ≤ 50k | Emails + outbox, catalogs/teams, challenges, payments, tests + CI, 2 instances + LB, Multi-AZ Postgres, Redis rate limits, B1/B6/B8/B9, Sentry |
| **2. Growth** | 50k – 300k | PgBouncer (B2), shared snapshot (B3), price cache (§11.4), `pg_trgm` (B4), Cache Components, read replica for reports |
| **3. Scale** | 300k – 1M+ | Autoscaling, keyset pagination (B5), search engine (B7), load tests before sales, inventory reservation with the products team |

---

## 12. What to build next

| Priority | Item | Covers | Size |
|---|---|---|---|
| **P0** | Email delivery (SES/SendGrid) + `outbox_events` worker | FR1, FR14 | S–M |
| **P0** | Teams + catalogs + `resolvePrice()` used everywhere, with unit tests | FR5–FR8 | L |
| **P0** | Price-challenge backend + pricing queue + 2 h SLA job + notifications | FR9, FR10 | M |
| **P0** | Test suite (Vitest) for pricing, price resolution, state machines, checkout + GitHub Actions CI | quality | M |
| **P1** | Tracking integration with backend-api (push orders, status webhook) | FR12 | M (+ cross-team) |
| **P1** | Transaction ledger written alongside orders + spend reports | FR16, FR17 | M |
| **P1** | Payment gateway (Razorpay) + signed webhooks + idempotency | FR4, FR13 | L |
| **P1** | Deployment: 2 instances, LB, Multi-AZ DB, staging environment | NFR1 | M |
| **P1** | Redis rate limiting + Turnstile on login, plus B1/B6/B8/B9 | NFR2, security | S |
| **P1** | Observability: Sentry, JSON logs, p95 latency dashboard, uptime alerts | NFR1, NFR3 | S |
| **P2** | BYOD + reimbursements (needs payments) | FR13 | M |
| **P2** | Super admin console ([spec](super-admin-app-spec.md)) + `audit_log`, with screens for catalogs, teams, challenge queue, reimbursements and reports | FR18, FR19 | L |
| **P2** | Org admin portal (teams, catalogs, reimbursements, spend reports) | FR16, FR18 | L |
| **P3** | Scale stage 2–3 items (§11.6) | NFR2, NFR3 | M each |
| **P3** | README, remove stale "exclusive products" comments | onboarding | XS |

**Suggested order:** email + outbox → teams/catalogs/pricing (with tests) → price challenges →
tracking + ledger → payments → BYOD.

---

## 13. Open questions (answers change the design)

1. **Multiple catalogs:** is "lowest price wins" acceptable, or are some catalogs company-funded
   with budgets, so the employee should choose? (§5.3)
2. **Catalogs in backend-api:** are its `catalog` / `dedicatedProducts` / `budget` modules the same
   concept? If yes, should Select read them instead of owning new tables? (§5.2)
3. **Cashback:** who funds it, how is it calculated, when is it earned, and can it be spent on the platform? (§7.1)
4. **BYOD "full price":** MRP or member price? Who approves reimbursement: org admin, or someone else? (§7.2)
5. **Invoices:** is the seller of record DealBerg via backend-api, or Select? (§9.2)
6. **2-hour SLA:** 24×7 or business hours? What happens on a breach (auto-approve, a coupon, just an alert)? (§6)
7. **backend-api contract:** can it accept Select orders and send status webhooks? (§8)
8. **"< 100 ms":** confirm the definition in §11.4 (p95 server time for reads, in-region).

---

## 14. Good practices already in place (keep doing these)

- Layered code: thin routes, rules in services, validation in zod.
- State machines written as data (`STATUS_TRANSITIONS`, `STATUS_FLOW`, `PAYMENT_FLOW`).
- `server-only` imports: DB code and secrets can never reach the browser bundle.
- Exact `Decimal` money and GST-inclusive pricing maths.
- Optimistic concurrency on order status, and double-submit protection at checkout.
- Security: httpOnly + SameSite cookies, HMAC-hashed OTPs, constant-time compare, 404 to stop id
  probing, admins can't lock themselves out.
- Comments that explain *why*, so the codebase teaches as well as works.
