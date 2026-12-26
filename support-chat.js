(function () {
  if (window.__msrSupportChat) return;
  window.__msrSupportChat = true;
  var email = "sultanramzanrana@muse.ai";
  var style = document.createElement("style");
  style.textContent = `
    body{padding-bottom:110px!important}.msr-support{width:auto!important;max-width:calc(100vw - 24px);position:fixed;right:18px;bottom:18px;z-index:9999;display:flex;flex-direction:column;align-items:flex-end;gap:12px;font-family:Arial,Helvetica,sans-serif}
    .msr-support button{width:auto!important;margin:0!important}.msr-support-btn{width:auto!important;background: #f97316;color:#000000;border:2px solid rgba(255,255,255,.9);border-radius:999px;padding:14px 22px;font-size:17px;font-weight:800;cursor:pointer;box-shadow:0 16px 40px rgba(0,0,0,.35)}
    .msr-support-btn:hover{filter:brightness(1.07)}
    .msr-support-panel{width:min(92vw,390px);max-height:min(78vh,620px);overflow:auto;color:#fff;background: #f97316,rgba(124,58,237,.96) 55%,rgba(8,145,178,.96));border:1px solid rgba(255,255,255,.55);border-radius:24px;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,.4);backdrop-filter:blur(14px)}
    .msr-support-panel[hidden]{display:none}
    .msr-support-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}
    .msr-support h2{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;color:#f97316!important;font-size:22px}
    .msr-support-close{background:rgba(255,255,255,.18)!important;color:#fff!important;border:1px solid rgba(255,255,255,.5)!important;border-radius:999px!important;width:36px!important;height:36px!important;min-height:36px!important;padding:0!important;font-size:22px!important;cursor:pointer}
    .msr-support-msgs{display:flex;flex-direction:column;gap:10px;margin-bottom:12px}
    .msr-msg{max-width:88%;padding:11px 13px;border-radius:16px;line-height:1.45;white-space:pre-line;overflow-wrap:anywhere}
    .msr-msg-bot{align-self:flex-start;background:rgba(255,255,255,.17);border:1px solid rgba(255,255,255,.35)}
    .msr-msg-user{align-self:flex-end;background:#fbbf24;color:#000000;font-weight:700}
    .msr-support-quick{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
    .msr-support-quick button{width:auto!important;min-height:40px!important;background:rgba(255,255,255,.16)!important;color:#fff!important;border:1px solid rgba(255,255,255,.55)!important;border-radius:999px!important;padding:8px 12px!important;font-weight:700!important;cursor:pointer}
    .msr-support-quick button:hover{background:rgba(255,255,255,.28)}
    .msr-support-form{display:flex;gap:8px}
    .msr-support-form input{flex:1!important;width:auto!important;min-width:0!important;background:#fff!important;color:#000000!important;border:0!important;border-radius:999px!important;padding:12px 14px!important;font-size:15px!important;margin:0!important}
    .msr-support-form button{width:auto!important;background: #f97316!important;color:#000000!important;border:0!important;border-radius:999px!important;padding:12px 16px!important;font-weight:800!important;cursor:pointer}
    .msr-support-note{font-size:13px;opacity:.92;margin:12px 0 0}
    .msr-support-note a{color:#f97316;font-weight:800}
    @media(max-width:560px){.msr-support{right:12px;bottom:12px}.msr-support button{width:auto!important;margin:0!important}.msr-support-btn{width:auto!important;padding:13px 18px}}
  `;
  document.head.appendChild(style);
  var answers = {
    pricing: "Plans are shown after you sign in, inside the dashboard after free signup.\n\nPersonal\n1 phone, 1 laptop, 1 tablet, 1 desktop.\n\nCompany\nTeam devices.\n\nEnterprise\nOrganisation devices.",
    signup: "To sign up:\n1. Open Sign up.\n2. Enter your name, email, phone, and username. The page checks live if your username is available or taken.\n3. Add this device.\n4. Add your fingerprint.\n5. Create your account and save your one-time code and recovery phrase somewhere safe. Never share them.",
    login: "To log in: Returning: use the one Sign in with device / fingerprint button. Your one-time code and recovery phrase are shown together in one combined line - copy that whole line.\nFirst sign-in: choose First sign-in, enter your email, phone, or username, confirm this device and fingerprint, then enter your one-time code.\n\nReturning sign-in: choose Returning sign-in and verify with your saved device and fingerprint. If this is a new device or fingerprint, confirm adding it when asked.",
    recovery: "If you lost your old device or fingerprint: Recovery order: device first, then fingerprint. Save the new code and phrase together in one combined line.\n1. Open Sign in and choose recovery.\n2. Enter your email, phone, or username.\n3. Confirm the new device and new fingerprint.\n4. Enter your recovery phrase.\n\nYour recovery phrase replaces the old device and fingerprint. Never share your recovery phrase with anyone.",
    contact: "You can contact MSR 4096 support by email:\n" + email + "\n\nPlease do not email your one-time code, recovery phrase, or fingerprint details.",
    proof: "What is proven: A+ grades for security headers and TLS, 12/12 live self tests at /security-tests, and sign-in requiring your registered device plus fingerprint. What is not claimed: no quantum-proof or AI-proof guarantee; designed to resist AI-only access, post-quantum-ready roadmap, independent audit pending.", demo: "Open the Dashboard to try the live security checks: Personal lock a file or app, Company add a member and verify, and Enterprise verify financial accounts. The checks run in your browser only.",
    hello: "Hello! I can help with pricing, sign up, login, recovery, and contact email. Choose a topic below or type your question."
  };
  function answerFor(text) {
    var q = text.toLowerCase();
    if (/price|pricing|plan|cost|personal|company|enterprise|device limit|how much/.test(q)) return answers.pricing;
    if (/sign up|signup|register|create account|username|new account/.test(q)) return answers.signup;
    if (/recover|recovery|phrase|lost|forgot|replace.*device|new phone/.test(q)) return answers.recovery;
    if (/log in|login|sign in|signin|one-time|one time|code/.test(q)) return answers.login;
    if (/contact|email|support|fingerprint|help desk/.test(q)) return answers.contact;
    if (/proof|proven|audit|quantum|guarantee|secure|security|badge/.test(q)) return answers.proof; if (/demo|try|test/.test(q)) return answers.proof;
    if (/^(hi|hello|hey)\b/.test(q)) return answers.hello;
    return "I can answer questions about pricing, sign up, login, recovery, and contact email. Try one of the buttons below, or email " + email + ".";
  }
  var wrap = document.createElement("div");
  wrap.className = "msr-support";
  function mk(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  var panelEl = mk("section", "msr-support-panel"); panelEl.hidden = true; panelEl.setAttribute("aria-label", "MSR 4096 support chat");
  var headEl = mk("div", "msr-support-head"); headEl.appendChild(mk("h2", null, "MSR 4096 Support"));
  var closeBtn = mk("button", "msr-support-close", "\u00d7"); closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "Close support chat"); headEl.appendChild(closeBtn);
  var msgsEl = mk("div", "msr-support-msgs"); msgsEl.setAttribute("aria-live", "polite");
  var quickEl = mk("div", "msr-support-quick");
  [["pricing", "Pricing"], ["signup", "Sign up"], ["login", "Login"], ["recovery", "Recovery"], ["contact", "Contact email"]].forEach(function (q) { var b = mk("button", null, q[1]); b.type = "button"; b.setAttribute("data-topic", q[0]); quickEl.appendChild(b); });
  var formEl = mk("form", "msr-support-form");
  var inputEl = mk("input"); inputEl.type = "text"; inputEl.setAttribute("aria-label", "Ask support a question"); inputEl.placeholder = "Ask about pricing, signup, login..."; inputEl.autocomplete = "off";
  var sendBtn = mk("button", null, "Send"); sendBtn.type = "submit"; formEl.appendChild(inputEl); formEl.appendChild(sendBtn);
  var noteEl = mk("p", "msr-support-note"); noteEl.appendChild(document.createTextNode("Instant answers on this page. For more help, email "));
  var mailLink = mk("a", null, email); mailLink.href = "mailto:" + email; noteEl.appendChild(mailLink); noteEl.appendChild(document.createTextNode("."));
  panelEl.appendChild(headEl); panelEl.appendChild(msgsEl); panelEl.appendChild(quickEl); panelEl.appendChild(formEl); panelEl.appendChild(noteEl);
  var toggleBtn = mk("button", "msr-support-btn", "\uD83D\uDCAC Support"); toggleBtn.type = "button"; toggleBtn.setAttribute("aria-expanded", "false");
  wrap.appendChild(panelEl); wrap.appendChild(toggleBtn);
  document.body.appendChild(wrap);
  var panel = wrap.querySelector(".msr-support-panel");
  var toggle = wrap.querySelector(".msr-support-btn");
  var close = wrap.querySelector(".msr-support-close");
  var msgs = wrap.querySelector(".msr-support-msgs");
  var form = wrap.querySelector(".msr-support-form");
  var input = form.querySelector("input");
  function add(text, who) {
    var div = document.createElement("div");
    div.className = "msr-msg " + (who === "user" ? "msr-msg-user" : "msr-msg-bot");
    div.textContent = text;
    msgs.appendChild(div);
    panel.scrollTop = panel.scrollHeight;
  }
  add(answers.hello, "bot");
  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) input.focus();
  }
  toggle.addEventListener("click", function () { setOpen(panel.hidden); });
  close.addEventListener("click", function () { setOpen(false); toggle.focus(); });
  wrap.querySelectorAll("[data-topic]").forEach(function (button) {
    button.addEventListener("click", function () {
      add(button.textContent, "user");
      add(answers[button.getAttribute("data-topic")], "bot");
    });
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    add(text, "user");
    input.value = "";
    add(answerFor(text), "bot");
  });
})();
