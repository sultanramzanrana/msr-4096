# MSR 4096 Security Architecture (public summary)

No secrets or server code in this public repo. Server code: private repo msr-4096-server.

## Decisions (Sultan, final)
- Platforms: Android, iPhone, Desktop.
- Maximum security, zero-trust strict: every API call authenticated and authorized for its own account only.
- Hardware-backed WebAuthn passkeys, user verification required. Strict device-bound: synced/backup-eligible passkeys are rejected (WebAuthn BE flag). Fallback tier: if a browser/authenticator cannot provide a device-bound credential, registration is refused rather than silently downgraded; use a hardware security key / NFC authenticator.
- Recovery: 2-of-3 approvers (final decision; an approver may be unavailable). Current live recovery is a single recovery phrase (salted PBKDF2 hash, rate-limited, revokes old credentials and sessions). 2-of-3 multi-party recovery is the designed next step, not yet live - do not claim it is live.
- Sessions: short-lived (1 hour), hashed at rest, rotating refresh, bound to credential and client.
- Challenges: server-issued, 5-minute expiry, single-use (replay rejected).
- Audit log per account.

## Hybrid / PQC-ready (crypto agility)
Traditional WebAuthn (ES256/RS256) today. No quantum-proof claim is made. Migration path: hybrid key establishment ML-KEM-768 + X25519 and signatures ML-DSA-65 alongside traditional algorithms when WebAuthn/browser and Cloudflare support allow, with algorithm negotiation and credential re-registration.

## Claims
MSR 4096 does not claim AI-proof, quantum-proof, or never-open encryption. It is designed to resist automated attacks using standard, reviewed cryptography.

## Server protection (96 expansion)
- Server auth: WebAuthn assertion verified server-side; API protection: strict origin/CORS, no-store, nosniff, per-IP and per-account rate limits, own-account authorization only.
- Audit log per account (register, login, recovery, revoke, rotation, binding mismatch).
- KMS/HSM design: production keys in Cloudflare secrets/KMS or external HSM, envelope encryption, key rotation, no keys in repos; not yet provisioned - design only.
- DDoS/WAF: Cloudflare edge DDoS protection applies to pages.dev/workers.dev; custom WAF rules require a custom domain zone (not available on pages.dev), so no custom WAF is claimed.
- Backup encryption: AES-256-GCM encrypted backups with keys held outside the backup; restore tested before reliance.
- DB: Cloudflare KV MSR96_KV now; D1 if relational queries/transactions are needed.
