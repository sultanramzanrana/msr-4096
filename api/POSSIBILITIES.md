# 96 API — Possibilities

Where the 96 API can be used, what it must never do, and the honest
status of each possibility. Checked against the six permanent 96
points before writing: one login; customer data never readable by the
server; key in parts, never assembled, only results combine; no blind
signing, no server backup key, shares never co-located, no secrets in
logs; three custodians (2-of-3) with separate passphrases never stored by us,
recovery only after proof + waiting + veto; classical + post-quantum
both required once deployed, one failure stops signing, never a
"quantum-proof" claim.

Status words: **Live** = deployed and checked. **Coder** = built and
tested locally, not deployed. **Designed** = written design, not built.
**Proposed** = possibility recorded here, needs Sultan's order.

## 1. One login for every product — Coder, partly Live

The same 96 username and registered device work in every product.
Security products share the one 96 login; Education products share the
one parent 96 login; children never log in. No product adds its own
signup or password. Registry today covers 13 products (Security 8 +
Education 5); Expansion products join the same login only where an
account is genuinely needed.

API uses: sign-in proof, remembered username only, device list,
add-device and revoke-device with fresh confirmation. A revoked device
is refused everywhere, not product by product.

## 2. Fresh approval for important actions — Live (server), phone test pending

`POST /api/approval/app-approve` returns a signed approval bound to
exactly one product, action, target digest and approver, expiring in
120 seconds, single-use. The server audit record holds app, action,
digest and time only — no content, filename or title.

Where it fits: delete, share, download, export, bulk delete, reveal a
vault item, replace a custodian, enrol or revoke a voice, delete a
child profile, send or pay through an agent, run a deep security check
on an authorized target, publish or schedule a post, change payout
details, cancel a subscription. Normal reading and browsing never ask.

## 3. Device registration and ignition — Not live, removed

This is a future possibility only. The former device-register,
device-challenge and ignition routes returned 404 live on 2026-12-26
and were removed from OpenAPI and the public client. A secure version
must require a validated device public key and a signature before any
session is issued.

Where it fits: background device trust for every app, lost-device
freeze, new-device approval by an existing device, per-device revoke
that takes effect across the ecosystem.

## 4. Protected work assignment — Not live, removed

This is a future possibility only. The former work-assign and
work-status routes returned 404 live on 2026-12-26 and were removed
from OpenAPI and the public client. A secure version may carry only
references and digests, never readable work content.

Where it fits: CrossPost96 publish/schedule jobs, Security96
authorized checks, Noor Agent 96 send/pay/delete/login actions,
Meeting Notes export jobs, OTT 96 publishing, Aman Majlis moderation
actions. The work payload carries references and digests, never
customer content the server could read.

## 5. Sealed-data sync references — Live (server), phone test pending

Products may store sealed (encrypted-on-device) records with a sync
service and use the API only for opaque references, epoch and audit.
The server holds ciphertext and wrapped keys it cannot open; titles,
filenames, photos, voice and messages never reach the API.

Where it fits: Photo Vault 96, Meeting Notes 96, 96 Digital Vault,
Simple 96 recovery references, AI Teacher 96 parent records. Delete
means destroying wrapped keys so copies become unreadable.

## 6. Custodian and recovery status — Designed

The owner adds exactly three custodians; recovery requires any two of the three plus the server, never one alone. The API can report recovery
state (not started, proof received, waiting, vetoed, completed) and
accept a holder veto through a route the custodian and server cannot
override. It never receives or stores the custodian's passphrase, and
a false claim changes nothing by itself.

Where it fits: every account product. Waiting period cannot be
shortened by collusion, support, urgency or fee.

## 7. Customer self-check and audit export — Designed

The customer can check their own devices, custodian, approvals and
recovery status, and export the audit record, without trusting our
word. Audit entries hold event type, product, action and time only.

## 8. Signed event webhooks — Live (server), phone test pending

Products subscribe to signed events: approval completed, device
revoked, recovery started, recovery vetoed, custodian replaced.
Events carry ids and digests only, are replay-protected, and a missed
event never silently grants anything — products re-check state.

## 9. Developer integration keys — Live (server), phone test pending

Third-party developers get scoped, product-bound, revocable keys with
rate limits and a capability matrix. A developer key is never a master
key, never opens customer data, and every important action still
needs the customer's own fresh confirmation.

## 10. Commerce step-up confirmation — Proposed

Checkout, refund, payout-account change and subscription cancel ask
for fresh confirmation bound to the exact amount and destination shown
on the device in plain words. If the shown words and the signed
action differ, confirmation fails.

## 11. Enterprise dual approval — Designed

Company vaults and distribution require two named approvers for
reveal, export and custodian replacement. No single admin, support
agent or server operator can open an account alone.

## 12. Capability and health discovery — Coder

`GET` health and capability responses let a product learn which
surfaces are actually available and fail closed when one is not,
instead of guessing or falling back to a weaker path.

## What the API will never do

- Create a second login, password or account per product.
- Receive or store readable customer data, passphrases, shares or
  private keys.
- Assemble a full key in one place, or join shares; only results
  combine.
- Approve an action the device did not show in plain words.
- Let a token from one product open another product or action.
- Shorten a recovery waiting period, or let support reset anything.
- Fall back to classical-only signing when the post-quantum check
  fails, once hybrid signing is deployed.
- Claim production readiness before the device-bound phone test and
  free review (DeepSeek/ChatGPT/GPU only, no paid audit) pass.
