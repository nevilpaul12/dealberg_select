# DealBerg Select — Super Admin App

> Build spec for a **new, separate** Next.js application: `dealberg_super_admin`.
> It is the internal console where **DealBerg employees** (role `SUPER_ADMIN`) sign in, review every
> partner organisation, see and manage the users in each one, and run all admin operations.
>
> Copy this file into the new repo as `SPEC.md` and build it phase by phase (§10).
> Stop at the end of each phase, explain what was built and why, and wait for the go-ahead.

---

## 1. The one big decision: the admin app has NO database

```
 Browser (DealBerg staff)
        │  cookie: dba_session (httpOnly, our own)
        ▼
 dealberg_super_admin  (Next.js, port 3001)
   Server Components / Server Actions
        │  server-to-server fetch
        │  Cookie: dbs_session=<token>
        ▼
 dealberg_select  (Next.js, port 3000)   ← system of record
   /api/organizations, /api/users, /api/orders, /api/auth/...
        │  Prisma
        ▼
 PostgreSQL (dealberg_select)
```

- **dealberg_select owns the database, the Prisma schema, the migrations and every business rule**
  (org status state machine, order/payment state machines, "email must match an org domain",
  "an admin can't demote themselves", and so on).
- The admin app is a **UI + backend-for-frontend (BFF)**. It never imports Prisma and never
  connects to Postgres. Every read and write goes through dealberg_select's REST API.
- Why: two apps writing the same tables means two copies of the rules, and they drift apart. One
  owner means a rule fixed once is fixed everywhere.
- The browser never talks to dealberg_select directly. Only the admin app's server does, so there
  is no CORS and the upstream token never reaches client JavaScript.

---

## 2. Tech stack (match dealberg_select)

| Concern | Choice |
|---|---|
| Framework | **Next.js 16.3** App Router, React 19.2, TypeScript (strict) |
| Styling | Tailwind CSS 4, shadcn/ui (radix-ui), lucide-react icons |
| Validation | zod 4 (form validation in the UI; the server validates again) |
| Tables | `@tanstack/react-table` with shadcn's data-table pattern |
| Forms | `react-hook-form` + `@hookform/resolvers/zod` |
| Charts (dashboard) | `recharts` (already used in dealberg_dashboard) |
| Dates | `date-fns`, displayed in `Asia/Kolkata` |
| Port | `3001` (`next dev -p 3001`), so it runs next to dealberg_select on `3000` |

> **This is NOT the Next.js in most training data.** Before writing code, read the relevant guide in
> `node_modules/next/dist/docs/`. Things that differ from older Next.js:
> - Middleware is now **`src/proxy.ts`** exporting `proxy()` (not `middleware.ts`).
> - `params` and `searchParams` are **Promises**: `const { id } = await params`.
> - Route handler contexts are typed with the global `RouteContext<"/path/[id]">`.
> - `cookies()` and `headers()` are async.

---

## 3. Environment

`.env.example`:

```bash
# Base URL of the dealberg_select app (its /api/* routes). No trailing slash.
SELECT_API_URL="http://localhost:3000"

# Only these email domains may even attempt to sign in to the admin console.
# Comma-separated. Checked BEFORE calling upstream (see §5, why this matters).
ADMIN_EMAIL_DOMAINS="dealberg.com"

# How long an admin stays signed in, in seconds (8 hours).
ADMIN_SESSION_TTL_SECONDS=28800
```

All of these are **server-only**. None of them get the `NEXT_PUBLIC_` prefix.

---

## 4. The upstream API contract (dealberg_select)

### 4.1 Envelope

Every response from dealberg_select looks like this:

```jsonc
// success
{ "data": <payload>, "meta"?: { "page": 1, "limit": 20, "total": 134, "totalPages": 7 } }
// failure
{ "error": { "code": "CONFLICT", "message": "Can't change status from ACTIVE to PENDING", "details"?: { "allowed": ["SUSPENDED"] } } }
```

