# Gotta Love Dough — Codebase Diagnosis & Fix Tracker

**Date:** 22 December 2026
**Scope:** Web app (`apps/web`), Expo app (`apps/mobile`), shared package (`packages/shared`), WhatsApp worker (`tools/wa-worker`), live API probes.
**Status (22 Dec 2026):** all code items below are fixed and verified with `pnpm -r typecheck`, web ESLint, mobile `expo lint` and a production web build. Remaining `[!]` items need the owner's Apple/Expo/Vercel/secret access.

**Baseline checks:** `pnpm -r typecheck` ✅, web ESLint ✅, mobile `expo lint` ✅. No mutations were made during diagnosis.

Legend: `[ ]` open · `[x]` fixed · `[~]` partially fixed / follow-up needed · `[!]` needs owner action (external secret/dashboard)

---

## Critical

### [x] C1 — Payment forgery & unverified MyFatoorah callback
- **Where:** `apps/web/app/api/orders/route.ts` (`PATCH`), `apps/web/app/payment/callback/page.tsx`, `apps/web/app/api/myfatoorah/checkout/route.ts`
- **Issue:** The public `PATCH /api/orders` accepts a 4-digit `PC-XXXX` order code and lets anyone set `paymentStatus: "paid"` (which also auto-pushes the order to Shipday). The callback page trusts the `?status=paid` query string and never verifies the payment with MyFatoorah. Checkout sends client-supplied `callbackUrl`/`errorUrl`.
- **Fix:** Verify payments server-side with MyFatoorah (`GetPaymentStatus`) before marking an order paid; remove the ability for the public API to set `paid`; build callback/error URLs server-side; only allow verification for an order's own stored invoice id.

### [x] C2 — Unauthenticated customer PII / points tampering / reward abuse
- **Where:** `apps/web/app/api/customers/route.ts`, `apps/web/lib/store.ts`, `apps/web/components/account-view.tsx`, `apps/web/lib/orders-server.ts`, `apps/web/components/shop/checkout-modal.tsx`, `apps/mobile/src/context/session.tsx`
- **Issue:** `GET/POST/PATCH /api/customers` are public: anyone can read any customer by email (PII, addresses), upsert profiles, or set arbitrary `points`. Web sign-in accepts any email with no verification and includes a hard-coded demo member. Points and reward redemption are computed on the client, and the server accepts `reward: true` without checking or deducting points.
- **Fix:** Issue a signed customer session token from phone OTP verification, require it (or admin auth) on customer endpoints, scope reads/writes to the token's customer, remove client point mutation, enforce reward eligibility and award/deduct points server-side on order creation/payment, replace web demo/email sign-in with the WhatsApp OTP flow, and remove the demo member shortcut.

### [x] C3 — Web checkout loses orders / fake cash confirmation
- **Where:** `apps/web/components/shop/checkout-modal.tsx`, `apps/web/lib/supabase/sync.ts`
- **Issue:** Online checkout calls `addOrder()` (fire-and-forget `POST /api/orders`) and immediately redirects to MyFatoorah, so the order row may never exist. Cash checkout shows "Order placed" without waiting for the server to accept the order. Points/box are cleared before the server accepts.
- **Fix:** Await the server order creation, surface failures, only show success after the server confirms; only clear box/points after acceptance; remove fire-and-forget `pushOrder`.

---

## High

### [x] H1 — Order validation gaps
- **Where:** `apps/web/lib/orders-server.ts`, `apps/web/app/api/myfatoorah/checkout/route.ts`
- **Issue:** Server accepts under-filled boxes, unavailable flavours, arbitrary time-window strings, non-today day/timing bypasses via malformed windows, out-of-range map pins, and weak contact details. Client-supplied `paymentUrl`/`paymentId` are stored.
- **Fix:** Require exact slot count (`size`, or `size + 1` for a reward), available flavours/formats from the live menu, valid window from `ORDER_TIME_SLOTS` that passes prep-time/cutoff checks, Doha-bounded coordinates for delivery, valid Qatar phone or Instagram handle, and ignore client payment URLs/ids. Align MyFatoorah checkout validation (window required, server URL).

