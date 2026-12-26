// Example: Simple 96 (security) on the Personal tier.
// Frontend: https://beast-mode-96.github.io/simple-96-website/ | Backend: live-origin-unrecorded | Auth: one-login
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "simple-96", action: "delete-account" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "simple-96", username });
}

// Fresh approval before the important "delete-account" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmDeleteAccount({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "delete-account", target: targetReference, gateToken });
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
