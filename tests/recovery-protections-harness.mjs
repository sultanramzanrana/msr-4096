import assert from 'node:assert/strict';
import { createPendingRecovery, cancelPendingRecovery, approvePendingRecovery, activateDueRecovery, assertSensitiveChangeAllowed, normalizePhrase, parseCombinedLine, RECOVERY_DELAY_MS, RECOVERY_HASH_ALGORITHM, RECOVERY_APPROVERS_REQUIRED, RECOVERY_APPROVERS_TOTAL, recordBackupApproval, backupApprovalsSufficient } from '../worker/src/recovery-protections.js';
let pass = 0;
const ok = (name) => { pass++; console.log('PASS', name); };
const t0 = 1700000000000;
// wrong phrase rejected
await assert.rejects(() => createPendingRecovery({ store: {}, accountId: 'a1', newDevice: 'new', phraseValid: false, now: t0 }), /did not match/); ok('wrong phrase rejected');
// phrase creates pending, not active
let store = {};
let p = await createPendingRecovery({ store, accountId: 'a1', newDevice: 'new', phraseValid: true, now: t0 });
assert.equal(p.status, 'pending'); assert.equal(p.active, false); assert.equal(p.activateAt, t0 + RECOVERY_DELAY_MS); ok('phrase creates pending not active');
// cancel works
let c = await cancelPendingRecovery({ store, accountId: 'a1', ownerSignedIn: true, now: t0 + 1000 });
assert.equal(c.cancelled, true); assert.equal(await activateDueRecovery({ store, accountId: 'a1', now: t0 + RECOVERY_DELAY_MS + 1 }), null); ok('cancel works');
// old-device approve activates immediately + freeze blocks plan change
store = {};
await createPendingRecovery({ store, accountId: 'a2', newDevice: 'new', phraseValid: true, now: t0 });
let a = await approvePendingRecovery({ store, accountId: 'a2', ownerSignedIn: true, fingerprintVerified: true, explicitApproval: true, now: t0 + 1000 });
assert.equal(a.active, true); ok('old-device approve activates');
await assert.rejects(() => assertSensitiveChangeAllowed({ store, accountId: 'a2', now: t0 + 2000 }), /72 hours/); ok('freeze blocks plan change');
// delay expiry activates
store = {};
await createPendingRecovery({ store, accountId: 'a3', newDevice: 'new', phraseValid: true, now: t0 });
let early = await activateDueRecovery({ store, accountId: 'a3', now: t0 + 1000 });
assert.equal(early.active, false);
let due = await activateDueRecovery({ store, accountId: 'a3', now: t0 + RECOVERY_DELAY_MS });
assert.equal(due.active, true); ok('delay expiry activates');
// normalization + combined line kept
assert.equal(normalizePhrase('  Alpha,  BRAVO! '), 'alpha bravo');
assert.equal(parseCombinedLine('old line\nalpha bravo'), 'alpha bravo'); ok('normalization and combined-line parsing');
assert.equal(RECOVERY_HASH_ALGORITHM, 'SHA-512'); ok('SHA-512 naming'); store = {}; await createPendingRecovery({ store, accountId: 'a4', newDevice: 'new', phraseValid: true, now: t0 }); await assert.rejects(() => approvePendingRecovery({ store, accountId: 'a4', ownerSignedIn: true, fingerprintVerified: true, explicitApproval: false, now: t0 }), /final Approve/); ok('fingerprint-only without button does not authorize'); await assert.rejects(() => approvePendingRecovery({ store, accountId: 'a4', ownerSignedIn: true, fingerprintVerified: false, explicitApproval: true, now: t0 }), /fingerprint/); ok('explicit approval flag and fingerprint both required'); let b1 = await recordBackupApproval({ store, accountId: 'a4', approverId: 'approver-1', now: t0 }); assert.equal(b1.sufficient, false); let b2 = await recordBackupApproval({ store, accountId: 'a4', approverId: 'approver-2', now: t0 }); assert.equal(b2.sufficient, true); assert.equal(RECOVERY_APPROVERS_REQUIRED, 2); assert.equal(RECOVERY_APPROVERS_TOTAL, 3); assert.equal(backupApprovalsSufficient(['x']), false); assert.equal(backupApprovalsSufficient(['x', 'y']), true); ok('backup needs 2 of 3 approvals'); console.log('TOTAL PASS', pass, '/ 11');
