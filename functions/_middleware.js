// Exactly ONE footer per HTML page: any static <footer> is removed and the
// single shared footer below is injected before </body>. Also guarantees the
// shared theme.css and support script are present (static links preferred).
const FOOTER =
  '<footer class="site-footer">' +
  '<nav aria-label="Site">' +
  '<a href="/">Home</a>' +
  '<a href="/blog">Blogs</a>' +
  '<a href="/signup">Sign up</a>' +
  '<a href="/signin">Sign in</a>' +
  '<a href="/terms">Terms</a>' +
  '<a href="/privacy">Privacy</a>' +
  '<a href="/refund">Refund</a>' +
  '<a href="/security-tests">Security tests</a>' +
  '<a href="mailto:sultanramzanrana@muse.ai">Support</a>' +
  '</nav>' +
  '<p>\u00a9 2026 MSR 4096 \u00b7 Sultan Ramzan. All rights reserved.</p>' +
  '</footer>';

export async function onRequest(context) {
  const response = await context.next();
  try {
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html")) return response;
    let hasTheme = false;
    let hasSupport = false;
    return new HTMLRewriter()
      .on('link[href="/theme.css"]', { element() { hasTheme = true; } })
      .on('script[src="/support-chat.js"]', { element() { hasSupport = true; } })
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
