// Exactly ONE footer per HTML page: any static <footer> is removed and the
// single shared footer below is injected before </body>. Also guarantees the
// shared theme.css and support script are present (static links preferred).
const FOOTER =
  '<footer class="site-footer">' +
  '<div class="footer-grid">' +
  '<div><h3>MSR <span>4096</span></h3>' +
  '<p>96 Security Ecosystem: MSR 4096 master core, 96 Digital Vault and 96 Distribution. Fingerprint-verified security with honest limits.</p></div>' +
  '<div><h3>Product</h3>' +
  '<a href="/">Home</a>' +
  '<a href="/signup.html">Sign up</a>' +
  '<a href="/signin.html">Sign in</a>' +
  '<a href="/security-tests.html">Security tests</a></div>' +
  '<div><h3>Learn</h3>' +
  '<a href="/blog/index.html">Blogs</a>' +
  '<a href="/blog/96-security-ecosystem.html">96 Security Ecosystem</a>' +
  '<a href="/blog/96-distribution-distributed-authentication-vault.html">96 Distribution</a></div>' +
  '<div><h3>Company</h3>' +
  '<a href="/terms.html">Terms</a>' +
  '<a href="/privacy.html">Privacy</a>' +
  '<a href="/refund.html">Refund</a>' +
  '<a href="mailto:sultanramzanrana@muse.ai">Support</a></div>' +
  '</div>' +
  '<p class="footer-bottom">\u00a9 2026 MSR 4096 \u00b7 Sultan Ramzan. All rights reserved.</p>' +
  '</footer>';

export async function onRequest(context) {
  const response = await context.next();
  try {
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html")) return response;
    let hasTheme = false;
    let hasSupport = false;
    return new HTMLRewriter()
      .on('link[href*="theme.css"]', { element() { hasTheme = true; } })
      .on('script[src*="support-chat.js"]', { element() { hasSupport = true; } })
      .on("footer", { element(element) { element.remove(); } })
      .on("head", {
        element(element) {
          element.onEndTag((end) => {
            if (!hasTheme) end.before('<link rel="stylesheet" href="/theme.css">', { html: true });
          });
        }
      })
      .on("body", {
        element(element) {
          element.onEndTag((end) => {
            end.before(FOOTER, { html: true });
            if (!hasSupport) end.before('<script src="/support-chat.js" defer></script>', { html: true });
          });
        }
      })
      .transform(response);
  } catch (error) {
    return response;
  }
}