### [x] H2 — Unpaid online orders on board / pushed / printed
- **Where:** `apps/web/lib/orders-server.ts`, `apps/web/app/api/admin/orders/route.ts`, `apps/web/app/api/orders/route.ts`
- **Issue:** Abandoned/unpaid online orders appear on the kitchen board, trigger "Order received" push and auto-print, and are visible as real work.
- **Fix:** Hide unpaid online orders from the kitchen board API; only send "Order received" and expose to the board once payment is confirmed (cash orders remain visible immediately as unpaid).

### [x] H3 — Admin auth weaknesses
- **Where:** `apps/web/lib/admin-auth.ts`, `apps/web/app/api/admin/auth/route.ts`, `apps/web/lib/store-settings.ts`
- **Issue:** Default passcode `2468` fallback, only a 350 ms delay (no rate limiting), and settings read fails open to defaults when Supabase errors.
- **Fix:** Add server-side login attempt rate limiting per IP, fail closed when settings cannot be read in production (unless env passcode is set), keep constant-time comparison, and add configurable session secret requirement guidance.

### [x] H4 — Push registration abuse / no unregister / missing EAS project id
- **Where:** `apps/web/app/api/push/register/route.ts`, `apps/mobile/src/lib/push.ts`, `apps/mobile/src/context/session.tsx`, `apps/mobile/app.json`
- **Issue:** Anyone can register/unlink push tokens to any email without authentication; signing out leaves the device attached to the previous account; `app.json` has no `extra.eas.projectId`, so `getExpoPushTokenAsync` returns early.
- **Fix:** Require customer auth for registration and add unregister-on-sign-out; wire token to authenticated session; document/configure EAS project id (owner action for the real id).

### [x] H5 — Local WhatsApp worker API exposed
- **Where:** `tools/wa-worker/index.cjs`, `apps/web/components/kitchen/verification-view.tsx`
- **Issue:** `localhost:3201` API reflects any `Origin` (CORS `*`), has no auth, leaks the QR/pairing code to any web page, `/pair` accepts arbitrary input and only works on the next QR, and there is no reconnect loop after disconnect.
- **Fix:** Restrict CORS to allowed origins, add optional shared worker token (`WA_WORKER_TOKEN` / `NEXT_PUBLIC_WA_WORKER_TOKEN`) checked by `/status` and `/pair`, validate Qatar phone in `/pair`, reject pairing while connected, and add reconnect/retry handling.

### [x] H6 — Shipday webhook token optional / plain compare / code fallback
- **Where:** `apps/web/app/api/shipday/webhook/route.ts`
- **Issue:** If `SHIPDAY_WEBHOOK_TOKEN` is unset the webhook accepts any caller; comparison is not constant-time; order lookup falls back to matching the guessable `PC-XXXX` code. The previously exposed token (`f97de9…`) should be rotated.
- **Fix:** Require the token (fail closed), constant-time compare, match only by `shipday_order_id`. Rotate the token in Vercel and Shipday dashboard (owner action).

### [x] H7 — Legacy email OTP endpoints still live
- **Where:** `apps/web/app/api/auth/otp/route.ts`, `apps/web/app/api/auth/verify/route.ts`
- **Issue:** Superseded email OTP endpoints remain callable and can be abused to send email.
- **Fix:** Disable them (410 Gone) or remove them; confirm no client references remain.

### [x] H8 — Mobile unsynced orders silently dropped after 1 hour
- **Where:** `apps/mobile/src/context/orders.tsx`
- **Issue:** On first run without the synced-ids key, any local order older than 1 hour is marked synced without ever reaching the kitchen, so it is treated as deleted and dropped.
- **Fix:** Remove the 1-hour heuristic; use server confirmations/tombstones to mark synced and keep retrying unconfirmed boxes.

---

## Normal / Minor

### [x] N1 — Points/box cleared before payment success (web)
- **Where:** `apps/web/components/shop/checkout-modal.tsx`, `apps/mobile/src/app/box.tsx`
- **Fix:** Clear box only after server acceptance; award/deduct points server-side and refresh the profile.

### [x] N2 — Web orders omit `customerEmail`
- **Where:** `apps/web/components/shop/checkout-modal.tsx`
- **Fix:** Include signed-in customer email on the order.

### [x] N3 — Web history is local-only and shows other accounts' boxes
- **Where:** `apps/web/components/account-view.tsx`
- **Fix:** Filter history to the signed-in customer and adjust copy.

### [x] N4 — Checkout days/windows ignore shop closed days/hours
- **Where:** `packages/shared/src/menu.ts`, checkout/shop components
- **Fix:** Apply the shop's active days/cutoff consistently (including closed weekdays if configured).

