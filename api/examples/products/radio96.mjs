// Example: Radio96 (expansion) on the Personal tier.
// Frontend: https://beast-mode-96.github.io/radio96-website/ | Backend: planned | Auth: product-accounts-96-protected
// Honest status: registry example only where wiring is not live yet.
// Nothing here sends customer content; only an opaque reference.
import { createPersonalCore } from "../../personal-core.mjs";

export const example = Object.freeze({ product: "radio96", action: "go-live" });

export function personalCoreFor(username) {
  return createPersonalCore({ product: "radio96", username });
}

// Fresh approval before the important "go-live" action.
// gateToken comes from the device confirmation flow (single-use).
export async function confirmGoLive({ username, targetReference, gateToken }) {
  try {
    const res = await personalCoreFor(username).freshApproval({
      action: "go-live", target: targetReference, gateToken });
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
