// Example: fresh approval before one important action.
//
// The product shows the customer plain words on the device first
// ("Confirm it is you"). The gate token comes from the device
// confirmation flow (Auth96 client). Only an opaque target reference
// and its digest reach the API — never customer content.

import { createApi96Client, actionDigest } from "../client.mjs";

const api = createApi96Client({ baseUrl: "https://msr4096.com" });

export async function confirmDelete({ username, itemReference, gateToken }) {
  const app = "photo-vault-96";
  const action = "delete";
  const digest = await actionDigest(app, action, itemReference, username);
  try {
    const res = await api.requestAppApproval({
      username, app, action, target: itemReference, digest, gateToken,
    });
    return res.approved === true;
  } catch {
    // Refused, expired or offline: nothing was changed.
    // Show the customer only: "That did not confirm. Nothing was changed."
    return false;
  }
}