### [x] N5 — Delivery address field mismatch
- **Where:** `apps/web/components/shop/checkout-modal.tsx`, `apps/mobile/src/app/box.tsx`
- **Fix:** Store street/city/zone consistently and display them consistently for the kitchen and Shipday.

### [x] N6 — Map pin auto-confirms at Doha / unverified postMessage
- **Where:** `apps/web/components/map-pin-picker.tsx`, `apps/mobile/src/components/map-picker.tsx`
- **Fix:** Don't silently confirm a default pin; verify message origin/source.

### [x] N7 — Mobile home search `?q=` ignored by shop
- **Where:** `apps/mobile/src/app/(tabs)/index.tsx`, `apps/mobile/src/app/(tabs)/shop.tsx`
- **Fix:** Pass the query into the shop screen and filter, or remove the dead query UI.

### [x] N8 — Reordering legacy-flavour orders is rejected
- **Where:** `apps/mobile/src/app/(tabs)/orders.tsx`, `apps/mobile/src/app/box.tsx`
- **Fix:** Map/ignore retired flavours on reorder with a clear message.

### [x] N9 — Sold-out mobile product shows "not found"
- **Where:** `apps/mobile/src/app/product/[id].tsx`
- **Fix:** Distinguish unavailable flavour from unknown id.

### [x] N10 — Mobile points merge race
- **Where:** `apps/mobile/src/context/session.tsx`
- **Fix:** Server-authoritative points; avoid stale client overwrites.

### [x] N11 — Contact validation / Shipday phone / date-only window / unitPrice 0
- **Where:** `apps/web/lib/orders-server.ts`, `apps/web/lib/shipday.ts`
- **Fix:** Validate contact (Qatar phone or Instagram handle); normalize Shipday phone; send full expected delivery datetime from the window; give Shipday line items a sensible unit price.

### [x] N12 — Checkout accessibility
- **Where:** `apps/web/components/shop/checkout-modal.tsx`
- **Fix:** Focus management, dialog labelling, error announcements, button/label semantics.

### [x] N13 — `?size=` silent truncation
- **Where:** Box builder / shop pages
- **Fix:** Validate size param before applying and keep box state consistent.

### [x] N14 — Menu editor rejects fractional prices
- **Where:** `apps/web/components/kitchen/menu-editor.tsx`
- **Fix:** Accept decimal input and convert to cents, or clearly constrain to whole riyals.

### [x] N15 — Settings `(0,0)` coordinate bug
- **Where:** `apps/web/components/kitchen/settings-view.tsx`, `apps/web/lib/store-settings.ts`
- **Fix:** Treat valid 0 coordinates as real values rather than falsy fallbacks.

### [x] N16 — Paid delivery attempts Shipday without API key
- **Where:** `apps/web/app/api/orders/route.ts`, `apps/web/app/api/admin/orders/route.ts`
- **Fix:** Check the Shipday API key before attempting an automatic push.

### [x] N17 — Admin poll cursor race
- **Where:** `apps/web/components/kitchen/kitchen-board.tsx`, `apps/web/app/api/admin/orders/route.ts`
- **Fix:** Use a consistent cursor captured before querying and merge updates without dropping changes.

### [x] N18 — Admin customers `paidTotal` wrong
- **Where:** `apps/web/app/api/admin/customers/route.ts`
- **Fix:** Include delivery fee in paid total and exclude cancelled orders.

### [x] N19 — CSV formula injection
- **Where:** `apps/web/components/kitchen/kitchen-board.tsx`
- **Fix:** Neutralize cells starting with `=`, `+`, `-`, `@`, tab or CR.

### [x] N20 — Verification view polling toasts / swallowed markSent
- **Where:** `apps/web/components/kitchen/verification-view.tsx`
- **Fix:** Avoid toast spam from polling; surface failed mark-sent requests.

### [x] N21 — Auto-print legacy keys / failed print lost
- **Where:** `apps/web/components/kitchen/kitchen-board.tsx`
- **Fix:** Normalize legacy printed keys, only mark printed after a successful print, retry failures.

### [x] N22 — Driver carrier orphan / double submit
- **Where:** `apps/web/components/kitchen/settings-view.tsx`
- **Fix:** Disable submit while pending, avoid duplicate driver entries, handle Shipday carrier creation failure cleanly.

