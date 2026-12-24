// Example: Dropoo (expansion) on the Personal tier.
// Frontend: https://sultanramzanrana.github.io/dropoo-website/ | Backend: live-origin-unrecorded | Auth: product-accounts-96-protected
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "dropoo", action: "payout-change" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "dropoo", username });
}

// Fresh approval before the important "payout-change" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmPayoutChange({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "payout-change", target: targetReference, gateToken });
    return res.approved === true;
  } catch {
    return false; // "That did not confirm. Nothing was changed."
  }
}