Error codes are `BAD_REQUEST` (400, `details` may be `[{ field, message }]`, which maps straight
onto form fields), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409),
and `TOO_MANY_REQUESTS` (429, `details.retryAfterSeconds`).

### 4.2 Serialisation

- **IDs are strings** (`"42"`). Postgres `bigint` → JS `BigInt` → JSON string. Never `Number()` them.
- **Money is a string with 2 decimals** (`"64990.00"`). Format it for display only, and never do
  float maths on it.
- Dates are ISO strings. Date-only fields (`dob`, `joiningDate`) are `YYYY-MM-DD`.

### 4.3 Auth endpoints

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/api/auth/otp/request` | `{ email }` | Sends a 6-digit code. In dev the response includes `devCode` and the code is printed in dealberg_select's terminal. 60 s resend cooldown, 5 codes/hour. |
| POST | `/api/auth/otp/verify` | `{ email, code }` | On success, responds with `Set-Cookie: dbs_session=<JWT>` and `data` = the user. |
| GET | `/api/auth/session` | — | Current user, or `data: null`. |
| GET | `/api/me` | — | Current user, 401 if signed out. |
| PATCH | `/api/me` | `{ firstName?, lastName?, phone?, gender?, dob?, profilePic? }` | Own profile. |
| POST | `/api/auth/logout` | — | Clears the cookie (stateless JWT, see §5.4). |

### 4.4 Organisations (SUPER_ADMIN)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/organizations?q=&status=&size=&category=&page=&limit=` | `q` matches name **or** any domain. Each row has `primaryDomain` and `_count.users` (active users). |
| POST | `/api/organizations` | `{ name, size?, category?, gstin?, gstinDocument?, email?, logoUrl?, status? (default PENDING), domains: string[] (≥1; first = primary), address? }`. 409 if a domain is taken. |
| GET | `/api/organizations/:id` | Includes `domains[]`, `primaryDomain`, `address`, `_count.users`. |
| PATCH | `/api/organizations/:id` | Any org field, `primaryDomainId`, `address` (upserts). |
| PATCH | `/api/organizations/:id/status` | `{ status }`. Allowed transitions are listed below. Anything else → 409 with `details.allowed`. |
| DELETE | `/api/organizations/:id` | Only when the org has **zero users**, otherwise 409 ("suspend instead"). |
| GET / POST | `/api/organizations/:id/domains` | Add `{ domain }`. Domain used anywhere → 409. |
| DELETE | `/api/organizations/:id/domains/:domainId` | Can't remove the primary domain (409). Make another one primary first. |

Org status state machine:

```
PENDING ──approve──▶ ACTIVE ──suspend──▶ SUSPENDED
   │                   ▲                     │
   └──reject──▶ REJECTED                     └──restore──▶ ACTIVE
                  │
                  └──reopen──▶ PENDING
```

Enums: `OrgStatus` = PENDING · ACTIVE · SUSPENDED · REJECTED.
`OrgSize` = MICRO · SMALL · MEDIUM · LARGE · ENTERPRISE.
`OrgCategory` = TECHNOLOGY · FINANCE · HEALTHCARE · MANUFACTURING · RETAIL · EDUCATION · GOVERNMENT · OTHER.

**Effect:** suspending an org signs out all of its users on their next request. dealberg_select
re-reads the user and the org from the database on every request.

### 4.5 Users (SUPER_ADMIN sees all)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/users?q=&orgId=&role=&isActive=&page=&limit=` | `q` matches first/last name, email, phone. |
| POST | `/api/users` | `{ firstName, lastName?, email, phone (REQUIRED), role? (default EMPLOYEE), orgId?, joiningDate?, dob?, gender?, profilePic? }` |
| GET | `/api/users/:id` | |
| PATCH | `/api/users/:id` | Any of the above except email, plus `isActive`, `orgId` (move org). |
| DELETE | `/api/users/:id` | **Soft delete**: sets `isActive=false`. Reactivate with `PATCH { isActive: true }`. |

