// MSR 4096 signup auth - ONE script, one handler per button, no alert popups.
// Every failure is shown on-page with its exact stage and error name so a
// screenshot is enough to diagnose it. Sign-in has its own separate script.
(function () {
  'use strict';
  var API = 'https://msr-4096.sultanramzanrana.workers.dev';
  function $(id) { return document.getElementById(id); }
  function val(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function statusEl() {
    var el = $('auth-out');
    if (!el) {
      el = document.createElement('div'); el.id = 'auth-out';
      var anchor = $('go') || $('addFingerprint') || $('addDevice');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(el, anchor.nextSibling);
      else document.body.appendChild(el);
    }
    el.setAttribute('role', 'status');
    el.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin:14px 0;padding:12px 14px;border-radius:12px;background:#101820;color:#fff;font-size:15px;line-height:1.45;white-space:pre-wrap;word-break:break-word';
    return el;
  }
  function show(msg, stage) { var el = statusEl(); msg = String(msg).replace(/\s*Details:.*$/i,'').replace(/https?:\/\/\S+/g,'').replace(/NotReadableError[^.]*\.?/g, 'your device could not be read. Please try again.').replace(/NotAllowedError[^.]*\.?/g, 'the fingerprint prompt was cancelled or timed out. Please try again.').replace(/InvalidStateError[^.]*\.?/g, 'this device is already registered. Please sign in instead.').replace(/credentials\.(create|get)/g, 'fingerprint step'); el.textContent = msg; el.dataset.stage = stage || ''; try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  function copyBtn(text, label) { var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.style.cssText = 'display:block;width:100%;margin-top:10px;padding:12px;border:0;border-radius:10px;background:#f97316;color:#000;font-weight:800;font-size:15px;cursor:pointer'; b.addEventListener('click', function () { function ok() { b.textContent = 'Copied \u2713'; setTimeout(function () { b.textContent = label; }, 2000); } function fallback() { var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { b.textContent = 'Copy failed - long-press the text above'; } document.body.removeChild(t); } if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(ok).catch(fallback); } else { fallback(); } }); return b; } function secretBox(title, value, copyLabel, missing) { var box = document.createElement('div'); box.style.cssText = 'margin-top:14px;padding:14px;border:1px solid rgba(255,255,255,.45);border-radius:12px;background:rgba(255,255,255,.08)'; var h = document.createElement('div'); h.textContent = title; h.style.cssText = 'font-weight:800;margin-bottom:8px'; box.appendChild(h); var v = document.createElement('div'); v.textContent = value || missing; v.style.cssText = 'font-family:monospace;font-size:17px;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all'; box.appendChild(v); if (value) box.appendChild(copyBtn(value, copyLabel)); return box; } function showSuccess() { var el = statusEl(); el.textContent = ''; el.dataset.stage = 'created'; var h = document.createElement('div'); h.textContent = '\u2713 Account ready. Save this line below now - shown once only.'; h.style.cssText = 'font-weight:800;font-size:17px'; el.appendChild(h); var line=(oneTime&&recovery)?('One-time code: '+oneTime+' | Recovery phrase: '+String(recovery).replace(/-/g,' ')):'';el.appendChild(secretBox('Save this line - shown once only', line, 'Copy', 'One-time code or recovery phrase was not returned by the server. Do not sign out - contact support.')); /* single combined code+phrase display above only */ var a = document.createElement('a'); var su = ''; try { su = sessionStorage.getItem('msr4096_username') || val('username'); } catch (e) {} a.href = '/signin?mode=first' + (su ? '&u=' + encodeURIComponent(su) : ''); a.textContent = 'Go to First login'; a.style.cssText = 'display:block;text-align:center;margin-top:16px;padding:14px;border-radius:10px;background:#f97316;color:#000;font-weight:800;font-size:16px;text-decoration:none'; el.appendChild(a); try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {} } function errText(e) { if (!e) return 'unknown error'; return (e.name ? e.name + ': ' : '') + (e.message || String(e)); }
  function b64u(buf) { var s = '', b = new Uint8Array(buf); for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function ub64(s, field) {
    if (s instanceof ArrayBuffer) return s;
    if (ArrayBuffer.isView(s)) return s.buffer;
    if (typeof s !== 'string' || !s) throw new Error('Server options missing ' + field);
    var t = s.replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var bin; try { bin = atob(t); } catch (e) { throw new Error('Server options: ' + field + ' is not valid base64url'); }
    var b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b.buffer;
  }
  async function api(path, body) {
    var r;
    try { r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error('network error reaching ' + path + ' (' + errText(e) + ')'); }
    var d = null, txt = '';
    try { txt = await r.text(); d = txt ? JSON.parse(txt) : null; } catch (e) {}
    if (!r.ok) throw new Error('server HTTP ' + r.status + ' from ' + path + ': ' + ((d && (d.error || d.message)) || txt || r.statusText));
    if (!d) throw new Error('server returned empty/non-JSON response from ' + path);
    return d;
  }
  function saveSession(d) { try { var t = d.session_token || d.sessionToken; if (t) { sessionStorage.setItem('msr4096_session', t); sessionStorage.setItem('msr_token', t); localStorage.setItem('msr4096_token', t); localStorage.setItem('msr_token', t); } if (d.username) sessionStorage.setItem('msr4096_username', d.username); localStorage.setItem('msr4096_user', JSON.stringify({ username: d.username || val('username'), email: d.email || val('email'), name: d.name || val('name'), phone: d.phone || val('phone'), tier: d.tier || 'Personal' })); } catch (e) {} }
  function credJSON(c) {
    var r = c.response, o = { id: c.id, rawId: b64u(c.rawId), type: c.type, authenticatorAttachment: c.authenticatorAttachment || null, response: { clientDataJSON: b64u(r.clientDataJSON) } };
    if (r.attestationObject) o.response.attestationObject = b64u(r.attestationObject);
    if (r.authenticatorData) o.response.authenticatorData = b64u(r.authenticatorData);
    if (r.signature) o.response.signature = b64u(r.signature);
    if (r.userHandle) o.response.userHandle = b64u(r.userHandle);
    try { if (r.getTransports) o.response.transports = r.getTransports(); } catch (e) {}
    try { if (r.getPublicKeyAlgorithm) o.response.publicKeyAlgorithm = r.getPublicKeyAlgorithm(); } catch (e) {}
    try { if (r.getPublicKey) { var pk = r.getPublicKey(); if (pk) o.response.publicKey = b64u(pk); } } catch (e) {}
    try { if (r.getAuthenticatorData) o.response.authenticatorData = b64u(r.getAuthenticatorData()); } catch (e) {}
    return o;
  }
  function backupNote(c) {
    try { var ad = c.response.getAuthenticatorData ? new Uint8Array(c.response.getAuthenticatorData()) : null; if (ad && ad.length > 32 && (ad[32] & 0x08)) return ' Note: this passkey is backup-eligible/synced (warning tier only, signup continues).'; } catch (e) {}
    return '';
  }
  function pickPublicKey(opt) {
    if (!opt || typeof opt !== 'object') throw new Error('Server options response was not an object');
    var pk = opt.publicKey || opt.options || opt;
    if (pk && pk.publicKey) pk = pk.publicKey;
    if (!pk || !pk.challenge) throw new Error('Server options missing challenge (keys: ' + Object.keys(opt).join(',') + ')');
    return pk;
  }
  function normalizeCreate(opt, kind, f) {
    var src = pickPublicKey(opt), pk = {};
    pk.challenge = ub64(src.challenge, 'challenge');
    var user = src.user || {};
    pk.user = { id: ub64(user.id, 'user.id'), name: user.name || f.username, displayName: user.displayName || f.name || f.username };
    pk.rp = { id: (src.rp && src.rp.id) || location.hostname, name: (src.rp && src.rp.name) || 'MSR 4096' };
    pk.pubKeyCredParams = [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }];
    pk.timeout = 120000;
    pk.attestation = 'none';
    pk.excludeCredentials = [];
    pk.authenticatorSelection = { authenticatorAttachment: kind === 'nfc' ? 'cross-platform' : 'platform', userVerification: 'required', residentKey: 'preferred', requireResidentKey: false };
    return pk;
  }
  function normalizeGet(opt) {
    var src = pickPublicKey(opt), pk = {};
    pk.challenge = ub64(src.challenge, 'challenge');
    pk.rpId = src.rpId || location.hostname;
    pk.timeout = 120000;
    pk.userVerification = 'required';
    pk.allowCredentials = (src.allowCredentials || []).map(function (c) { return { type: 'public-key', id: ub64(c.id, 'allowCredentials.id'), transports: c.transports || undefined }; });
    return pk;
  }
  var usernameState = 'unknown';
  function validate() {
    var f = { name: val('name'), email: val('email').toLowerCase(), phone: val('phone'), username: val('username').toLowerCase() };
    if (f.name.length < 2) return { field: 'name', msg: 'Please enter your full name first (the Name field is missing).' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return { field: 'email', msg: 'Please enter a valid email address first (the Email field is missing or invalid).' };
    if (f.phone.replace(/\D/g, '').length < 7) return { field: 'phone', msg: 'Please enter your phone number first (the Phone field is missing or too short).' };
    if (!/^[a-z0-9_.-]{3,30}$/.test(f.username)) return { field: 'username', msg: 'Please choose a username first (3-30 letters, numbers, _ . -).' };
    if (usernameState === 'taken') return { field: 'username', msg: 'That username is already taken. Please choose another username.' };
    return { ok: true, f: f };
  }
  function usernameMsgEl() {
    var el = $('username-status') || $('usernameMsg') || $('username-msg') || $('user-status');
    if (!el) { el = document.createElement('div'); el.id = 'username-status'; var u = $('username'); if (u && u.parentNode) u.parentNode.insertBefore(el, u.nextSibling); }
    return el;
  }
  var checkTimer = null;
  async function checkUsername() {
    var u = val('username').toLowerCase(), el = usernameMsgEl();
    if (!u) { usernameState = 'unknown'; el.textContent = ''; return; }
    if (!/^[a-z0-9_.-]{3,30}$/.test(u)) { usernameState = 'unknown'; el.textContent = 'Invalid username: use 3-30 letters, numbers, _ . -'; return; }
    try {
      var r = await fetch(API + '/check-username?username=' + encodeURIComponent(u));
      var d = await r.json();
      if (val('username').toLowerCase() !== u) return;
      var avail = (d.available === true) || (d.taken === false) || (d.exists === false);
      var taken = (d.available === false) || (d.taken === true) || (d.exists === true);
      if (avail) { usernameState = 'available'; el.textContent = '\u2713 Username available'; }
      else if (taken) { usernameState = 'taken'; el.textContent = '\u2717 Username taken'; }
      else { usernameState = 'unknown'; el.textContent = ''; }
    } catch (e) { usernameState = 'unknown'; el.textContent = 'Could not check username: ' + errText(e); }
  }
  var done = { device: false, fingerprint: false, nfc: false };
  var registered = false, busy = false, recovery = '', oneTime = '';
  var labels = { device: 'Add device', nfc: 'Add NFC card (optional)', fingerprint: 'Add fingerprint' };
  var btnIds = { device: 'addDevice', nfc: 'addNfc', fingerprint: 'addFingerprint' };
  function paint() {
    Object.keys(labels).forEach(function (k) { var b = $(btnIds[k]); if (b) b.textContent = (done[k] ? '\u2713 ' : '') + labels[k]; });
    var go = $('go');
    if (go) { go.textContent = 'Create free account'; var ready = done.device && done.fingerprint; go.disabled = !ready; go.style.opacity = ready ? '1' : '0.45'; }
  }
  async function register(kind, f) {
    var stage = 'register-options';
    try {
      show('Requesting secure options for ' + labels[kind] + '...', stage);
      var opt = await api('/auth/register/options', { username: f.username, email: f.email, name: f.name, phone: f.phone, method: kind, kind: kind });
      stage = 'options-check';
      var pk = normalizeCreate(opt, kind, f);
      stage = 'credentials.create';
      show('Options OK (rp.id=' + pk.rp.id + ', ES256/RS256). Now approve with ' + (kind === 'nfc' ? 'your NFC card' : 'your fingerprint') + '...', stage);
      if (!window.PublicKeyCredential || !navigator.credentials || !navigator.credentials.create) throw new Error('WebAuthn is not available in this browser');
      var cred = await navigator.credentials.create({ publicKey: pk });
      if (!cred) throw new Error('No credential was created (empty response)');
      stage = 'register-verify';
      show('Verifying with server...', stage);
      var d = await api('/auth/register/verify', { pendingId: opt.pendingId, challengeId: opt.challengeId, registrationId: opt.registrationId, username: f.username, email: f.email, name: f.name, phone: f.phone, method: kind, kind: kind, credential: credJSON(cred) });
      saveSession(d);
      recovery = d.recovery_phrase || d.recoveryPhrase || recovery;    oneTime = d.one_time_code || d.oneTimeCode || oneTime;
      registered = true;
      return backupNote(cred);
    } catch (e) { throw new Error(labels[kind] + ' failed at ' + stage + ': ' + errText(e)); }
  }
  async function verifyStep(kind, f) {
    var stage = 'login-options';
    try {
      show('Requesting verification options for ' + labels[kind] + '...', stage);
      var opt = await api('/auth/login/options', { username: f.username, method: kind, kind: kind });
      var pk = normalizeGet(opt);
      stage = 'credentials.get';
      show('Options OK (rpId=' + pk.rpId + '). Now approve with ' + (kind === 'nfc' ? 'your NFC card' : 'your fingerprint') + '...', stage);
      var cred = await navigator.credentials.get({ publicKey: pk });
      if (!cred) throw new Error('No credential was returned (empty response)');
      stage = 'login-verify';
      var d = await api('/auth/login/verify', { challengeId: opt.challengeId, pendingId: opt.pendingId, username: f.username, method: kind, kind: kind, credential: credJSON(cred) });
      saveSession(d);
      return '';
    } catch (e) { throw new Error(labels[kind] + ' failed at ' + stage + ': ' + errText(e)); }
  }
  async function step(kind) {
    if (busy) { show('Please wait - the previous step is still running.', 'busy'); return; }
    var v = validate();
    if (!v.ok) { show(v.msg, 'validation-' + v.field); var el = $(v.field); if (el) el.focus(); return; }
    busy = true; paint();
    try {
      var note = registered ? await verifyStep(kind, v.f) : await register(kind, v.f);
      done[kind] = true; paint();
      if (done.device && done.fingerprint) show('\u2713 Device and \u2713 fingerprint added. Tap Create free account.' + note, 'ready');
      else show('\u2713 ' + labels[kind] + ' done.' + note + (kind === 'device' ? ' Now tap Add fingerprint.' : kind === 'fingerprint' ? ' Now tap Add device.' : ''), 'done-' + kind);
    } catch (e) { show(errText(e) + ' Fix the cause above, then tap ' + labels[kind] + ' again.', 'error-' + kind); }
    finally { busy = false; paint(); }
  }
  function init() {
    if (!$('addDevice') && !$('username')) return;
    statusEl(); paint();
    Object.keys(btnIds).forEach(function (k) { var b = $(btnIds[k]); if (b) b.addEventListener('click', function (e) { e.preventDefault(); step(k); }); });
    var go = $('go');
    if (go) go.addEventListener('click', function (e) {
      e.preventDefault();
      if (!(done.device && done.fingerprint)) { show('Add device and Add fingerprint first - both must show \u2713 before Create free account unlocks.', 'validation-go'); return; }
      showSuccess();
    });
    var u = $('username');
    if (u) u.addEventListener('input', function () { clearTimeout(checkTimer); checkTimer = setTimeout(checkUsername, 400); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
