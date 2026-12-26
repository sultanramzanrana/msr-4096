// Example: AI Teacher 96 (education) on the Personal tier.
// Frontend: https://beast-mode-96.github.io/ai-teacher-96-website/ | Backend: planned | Auth: parent-one-login
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "ai-teacher-96", action: "export-data" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "ai-teacher-96", username });
}

// Fresh approval before the important "export-data" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmExport({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "export-data", target: targetReference, gateToken });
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