Rules the server enforces, which the UI should explain up front instead of waiting for the 400:
- `SUPER_ADMIN` users have **no org** (`orgId` must be empty). Every other role needs exactly one.
- An org user's email **must be on one of that org's domains**.
- Nobody can change their own role or deactivate themselves.
- Enums: `UserRole` = SUPER_ADMIN · ORG_ADMIN · EMPLOYEE. `Gender` = MALE · FEMALE · OTHER · PREFER_NOT_TO_SAY.

> **Adding a new DealBerg staff member** = `POST /api/users` with `role: "SUPER_ADMIN"`, no `orgId`,
> and a `@dealberg.com` email. The first super admin has to be seeded in dealberg_select
> (`prisma/seed.ts` or `npm run db:studio`).

### 4.6 Orders (SUPER_ADMIN sees all)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/orders?status=&paymentStatus=&q=&from=&to=&userId=&orgId=&page=&limit=` | `q` = order number. `from`/`to` = `YYYY-MM-DD` (IST). |
| GET | `/api/orders/:idOrOrderNumber` | Items (snapshot of product at purchase time), shipping address. |
| PATCH | `/api/orders/:idOrOrderNumber/status` | `{ status?, paymentStatus? }`. 409 with `details.allowed` on an invalid jump. |

```
Fulfilment: PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED → RETURNED
            PENDING / CONFIRMED / PROCESSING → CANCELLED        (CANCELLED, RETURNED are final)
Payment:    PENDING → PAID | FAILED · FAILED → PAID | PENDING · PAID → REFUNDED (final)
```

Pagination everywhere: `page` ≥ 1 (default 1), `limit` 1–100 (default 20).

The Postman collection at `dealberg_select/postman/DealBerg-Select.postman_collection.json` has a
working example of every request above.

---

## 5. Authentication design

### 5.1 Sign-in flow

1. `/login`: the staff member enters their email.
2. **Server Action** `requestCode(email)`:
   - Reject unless the email's domain is in `ADMIN_EMAIL_DOMAINS`. Show the same generic message
     for every rejected email.
   - `POST {SELECT_API_URL}/api/auth/otp/request`.
3. The user enters the 6-digit code. **Server Action** `verifyCode(email, code)`:
   - `POST /api/auth/otp/verify`.
   - Read the upstream token from the response: `res.headers.getSetCookie()`, then find `dbs_session=…`.
   - **Check `data.role === "SUPER_ADMIN"`.** If it isn't, call upstream logout with that token,
     throw the token away, and show "This console is for DealBerg staff only."
   - Store the token in **our own** cookie: `dba_session`, `httpOnly`, `secure` in production,
     `sameSite: "strict"`, `path: "/"`, `maxAge: ADMIN_SESSION_TTL_SECONDS`.
   - Redirect to `?next=` (relative paths only, to avoid open redirects) or `/`.

**Why the domain check comes first:** dealberg_select's verify endpoint **creates an EMPLOYEE
account** the first time an email from a partner domain verifies. Without the check, someone at
`ibm.com` who tried the admin console would get a storefront account as a side effect.

### 5.2 Calling upstream: `src/server/upstream.ts`

One function, `api<T>(path, init?)`, used by every server-side read and write:

- Reads `dba_session` and sends it upstream as `Cookie: dbs_session=<token>`.
- Sets `cache: "no-store"`. Admin data must always be fresh.
- Parses the envelope and returns `{ data, meta }`, or throws an `UpstreamError { status, code, message, details }`.
- On **401**: deletes `dba_session` and `redirect("/login?expired=1")`.
- On **403**: throws (it means the account lost SUPER_ADMIN, so show an access-denied page).
- Starts with `import "server-only"`, so it can never be bundled into client code.

### 5.3 Guards

- `src/proxy.ts`: an **optimistic** check only. If there's no `dba_session` cookie, redirect to
  `/login?next=…`. Matches everything except `/login`, `/_next`, and static files. No network calls.
