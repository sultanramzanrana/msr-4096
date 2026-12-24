// Example: Clone Voice 96 (education) on the Personal tier.
// Frontend: none | Backend: planned | Auth: parent-one-login
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "clone-voice-96", action: "revoke" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "clone-voice-96", username });
}

// Fresh approval before the important "revoke" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmRevoke({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "revoke", target: targetReference, gateToken });
    return res.approved === true;
  } catch {
    return false; // "That did not confirm. Nothing was changed."
  }
}
