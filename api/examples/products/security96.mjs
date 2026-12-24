// Example: Security96 (security) on the Personal tier.
// Frontend: live-origin-unrecorded | Backend: planned | Auth: one-login
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "security96", action: "export" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "security96", username });
}

// Fresh approval before the important "export" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmExport({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "export", target: targetReference, gateToken });
    return res.approved === true;
  } catch {
    return false; // "That did not confirm. Nothing was changed."
  }
}
