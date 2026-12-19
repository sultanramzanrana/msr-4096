// Adds Terms / Privacy / Refund footer links to every HTML page.
// The legal pages themselves already contain the same footer, so they are skipped.
const LEGAL_PATHS = new Set([
  "/terms", "/terms.html", "/privacy", "/privacy.html", "/refund", "/refund.html"
]);

const LEGAL_INNER =
  '<nav aria-label="Legal" style="display:flex;gap:18px;justify-content:center;flex-wrap:wrap">'
  + '<a href="/terms" style="color:#ffd66b">Terms</a>'
  + '<a href="/privacy" style="color:#ffd66b">Privacy</a>'
  + '<a href="/refund" style="color:#ffd66b">Refund</a>'
  + '<a href="mailto:sultanramzanrana@muse.ai" style="color:#ffd66b">Support</a>'
  + '</nav>'
  + '<div style="padding-bottom:90px"></div>'
  ; const FOOTER = '<footer class="msr-legal-footer" style="text-align:center;padding:28px 18px 40px;color:#b9c4d8;font-family:Inter,system-ui,sans-serif;line-height:1.7">' + LEGAL_INNER + '<p style="text-align:center">© 2026 Sultan Ramzan, operating MSR 4096</p></footer>';

export async function onRequest(context) {
  const response = await context.next();
  try {
    const url = new URL(context.request.url);
    if (LEGAL_PATHS.has(url.pathname)) return response;
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html")) return response;
    let added = false; return new HTMLRewriter().on("footer", { element(element) { if (!added) { added = true; element.append(LEGAL_INNER, { html: true }); } } })
      .on("body", {
        element(element) {
          element.onEndTag((end) => { if (!added) { added = true; end.before(FOOTER, { html: true }); } });
        }
      })
      .transform(response);
  } catch (error) {
    return response;
  }
}