### [x] N23 — Simulated orders push to real Shipday
- **Where:** `apps/web/app/api/admin/orders/route.ts`
- **Fix:** Never send `origin: "simulated"` orders to Shipday.

### [x] N24 — Accounting driver count / pickup text
- **Where:** `apps/web/components/kitchen/accounting-view.tsx`
- **Fix:** Correct driver totals and pickup wording.

### [x] N25 — Auth reset inconsistencies
- **Where:** `apps/web/components/kitchen/*`, `apps/web/components/kitchen/client.ts`
- **Fix:** Reset client state consistently on 401/sign-out.

### [x] N26 — Duplicate customers loader
- **Where:** `apps/web/components/kitchen/customers-view.tsx`
- **Fix:** Remove duplicate fetch/state and reuse one loader.

### [x] N27 — `writePaymentSettings` silent local-file fallback
- **Where:** `apps/web/lib/payment-settings.ts`
- **Fix:** Throw when Supabase is configured and the write fails instead of writing to an ephemeral server file.

### [x] N28 — `writeMenuData` non-transactional
- **Where:** `apps/web/lib/menu-server.ts`
- **Fix:** Validate the whole payload before writing and roll back/avoid partial updates on failure.

### [x] N29 — OTP email not stored/admin blank; non-atomic rate limit/attempts
- **Where:** `apps/web/app/api/auth/phone-otp/route.ts`, `apps/web/app/api/auth/phone-verify/route.ts`, `apps/mobile/src/app/(tabs)/account.tsx`, `apps/web/components/kitchen/verification-view.tsx`
- **Fix:** Store/collect email when available, show it in admin; make attempt increment conditional/atomic; tighten rate limit.

### [x] N30 — Push token query edge
- **Where:** `apps/web/app/api/admin/push/route.ts`, `apps/web/lib/push.ts`
- **Fix:** Handle token query/paging/deletion safely and clean up invalid tokens.

### [x] N31 — Client-supplied `paymentUrl` / `paymentId`
- **Where:** `apps/web/lib/orders-server.ts`
- **Fix:** Ignore client values on public order creation; server sets them from MyFatoorah verification.

### [x] N32 — Unverified `customerEmail` linking
- **Where:** `apps/web/lib/orders-server.ts`
- **Fix:** Link orders only from the authenticated customer session, not a client-provided email.

### [x] N33 — Stale metadata / placeholder email / privacy unlinked / nested main
- **Where:** web layout/pages/footer/privacy
- **Fix:** Update metadata/links and fix invalid nested `<main>`.

### [x] N34 — Home counts unavailable flavours
- **Where:** `apps/web/components/shop/*`, `apps/mobile/src/app/(tabs)/index.tsx`
- **Fix:** Use available flavours for counts.

### [!] N35 — iOS launch pending items
- **Where:** `apps/mobile/IOS_LAUNCH.md`, `apps/mobile/app.json`, Vercel env
- **Fix:** `eas init` project id, APNs key/Expo push credentials, App Review bypass env, App Store Connect setup (owner actions). Fix mojibake in `IOS_LAUNCH.md`.

### [x] N36 — Literal `\r` characters in mobile imports
- **Where:** `apps/mobile/src/app/box.tsx`, `apps/mobile/src/context/orders.tsx`
- **Fix:** Normalize line endings/imports.

### [x] N37 — Dead code cleanup
- **Where:** `apps/web/lib/store.ts`, `apps/web/lib/supabase/sync.ts`, `packages/shared/src/{catalog,orders,drops,fulfillment}.ts`, `store-initializer`, `reset-project.js`, unused icons, dead `?q=` UI, duplicate customer loader, dual price formatters
- **Fix:** Remove unused stores/exports/files and consolidate price formatting.

---

## Owner actions required (external)

- [!] Rotate the exposed Shipday webhook token and update `SHIPDAY_WEBHOOK_TOKEN` in Vercel + Shipday dashboard.
- [!] Revoke the Supabase personal access token pasted in chat.
- [!] Run `eas init` / set `extra.eas.projectId` and upload APNs credentials for iOS push.
- [!] Set `KITCHEN_AUTH_SECRET`, `KITCHEN_PASSCODE`, `WA_WORKER_TOKEN` / `NEXT_PUBLIC_WA_WORKER_TOKEN`, and App Review bypass env in Vercel.
