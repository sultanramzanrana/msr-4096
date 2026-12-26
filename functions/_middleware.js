// Exactly ONE footer per HTML page: any static <footer> is removed and the
// single shared footer below is injected before </body>. Also guarantees the
// shared theme.css and support script are present (static links preferred).
const FOOTER =
  '<footer class="site-footer"><div class="wrap">' +
  '<p class="foot-brand">MSR 4096</p>' +
  '<nav aria-label="Footer">' +
  '<a href="/index.html">Home</a><a href="/how-it-works.html">How it works</a>' +
  '<a href="/api.html">96 Service</a><a href="/projects.html">Projects</a>' +
  '<a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a>' +
  '<a href="/support.html">Support</a><a href="/signin.html">Sign in</a></nav>' +
  '<p class="foot-note">No system is perfect. We say clearly what is live and what is still in development.</p>' +
  '</div></footer>';

export async function onRequest(context) {
  const response = await context.next();
  const path = new URL(context.request.url).pathname;
  const isAdmin = path === "/admin" || path === "/admin.html" || path.startsWith("/admin/");
  const finish = (res) => {
    if (!isAdmin) return res;
    const headers = new Headers(res.headers);
    headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
    headers.set("Cache-Control", "private, no-store");
    headers.set("Referrer-Policy", "no-referrer");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  };
  try {
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html")) return finish(response);
    let hasTheme = false;
    let hasSupport = false;
    return finish(new HTMLRewriter()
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
            if (!hasSupport && !isAdmin) end.before('<script src="/support-chat.js" defer></script>', { html: true });
          });
        }
      })
      .transform(response));
  } catch (error) {
    return finish(response);
  }
}
