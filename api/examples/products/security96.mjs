// Example: Security96 (security) on the Personal tier.
// Frontend: live-origin-unrecorded | Backend: planned | Auth: one-login
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "security96", action: "export-report" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "security96", username });
}

// Fresh approval before the important "export-report" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmExport({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "export-report", target: targetReference, gateToken });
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
