/* MSR 4096 dashboard: one script. Session keys match signup/signin:
   sessionStorage msr4096_session, localStorage msr_token + msr4096_user.
   Secrets (one-time code / recovery phrase) are never stored or shown here. */
(function () {
  var API = 'https://msr-4096.sultanramzanrana.workers.dev';
  function $(id) { return document.getElementById(id); }
  function show(id, on) { var el = $(id); if (el) el.classList.toggle('hidden', !on); }
  function set(id, v) { var el = $(id); if (!el) return; var f = el.closest ? el.closest('.field') : null; if (v == null || v === '') { if (f) f.classList.add('hidden'); el.textContent = ''; } else { if (f) f.classList.remove('hidden'); el.textContent = v; } }
  function status(msg) { var el = $('dashStatus'); if (el) el.textContent = msg || ''; }
  function token() {
    try { localStorage.removeItem('msr_token'); localStorage.removeItem('msr4096_token'); return sessionStorage.getItem('msr4096_session') || sessionStorage.getItem('msr4096_token') || sessionStorage.getItem('msr_token') || ''; } catch (e) { return ''; }
  }
  function localProfile() {
    try { return JSON.parse(localStorage.getItem('msr4096_user') || sessionStorage.getItem('msr4096_profile') || '{}'); } catch (e) { return {}; }
  }
  function signedOut(msg) {
    show('emptyState', true); show('accountCard', false); show('pricingCard', false);
    show('referralCard', false); show('signOutCard', false);
    var w = $('welcome'); if (w) w.textContent = 'Sign in to see your account.';
    status(msg || '');
  }
  function referral(u) {
    var base = String(u.username || u.email || 'friend').toLowerCase().replace(/[^a-z0-9]/g, '');
    var h = 0; for (var i = 0; i < base.length; i++) { h = ((h << 5) - h + base.charCodeAt(i)) >>> 0; }
    var code = 'MSR96-' + ((base.slice(0, 4).toUpperCase() || 'USER') + h.toString(36).toUpperCase()).slice(0, 8);
    var link = 'https://msr-4096.pages.dev/signup?ref=' + encodeURIComponent(code);
    set('referralCode', code); set('referralLink', link);
    var cp = $('copyReferral');
    if (cp) cp.onclick = function () {
      function ok() { var s = $('referralStatus'); if (s) s.textContent = 'Referral link copied. Send it to your friends.'; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok).catch(ok); else ok();
    };
    var sh = $('shareReferral');
    if (sh) sh.href = 'https://wa.me/?text=' + encodeURIComponent('Protect your accounts with MSR 4096 - free for personal use. Sign up with my referral link: ' + link);
  }
  function render(u) {
    show('emptyState', false); show('accountCard', true); show('pricingCard', true);
    show('referralCard', true); show('signOutCard', true);
    var w = $('welcome'); if (w) w.textContent = 'Welcome' + (u.name ? ', ' + u.name : '') + '.';
    set('customerName', u.name); set('customerEmail', u.email); set('customerPhone', u.phone);
    set('customerUsername', u.username); set('customerPlan', u.tier || u.plan || 'Personal');
    set('customerDevice', u.devices_registered != null ? String(u.devices_registered) + ' registered' : ''); set('customerDate', u.created_at ? new Date(u.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''); set('customerFingerprint', (u.passkey_registered || u.devices_registered > 0) ? 'Registered \u2713' : '');
    referral(u); status('');
  }
  function load() {
    var t = token();
    if (!t) { signedOut(''); return; }
    status('Loading your account...');
    fetch(API + '/auth/me', { headers: { Authorization: 'Bearer ' + t } })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok || !res.d || res.d.ok === false) {
          signedOut('Session could not be verified: ' + ((res.d && res.d.error) || 'please sign in again.'));
          return;
        }
        var lp = localProfile();
        var u = res.d.user || res.d;
        if (!u.phone && lp.phone) u.phone = lp.phone;
        if (!u.name && lp.name) u.name = lp.name;
        try { localStorage.setItem('msr4096_user', JSON.stringify(u)); } catch (e) {}
        render(u);
      })
      .catch(function (e) { signedOut('Could not reach the server to load your account: ' + (e && e.message ? e.message : 'network error') + '. Please sign in again.'); });
  }
  function signOutNow(btn){if(btn){btn.disabled=true;btn.textContent='Signing out...';}status('Signing out...');var t=token();function go(){try{sessionStorage.removeItem('msr4096_session');sessionStorage.removeItem('msr4096_username');sessionStorage.removeItem('msr4096_profile');sessionStorage.removeItem('msr4096Session');localStorage.removeItem('msr_token');localStorage.removeItem('msr4096_token');localStorage.removeItem('msr4096_user');localStorage.removeItem('msr4096Customer');}catch(e){}signedOut('Signed out. Taking you to sign in...');setTimeout(function(){window.location.href='signin.html?mode=return';},500);}if(t){fetch(API+'/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+t}}).then(go).catch(go);}else{go();}} ['startSignOut','finishSignOut','confirmDevice','confirmNfc','confirmFingerprint'].forEach(function(id){var b=$(id);if(b){b.disabled=false;b.addEventListener('click',function(){signOutNow(b);});}}); var cp0=$('copyReferral');if(cp0&&!cp0.onclick)cp0.onclick=function(){var s=$('referralStatus');if(s)s.textContent='Sign in first, then your referral link will be ready to copy.';}; var sh0=$('shareReferral');if(sh0&&(!sh0.getAttribute('href')||sh0.getAttribute('href')==='#'))sh0.href='https://wa.me/?text='+encodeURIComponent('Protect your accounts with MSR 4096 - free for personal use. Sign up: https://msr-4096.pages.dev/signup'); var out = $('startSignOut');
  if (out) out.onclick = function () {
    try {
      sessionStorage.removeItem('msr4096_session'); sessionStorage.removeItem('msr4096_username');
      sessionStorage.removeItem('msr4096_profile'); sessionStorage.removeItem('msr4096Session');
      localStorage.removeItem('msr_token'); localStorage.removeItem('msr4096_user');
      localStorage.removeItem('msr4096Customer');
    } catch (e) {}
    
  };
  load();
})();
