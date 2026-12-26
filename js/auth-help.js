/* MSR 4096 auth help: if sign-in says account not found, offer one-tap
   account creation with the typed username filled in. On signup, fill the
   username from ?u= so Sultan does not type it again. No auth logic here. */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var usernameEl = document.getElementById('username');
  if (usernameEl && !usernameEl.value && (qs.get('u') || qs.get('username'))) {
    usernameEl.value = qs.get('u') || qs.get('username');
    usernameEl.dispatchEvent(new Event('input', { bubbles: true }));
  }
  var out = document.getElementById('out');
  var idEl = document.getElementById('email');
  if (!out || !idEl || usernameEl) return;
  function check() {
    if (!/account not found/i.test(out.textContent || '')) return;
    if (document.getElementById('authHelp')) return;
    var id = (idEl.value || '').trim();
    var box = document.createElement('div');
    box.id = 'authHelp';
    box.className = 'auth-help';
    var p = document.createElement('p');
    p.textContent = 'This account is not created yet. Create it once with your device and fingerprint, then sign in with the same username.';
    var a = document.createElement('a');
    a.href = 'signup.html' + (id && !/@/.test(id) ? '?u=' + encodeURIComponent(id) : '');
    a.textContent = id && !/@/.test(id) ? 'Create account: ' + id : 'Create free account';
    box.appendChild(p);
    box.appendChild(a);
    out.parentNode.insertBefore(box, out.nextSibling);
  }
  new MutationObserver(check).observe(out, { childList: true, characterData: true, subtree: true });
  check();
})();
