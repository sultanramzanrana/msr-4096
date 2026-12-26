# 96 API — Personal Core

**Try it:** [TRY-IT.md](TRY-IT.md) — live health and capabilities, the single-person (Personal, FREE) SDK, and one example for each of the 19 products. The protection core stays private; this folder is the public contract only.

One 96 login and one protection system for every 96 product. The 96 API
lets a product ask for fresh device confirmation before an important
action and show the customer a clean record of what was approved.

96 is background security, never a gate on normal use. Reading, browsing
and ordinary work stay fast. Fresh confirmation is asked only for
important actions such as deleting, sharing, exporting, paying, changing
recovery, or revoking a device.

## What is in this folder

- `POSSIBILITIES.md` — where the 96 API can be used, by product and by
  kind of action, with honest status for each use.
- `PRODUCT-MAP.md` — the 19-project map: Security, Education and
  Expansion, and what the API does in each one.
- `openapi.yaml` — machine-readable description of the current public
  endpoints.
- `personal-core.mjs` — Personal-tier SDK: one login, fresh approval,
  sealed-record envelope validation, custodian/recovery contract,
  self-check, and the 19-product registry.
- `client.mjs` — a small public JavaScript client. It stores nothing,
  sends no customer content, and fails closed on any refusal.
- `TRY-IT.md` — live links, quick start, honest limits, all 19 products.
- `examples/` — short integration examples, including
  `examples/products/` with one example per product (19).
- `test_api96_public.mjs`, `test_personal_core.mjs` — tests, mock server only.

## Honest status (2026-12-26)

| Surface | Status |
|---|---|
| Shared app approval (`POST /api/approval/app-approve`) | Deployed on `msr4096.com`; health and fail-closed checks passed 2026-12-24. Device-bound phone test still required before any production claim. |
| Health / capabilities / catalog / self-check (`/api96/health`, `/api96/capabilities`, `/api96/products`, `/api96/products/{id}`, `/api96/products/{id}/actions`, `/api96/self-check`) | Live surface; 19 products, 73 fresh-approval actions; `productionReady: false`. |
| Fresh-approval check/verify, sealed validate (`/api96/fresh-approval/check`, `/api96/fresh-approval/verify`, `/api96/sealed/validate`) | Live; check never approves, sealed validation stores nothing and cannot decrypt. |
| Custodian (`/api96/custodian/status`, enroll/recovery endpoints) | Sealed-record persistence deployed; sealed notices queued in code, delivery channel not wired, fail-closed; `productionReady: false`. |
| Device register/challenge, ignition, work assign/status (5 routes) | **Not live (404, checked 2026-12-26); removed from OpenAPI and client.** Return only after a secure implementation passes tests. |
| Sealed-data sync references, signed webhooks, developer keys | Live on server, phone test pending, `productionReady:false`. Scoped per product, shown once, hash-only storage; https signed events with retry; sync metadata only. Payment offline bank only. See `POSSIBILITIES.md`. |

Nothing here is production-ready until the device-bound phone test and
an free review (DeepSeek/ChatGPT/GPU only, no paid audit) pass. This folder describes the public contract
only; the protection core stays private and is never described here.

## Rules every integration must keep

1. One login. A product never creates its own signup, password or
   account for the customer.
2. Customer data stays with the customer. Products send the API only
   an opaque target reference or digest — never photos, files, voice,
   messages, meeting content, passwords or readable records.
3. Important actions need fresh confirmation bound to the exact
   product, action and target. A confirmation for one product never
   opens another.
4. The device shows the real action in plain words. If the words and
   the action do not match, confirmation fails.
5. Refused, expired, offline or mismatched means nothing changes.
6. Tokens are short-lived and single-purpose. A stolen token from one
   product cannot be replayed in another.
7. Recovery involves three custodians chosen by the owner, any two required, proof, a
   waiting period, holder notification and a veto opportunity. The
   custodians' passphrases are never stored by us.
8. Quantum wording is "quantum-ready, both required" once deployed —
   classical and post-quantum checks both required, and if one fails,
   signing stops. No stronger claim is made.

## Quick start

```js
import { createApi96Client } from "./client.mjs";

const api = createApi96Client({ baseUrl: "https://msr4096.com" });

// Fresh approval for exactly one important action. `gateToken` comes
// from the device confirmation flow (see the Auth96 client); the API
// never receives customer content, only the action digest.
const result = await api.requestAppApproval({
  username: "customer-name",
  app: "photo-vault-96",
  action: "delete",
  digest: "<sha256 hex of app|action|opaque-target|username>",
  target: "item-reference",
  gateToken: "<single-use proof from device confirmation>",
});
if (!result.approved) {
  // Nothing was changed. Show the customer plain words only.
}
```

Customer-facing words stay clean: "One 96 login for every app.",
"Confirm it is you", "That did not confirm. Nothing was changed."
Technical detail belongs in developer logs, never on the customer
screen.