- `src/server/auth.ts` → `requireAdmin()`: calls upstream `GET /api/me`, asserts
  `role === "SUPER_ADMIN"`, and returns the user. Call it in the `(console)` layout **and** at the
  start of every Server Action. Server Actions are public POST endpoints, and a layout check alone
  doesn't protect them.
- Wrap it in React `cache()` so one render makes one `/api/me` call, however many components ask.

### 5.4 Known limitation (tracked in §9)

The upstream JWT is valid for 7 days, and logout only deletes cookies. Our cookie expires after
8 hours, but a leaked token stays usable upstream until it expires. Disabling the user
(`isActive=false`) does revoke it right away, because dealberg_select re-checks the database on
every request.

---

## 6. Screens

The layout is a left sidebar (Dashboard · Organisations · Users · Orders · Settings), a top bar
with global search, and the signed-in admin's avatar menu (Profile, Sign out).

### 6.1 `/login`
Email step → code step (6-box OTP input, resend with a countdown from `retryAfterSeconds`).
Show the `devCode` hint in development.

### 6.2 `/` Dashboard
KPI tiles, each a link to the filtered list:
- Orgs **pending approval** (most prominent: it's the action queue), active, suspended
- Active users, users added in the last 30 days
- Orders by status (PENDING, PROCESSING, SHIPPED), orders today
- "Pending approvals" table: the 5 oldest PENDING orgs with Approve / Reject buttons

*How to get counts with no stats endpoint:* call the list endpoint with `limit=1` and read
`meta.total`. Run them in parallel with `Promise.all`. Revenue and trend charts need a real stats
endpoint (§9).

### 6.3 `/organisations`
- Table: logo + name, primary domain, category, size, status badge, active users, created date.
- Filters: search (`q`), status, size, category. **All filter state lives in the URL**
  (`?status=PENDING&page=2`), so views can be bookmarked and shared and the back button works.
- Tabs across the top: All · Pending · Active · Suspended · Rejected.
- "New organisation" → `/organisations/new`.

### 6.4 `/organisations/new`
Form: name, category, size, GSTIN (validate the format client-side with the same regex as
upstream), contact email, logo URL, domains (chip input, at least 1, the first is primary),
optional address, and an initial status (default PENDING). Map 400 `details[].field` back onto
the form fields. A 409 on a taken domain names the domains, so highlight those chips.

### 6.5 `/organisations/[id]`
Header: logo, name, status badge, and **only the status actions allowed from the current
status** (from the state machine in §4.4). Each action opens a confirm dialog. Suspend's dialog
warns: "All N users will be signed out immediately."

Tabs (use the URL for the active tab, e.g. `?tab=users`):
- **Overview**: editable details and address (PATCH). Danger zone: Delete, enabled only when
  `_count.users === 0`, otherwise it explains "Suspend instead".
- **Domains**: list, add, remove, "Make primary". Remove is disabled on the primary domain.
- **Users**: `/api/users?orgId=:id` with search and role/active filters. "Add user" opens the
  create form with this org pre-selected and an email hint `@<primaryDomain>`.
- **Orders**: `/api/orders?orgId=:id`.

### 6.6 `/users`
Global table: name, email, phone, org (link), role badge, active, joined. Filters: `q`, org
(searchable select), role, active. Row actions: View, Edit, Deactivate / Reactivate.

### 6.7 `/users/new` and `/users/[id]`
- Role first. If `SUPER_ADMIN`, hide the org picker. Otherwise the org is required and the email
  hint shows the org's domains.
- Phone is required on create.
- Detail page: profile, role, org, status, and their orders (`/api/orders?userId=`).
- Change role, move to another org, and deactivate/reactivate all go through confirm dialogs.
  Disable these on your **own** row and say why.

### 6.8 `/orders` and `/orders/[orderNumber]`
- Table: order number, customer, org, total, status, payment status, method, placed at. Filters:
  `q`, status, payment status, date range, org.
- Detail: items with snapshot name/SKU/image/price, totals, shipping address, customer card. Status
  controls show only the allowed next states. Cancel warns that it can't be undone.

### 6.9 `/settings/profile`
The admin's own profile via `PATCH /api/me`.

### UX rules (everywhere)
- Every list has empty, loading (`loading.tsx` skeletons) and error (`error.tsx`) states.
- Every mutation shows a toast with the outcome. On a 409, show the server's `message`. It's written for humans.
- Destructive actions always confirm, and the dialog names the thing ("Suspend **Infosys**?").
- Show the money and enum values the server returns. Don't recompute them.
- Add `robots: noindex` and no public pages, since this is an internal tool.

---

## 7. Project structure

```
dealberg_super_admin/
├─ src/
│  ├─ proxy.ts                         optimistic cookie check (§5.3)
│  ├─ app/
│  │  ├─ login/page.tsx
│  │  ├─ (console)/                    route group: everything behind auth
│  │  │  ├─ layout.tsx                 requireAdmin() + sidebar shell
│  │  │  ├─ page.tsx                   dashboard
│  │  │  ├─ organisations/{page,new/page,[id]/page}.tsx
│  │  │  ├─ users/{page,new/page,[id]/page}.tsx
│  │  │  ├─ orders/{page,[orderNumber]/page}.tsx
│  │  │  └─ settings/profile/page.tsx
│  │  └─ layout.tsx, globals.css
│  ├─ server/                          server-only code
│  │  ├─ upstream.ts                   api() fetch wrapper (§5.2)
│  │  ├─ auth.ts                       session cookie + requireAdmin()
│  │  └─ actions/                      Server Actions, one file per resource
│  │     ├─ auth.ts  organisations.ts  users.ts  orders.ts
│  ├─ lib/
│  │  ├─ types.ts                      DTO types mirroring upstream responses
│  │  ├─ enums.ts                      enum values + labels + badge colours
│  │  ├─ workflows.ts                  ORG / ORDER / PAYMENT transition maps (UI hints only)
│  │  ├─ validators.ts                 zod schemas for forms
│  │  └─ format.ts                     money (₹, en-IN), dates (IST)
│  └─ components/
│     ├─ ui/                           shadcn
│     ├─ data-table/                   table, toolbar, URL-synced pagination & filters
│     ├─ shell/                        sidebar, topbar, user menu
│     └─ organisations/ users/ orders/ feature components
├─ .env.example
└─ SPEC.md                             this file
```

**Data flow pattern:**
- **Reads**: in Server Components. `const { data, meta } = await api("/api/organizations?" + qs)`.
  Pass `searchParams` straight through after validating it with zod.
- **Writes**: through Server Actions. Each one runs `requireAdmin()` → `api(path, { method, body })`
  → `revalidatePath(...)`, and returns `{ ok: true }` or `{ ok: false, error }` for the form to show.
- Client Components only handle interactivity (forms, dialogs, filters that push to the URL).

**`lib/workflows.ts` duplicates the state machines on purpose, but only to decide which buttons to
show.** dealberg_select stays the authority. If they ever disagree, the server's 409 wins and the UI
shows `details.allowed`. Keep a comment in the file that points to the source:
`dealberg_select/src/server/services/organization.ts` and `.../order.ts`.

---

## 8. Security checklist

- [ ] No `NEXT_PUBLIC_` env vars hold anything sensitive (there should be none at all).
- [ ] `server/upstream.ts` and `server/auth.ts` import `"server-only"`.
- [ ] Every Server Action starts with `requireAdmin()`.
- [ ] `dba_session` is httpOnly, secure in production, `sameSite: strict`, and expires after 8 h.
- [ ] Non-staff domains are rejected before any upstream call (§5.1).
- [ ] `?next=` accepts relative paths only.
- [ ] Deploy on its own subdomain (e.g. `admin.select.dealberg.com`), ideally behind VPN or an IP allowlist.
- [ ] Users and orgs are never hard-deleted from the UI, except the zero-user org case the API allows.

---

## 9. Changes needed in dealberg_select (separate issues in that repo)

v1 of the admin app works with **no backend changes**. These come next, roughly by priority:

1. **Real email delivery is a production blocker.** `sendLoginCode()` in
   `src/server/auth/mailer.ts` throws in production, so nobody can sign in to the admin console in
   prod until it's wired to SES or SendGrid.
2. **Audit log.** An `admin_audit_log` table (`actorId, action, entityType, entityId, before, after,
   createdAt`), written by every admin mutation, plus `GET /api/admin/audit-log`. The admin app then
   gets an "Activity" tab on each org and user, and a global audit page.
3. **Stats endpoint.** `GET /api/admin/stats`: counts, GMV by day, top orgs by spend. This replaces
   the `limit=1` counting trick and powers charts.
4. **Shorter admin sessions and real revocation.** Issue SUPER_ADMIN JWTs with a short TTL, and/or
   add a `sessionVersion` column on users so tokens can be revoked server-side.
5. **Reactivate org users in bulk** when an org is restored (optional).
6. **GSTIN document upload** (presigned S3 URL endpoint), so the org form can upload instead of
   pasting a URL.

---

## 10. Build phases

Each phase ends with a working app, a short explanation of the new concepts, and a pause for review.

| Phase | Build | Concepts you'll learn | Done when |
|---|---|---|---|
| **0. Scaffold** | `create-next-app` (TS, Tailwind, App Router, `src/`), shadcn init, port 3001, `.env.example`, README | Project layout, env vars, why there's no DB | `npm run dev` shows a placeholder page on :3001 |
| **1. Upstream client** | `server/upstream.ts`, `lib/types.ts`, `lib/enums.ts`, `/health` page that calls `/api/health` | Server-only modules, fetch on the server, typed error envelopes, BigInt-as-string | Health page shows dealberg_select's status |
| **2. Auth** | `/login` (email → OTP), Server Actions, cookie relay, `proxy.ts`, `requireAdmin()`, sign out | Server Actions, httpOnly cookies, the BFF pattern, defence in depth (proxy + layout + action) | A seeded SUPER_ADMIN can sign in. An EMPLOYEE is refused. Signed-out visits redirect to /login |
| **3. Shell + Dashboard** | `(console)` layout, sidebar, top bar, KPI tiles via `meta.total` | Route groups, nested layouts, `Promise.all`, `loading.tsx` / `error.tsx` | Dashboard shows real counts |
| **4. Organisations (read)** | List with URL-synced filters & pagination, detail page with tabs | `searchParams` as state, reusable data table | Can find any org by name or domain and open it |
| **5. Organisations (write)** | Create, edit, status actions, domains, delete | Forms with react-hook-form + zod, mapping server errors to fields, confirm dialogs, `revalidatePath` | Full org lifecycle: create → approve → suspend → restore |
| **6. Users** | Global list, org Users tab, create, edit, role/org change, deactivate/reactivate | Conditional form fields, role-based UI rules | Can add a new DealBerg staff member and an org admin |
| **7. Orders** | List, detail, status & payment transitions | State machines in the UI | Can move an order PENDING → DELIVERED |
| **8. Polish & hardening** | Profile page, empty states, toasts, keyboard focus, noindex, security checklist (§8) | Accessibility basics, production readiness | Checklist in §8 all ticked |

After phase 8, pick up the §9 items in dealberg_select one at a time, and add the matching admin
screen (Activity tab, charts) as each lands.

---

## 11. Local development

```bash
# terminal 1: the API
cd dealberg_select && npm run dev            # :3000, prints OTP codes in this terminal

# terminal 2: the admin console
cd dealberg_super_admin && npm run dev       # :3001
```

To sign in, use the seeded SUPER_ADMIN `admin@dealberg.com` (created by `npm run db:seed` in
dealberg_select) and read the 6-digit code from terminal 1 (or the
`devCode` hint on the login screen in development).
