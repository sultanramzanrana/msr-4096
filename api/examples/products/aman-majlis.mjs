// Example: Aman Majlis (expansion) on the Personal tier.
// Frontend: https://mena-social-site.sultanramzanrana.workers.dev/ | Backend: live | Auth: product-accounts-96-protected
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "aman-majlis", action: "moderate" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "aman-majlis", username });
}

// Fresh approval before the important "moderate" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmModerate({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "moderate", target: targetReference, gateToken });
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
