# 96 API — Product Map (18 projects)

One login per ecosystem. Security products share the one 96 login.
Education products share the one parent 96 login; children never log
in. Expansion products use the same 96 login only where an account is
genuinely needed — never a new signup.

Status is honest per product: registry-ready does not mean the client
is wired, and wired does not mean production-ready. The device-bound
phone test and free review (DeepSeek/ChatGPT/GPU only, no paid audit) gate every production claim.

## Security ecosystem (8)

| Product | API use | Status |
|---|---|---|
| MSR 4096 | One login, add/revoke device, recovery, delete account | Approval server live; phone test pending |
| Security96 | Fresh approval before an authorized deep check or report export; exact-target approval token | Approval endpoint live; checker runs only on approved target |
| Photo Vault 96 | Fresh approval for delete, download, export, share, bulk delete, import, recovery | Client wired; shared-96 checklist 8/8; hosted-approval origin + phone test pending |
| 96 Digital Vault | Fresh approval for reveal, export, delete, recovery | Registry-ready; native client wiring pending |
| 96 Distribution | Approve, recovery, replace custodian; enterprise dual approval | Registry-ready; design stage |
| VPN 96 | Delete account, export settings | Registry-ready |
| Simple 96 | Delete account, export, recovery; device signatures stay on device | Registry-ready; messages never reach the API |
| Meeting Notes 96 | Fresh approval for share, export, delete | Client wired; phone test pending |

## Education ecosystem (5) — one parent login

| Product | API use | Status |
|---|---|---|
| Noor Agent 96 | Fresh approval before send, pay, delete, login actions | Registry-ready; agent never acts on important actions without approval |
| FirstStep96 | Parent surface only: export, delete, sync-on. Child surface has no login | Registry-ready; child never sees a login |
| AI Teacher 96 | Parent sign-in with 96; fresh approval for export data, delete account, delete child, enrol voice | Client wired; hosted-approval origin + phone test pending |
| Urdu Voice 96 | Fresh approval for enrol, revoke, delete voice, export | Gate built and tested; voice audio never uploaded |
| Clone Voice 96 | Fresh approval for enrol, revoke, delete voice, export | Gate built and tested; own adult voice only, consent first |

## Expansion (5)

| Product | API use | Status |
|---|---|---|
| Floating Meter96 | No account needed for the meter; optional device registration only if sync is ever added | Proposed; no login added |
| Dropoo | Same 96 login for seller/buyer important actions; delivery details stay minimum and short-lived | Proposed; not live |
| OTT 96 | Same 96 login; fresh approval for publish and payout changes | Proposed |
| CrossPost96 | Protected work assignment for publish/schedule; fresh approval for channel connect/disconnect | Work-assignment coder-tested; Meta connect fail-closed until secure secret entry |
| Aman Majlis | Same 96 login; fresh approval for moderation and account actions, in the customer's own language | Proposed; website live, API not wired |

## Rules that apply to every row

- Tokens are bound to the exact product and action; one product's
  token never opens another.
- The API receives opaque references and digests only — never photos,
  voice, messages, meeting content, child data or passwords.
- Refused, expired, offline or mismatched confirmation changes
  nothing.
- A revoked device is refused across the ecosystem.
- Recovery is 2-of-3 custodians plus server, proof, waiting period, notification and
  veto. Custodian passphrases are never stored by us.
