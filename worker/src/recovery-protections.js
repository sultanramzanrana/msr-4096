// Recovery protections: pending recovery, old-device approval/cancel,
// 24-hour delay, and 72-hour post-recovery freeze.
// Ready-in-coder module. Wire into Worker routes only after approval to deploy.
export const RECOVERY_DELAY_MS = 24 * 60 * 60 * 1000;
export const RECOVERY_FREEZE_MS = 72 * 60 * 60 * 1000; export const RECOVERY_HASH_ALGORITHM = 'SHA-512'; export const RECOVERY_APPROVERS_REQUIRED = 2; export const RECOVERY_APPROVERS_TOTAL = 3;

export function normalizePhrase(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

export function parseCombinedLine(value) {
  const parts = String(value || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : '';
}

async function get(store, key) { return store.get ? await store.get(key) : store[key]; }
async function set(store, key, value) { if (store.set) await store.set(key, value); else store[key] = value; }
async function del(store, key) { if (store.delete) await store.delete(key); else delete store[key]; }
const pendingKey = (id) => 'pending-recovery:' + id;
const auditKey = (id) => 'recovery-audit:' + id;
const freezeKey = (id) => 'recovery-freeze:' + id;

async function audit(store, accountId, event, now) {
  const list = (await get(store, auditKey(accountId))) || [];
  list.push({ event, at: now });
  await set(store, auditKey(accountId), list);
  return list;
}

export async function createPendingRecovery({ store, accountId, newDevice, phraseValid, now = Date.now(), notify }) {
  if (!phraseValid) throw new Error('That recovery phrase did not match. Check it and try again.');
  const pending = {
    accountId, newDevice, status: 'pending', active: false,
    createdAt: now, activateAt: now + RECOVERY_DELAY_MS,
    message: 'Recovery is pending. The new device becomes active after 24 hours unless the account owner approves it sooner or cancels it with "This was not me".'
  };
  await set(store, pendingKey(accountId), pending);
  await audit(store, accountId, 'pending-created', now);
  let notified = false;
  if (notify) { try { await notify(pending); notified = true; } catch { notified = false; } }
  return { ...pending, notified, alertOnNextSignIn: true };
}

export async function getPendingRecovery({ store, accountId }) {
  return (await get(store, pendingKey(accountId))) || null;
}

async function complete({ store, pending, now, via }) {
  const done = { ...pending, status: 'active', active: true, completedAt: now, via, freezeUntil: now + RECOVERY_FREEZE_MS };
  await del(store, pendingKey(pending.accountId));
  await set(store, freezeKey(pending.accountId), done.freezeUntil);
  await audit(store, pending.accountId, 'recovery-completed-' + via, now);
  return done;
}

export async function cancelPendingRecovery({ store, accountId, ownerSignedIn, now = Date.now() }) {
  if (!ownerSignedIn) throw new Error('Sign in on your existing device to cancel this recovery.');
  const pending = await getPendingRecovery({ store, accountId });
  if (!pending) return { cancelled: false, message: 'No pending recovery to cancel.' };
  await del(store, pendingKey(accountId));
  await audit(store, accountId, 'pending-cancelled', now);
  return { cancelled: true, message: 'Pending recovery cancelled. The new device was not activated.' };
}

export async function approvePendingRecovery({ store, accountId, ownerSignedIn, fingerprintVerified, explicitApproval, now = Date.now() }) { if (!fingerprintVerified) throw new Error('Verify with fingerprint on your existing device first.'); if (!explicitApproval) throw new Error('Tap the final Approve button to authorize. Fingerprint alone does not authorize recovery.');
  if (!ownerSignedIn) throw new Error('Sign in on your existing device to approve this recovery.');
  const pending = await getPendingRecovery({ store, accountId });
  if (!pending) throw new Error('No pending recovery to approve.');
  return complete({ store, pending, now, via: 'old-device-approval' });
}

export async function activateDueRecovery({ store, accountId, now = Date.now() }) {
  const pending = await getPendingRecovery({ store, accountId });
  if (!pending) return null;
  if (now < pending.activateAt) return { ...pending, active: false };
  return complete({ store, pending, now, via: 'delay-expiry' });
}

export function backupApprovalsSufficient(approvals) { return [...new Set(approvals || [])].length >= RECOVERY_APPROVERS_REQUIRED; } export async function recordBackupApproval({ store, accountId, approverId, now = Date.now() }) { const pending = await getPendingRecovery({ store, accountId }); if (!pending) throw new Error('No pending recovery.'); pending.approvals = [...new Set([...(pending.approvals || []), approverId])]; await set(store, pendingKey(accountId), pending); await audit(store, accountId, 'backup-approval', now); return { approvals: pending.approvals, sufficient: backupApprovalsSufficient(pending.approvals), required: RECOVERY_APPROVERS_REQUIRED, total: RECOVERY_APPROVERS_TOTAL }; } export async function assertSensitiveChangeAllowed({ store, accountId, now = Date.now() }) {
  const freezeUntil = await get(store, freezeKey(accountId));
  if (freezeUntil && now < freezeUntil) {
    throw new Error('Plan, payment, and sensitive changes are paused for 72 hours after recovery. Normal sign-in and dashboard viewing still work.');
  }
  return { allowed: true };
}
