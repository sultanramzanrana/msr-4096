# Try 96 — Personal Core & API

One person, one 96 login for every product. The Personal tier is
**FREE**. This public package is the contract and client only — the
protection core stays private and is never published.

**Please try it and tell us what breaks.** Health and capabilities
are live now; approval needs the device confirmation flow. Honest
limit first: the server reports `productionReady: false`. The
device-bound phone test and a free review (DeepSeek/ChatGPT/GPU only, no paid audit) must pass before
any production claim, and nothing here should protect real customer
data yet.

## 1. Live checks (no account, no key)

- Health: https://msr4096.com/api96/health
- Capabilities: https://msr4096.com/api96/capabilities
- Products (19): https://msr4096.com/api96/products
- Self-check: https://msr4096.com/api96/self-check
- Custodian status: https://msr4096.com/api96/custodian/status
- Approval health: https://msr4096.com/api/approval/health
- Source: https://github.com/sultanramzanrana/msr-4096/tree/main/api

```sh
curl -s https://msr4096.com/api96/health
curl -s https://msr4096.com/api96/capabilities
curl -s https://msr4096.com/api96/products
curl -s https://msr4096.com/api96/products/photo-vault-96/actions
curl -s https://msr4096.com/api96/self-check
```

Expected today: `ok:true`, live = one-login approval, fresh
fingerprint approval, app approval, sealed envelope validation,
19-product catalog, per-product capabilities/actions, fresh-approval
contract check + verify, self-check, custodian recovery persistence
(sealed records); designed = custodian notice delivery channel, sealed sync
references; proposed = signed webhooks, developer keys, commerce
step-up; `productionReady:false`.

## 2. Run the client (Node 18+)

```sh
git clone https://github.com/sultanramzanrana/msr-4096.git
cd msr-4096/api
node test_api96_public.mjs
node test_personal_core.mjs
```

```js
import { createPersonalCore } from "./personal-core.mjs";

const core = createPersonalCore({
  product: "photo-vault-96", username: "your-96-username" });
console.log(await core.selfCheck());   // live health + capabilities
console.log(core.oneLogin);            // one login, no product password
```

Fresh approval for one important action (the gate token comes from
the device confirmation flow and is single-use; only an opaque
reference and its digest reach the API, never customer content):

```js
const ok = await core.freshApproval({
  action: "delete", target: "item-reference-1", gateToken });
```

## 3. All 19 products

| Product | Ecosystem | Product id | Example action | Frontend | Example |
|---|---|---|---|---|---|
| Noor Agent 96 | education | `noor-agent-96` | send | [live](https://noor.msr4096.com/) | [example](examples/products/noor-agent-96.mjs) |
| FirstStep96 | education | `firststep96` | export | [live](https://firststep.msr4096.com/) | [example](examples/products/firststep96.mjs) |
| AI Teacher 96 | education | `ai-teacher-96` | export-data | [live](https://beast-mode-96.github.io/ai-teacher-96-website/) | [example](examples/products/ai-teacher-96.mjs) |
| Urdu Voice 96 | education | `urdu-voice-96` | revoke-voice | [live](https://urdu-voice-96.sultanramzanrana.workers.dev/) | [example](examples/products/urdu-voice-96.mjs) |
| Clone Voice 96 | education | `clone-voice-96` | revoke-voice | none | [example](examples/products/clone-voice-96.mjs) |
| MSR 4096 | security | `msr-4096` | revoke-device | [live](https://msr4096.com/) | [example](examples/products/msr-4096.mjs) |
| Security96 | security | `security96` | export-report | [live](https://sultanramzanrana.github.io/security96-website/) | [example](examples/products/security96.mjs) |
| Photo Vault 96 | security | `photo-vault-96` | delete | [live](https://sultanramzanrana.github.io/photo-vault-96-website/) | [example](examples/products/photo-vault-96.mjs) |
| 96 Digital Vault | security | `digital-vault-96` | reveal | device-only | [example](examples/products/digital-vault-96.mjs) |
| 96 Distribution | security | `distribution-96` | replace-custodian | planned | [example](examples/products/distribution-96.mjs) |
| VPN 96 | security | `vpn-96` | delete-account | planned | [example](examples/products/vpn-96.mjs) |
| Simple 96 | security | `simple-96` | delete-account | [live](https://beast-mode-96.github.io/simple-96-website/) | [example](examples/products/simple-96.mjs) |
| Meeting Notes 96 | security | `meeting-notes-96` | share | [live](https://sultanramzanrana.github.io/meeting-notes-96-website/) | [example](examples/products/meeting-notes-96.mjs) |
| Floating Meter96 | expansion | `floating-meter96` | sync-on | planned | [example](examples/products/floating-meter96.mjs) |
| Dropoo | expansion | `dropoo` | payout | [live](https://sultanramzanrana.github.io/dropoo-website/) | [example](examples/products/dropoo.mjs) |
| OTT 96 | expansion | `ott-96` | publish | [live](https://beast-mode-96.github.io/msr-ott-website/) | [example](examples/products/ott-96.mjs) |
| CrossPost96 | expansion | `crosspost96` | disconnect | [live](https://crosspost96.msr4096.com/) | [example](examples/products/crosspost96.mjs) |
| Aman Majlis | expansion | `aman-majlis` | moderate | [live](https://mena-social-site.sultanramzanrana.workers.dev/) | [example](examples/products/aman-majlis.mjs) |
| Radio96 | expansion | `radio96` | go-live | [live](https://beast-mode-96.github.io/radio96-website/) | [example](examples/products/radio96.mjs) |

Registry-ready does not mean wired, and wired does not mean
production-ready. Frontend/backend status per product is in
`personal-core.mjs` (`PRODUCTS`) and `PRODUCT-MAP.md`, stated
honestly as live, planned or none.

## 4. Live contracts, honest limits

- **Sealed records:** `POST /api96/sealed/validate` validates the exact
  ciphertext-only envelope shape; nothing is stored and the server
  cannot decrypt. Sealed-record sync itself is designed, not live.
- **Custodians & recovery:** status, enroll and recovery
  request/approve/veto/finalize endpoints persist sealed records only:
  exactly 3 custodians, any 2 plus the server, proof hash only,
  30-day waiting, veto. Notice delivery is not wired, so
  `productionReady` stays false. No single custodian can recover
  alone; custodian passphrases are never stored by us.
- **Self-check:** `GET /api96/self-check` reports endpoint/product/
  action counts, checks and blockers, with `productionReady` exactly
  as stated. The SDK `selfCheck()` reads it with health/capabilities.

## 5. Rules that never bend

1. One login. No per-product signup, password or account.
2. Customer data stays with the customer, sealed on their device.
   The API receives opaque references and digests only.
3. Fresh confirmation is bound to the exact product, action and
   target. One product's approval never opens another.
4. Refused, expired, offline or mismatched means nothing changes.
5. Quantum wording is "quantum-ready, both required" once deployed —
   classical and post-quantum both required, one fails, signing
   stops. No stronger claim is made.

## 6. Report what you find

Open an issue on https://github.com/sultanramzanrana/msr-4096 or
write to ceo@msr4096.com. Please include the exact URL or file, what
you expected, and what happened. Never send passwords, passphrases,
recovery phrases, private keys or customer data.
