// Example: 96 Digital Vault (security) on the Personal tier.
// Frontend: device-only | Backend: none | Auth: one-login
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "digital-vault-96", action: "reveal" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "digital-vault-96", username });
}

// Fresh approval before the important "reveal" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmReveal({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "reveal", target: targetReference, gateToken });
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
