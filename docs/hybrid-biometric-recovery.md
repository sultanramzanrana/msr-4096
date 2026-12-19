# Option C — Hybrid Biometric Recovery (locked design)

Status: ready in coder on branch `recovery-protections-ready`. Not merged, not live.
Sultan corrections override any pasted text: **SHA-512** (not SHA-256), recovery approvers **2-of-3** (not 3), and a **final approval button on the old device is required** — fingerprint plus explicit Approve tap, never automatic.

## Primary recovery — old device available
1. New device starts a recovery request.
2. Recovery phrase is verified (phrase hash only on server, SHA-512).
3. Old device shows the pending request with new-device details.
4. Owner verifies with fingerprint in secure hardware on the old device.
5. Owner must then tap the final **Approve** button. Fingerprint alone never authorizes.
6. Old device signature authorizes the new device; fresh keys are created for the new device.
7. Owner may instead tap **This was not me** to cancel.

## Backup recovery — old device lost
1. Recovery phrase verification (SHA-512 hash only).
2. **2-of-3** independent recovery approvers must approve. One approval is insufficient; two are sufficient.
3. 24-hour delay before activation.
4. Owner notification/alert (email if a proven route exists, otherwise audit record plus pending alert on next sign-in/dashboard; email delivery is unproven until tested).
5. Owner can cancel during the delay.
6. On completion: fresh keys, old credentials revoked.
7. 72-hour payment/plan freeze after recovery completes. Normal sign-in and dashboard viewing remain allowed.

## Security rules
- No fingerprint image or template on the server, ever.
- Fingerprint verification happens in secure hardware on the device.
- Phrase stored only as a SHA-512 hash.
- Private keys are non-exportable.
- Old credentials are revoked when recovery completes.
- Rate limiting on recovery attempts and a full audit log of create/approve/cancel/complete events.
- Final approval button on the old device is required in the primary flow; approval is never automatic.
- Approver threshold is 2-of-3 in the backup flow.

## Constants
- `RECOVERY_HASH_ALGORITHM = 'SHA-512'`
- `RECOVERY_APPROVERS_REQUIRED = 2`
- `RECOVERY_APPROVERS_TOTAL = 3`
- `RECOVERY_DELAY_MS = 24 hours`
- `RECOVERY_FREEZE_MS = 72 hours`
