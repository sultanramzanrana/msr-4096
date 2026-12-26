// Example: Urdu Voice 96 (education) on the Personal tier.
// Frontend: https://urdu-voice-96.sultanramzanrana.workers.dev/ | Backend: planned | Auth: parent-one-login
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "urdu-voice-96", action: "revoke-voice" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "urdu-voice-96", username });
}

// Fresh approval before the important "revoke-voice" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmRevoke({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "revoke-voice", target: targetReference, gateToken });
    return res.approved === true;
  } catch {
    return false; // "That did not confirm. Nothing was changed."
  }
}

// Usable without a gate proof: live catalog entry + self-check.
export async function catalogAndSelfCheck(username) {
  const core = personalCoreFor(username);
  const [product, check] = await Promise.all([
    core.catalogEntry(), core.selfCheck()]);
  return { product: product.id, actions: product.actions,
    productionReady: check.productionReady };
}
