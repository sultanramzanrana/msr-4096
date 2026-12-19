/* MSR 4096 sign-in: two separate flows. First login = identifier + one-time MSR96 code -> POST /auth/first-signin only. Return login = identifier + device/fingerprint passkey -> POST /auth/login/options + /auth/login/verify only. This is the ONLY auth script loaded by signin.html. */
(function () {
'use strict';
var API = 'https://msr-4096.sultanramzanrana.workers.dev';
function $(id) { return document.getElementById(id); }
var modeFirst = $('modeFirst'), modeReturning = $('modeReturning');
var identifierEl = $('email'), codeField = $('codeField'), codeEl = $('code');
var goBtn = $('go'), outEl = $('out'), statusEl = $('status');
if (!modeFirst || !modeReturning || !identifierEl || !goBtn) return;
var confirmBtns = [
{ el: $('confirmDevice'), label: 'Add device', method: 'device' },
{ el: $('confirmNfc'), label: 'Add NFC card (optional)', method: 'nfc' },
{ el: $('confirmFingerprint'), label: 'Add fingerprint', method: 'fingerprint' }
];
confirmBtns.forEach(function (b) { if (b.el) b.el.textContent = b.label; });
modeFirst.textContent = 'First login';
modeReturning.textContent = 'Return login';
var headings = Array.prototype.slice.call(document.querySelectorAll('h2'));
var step2Heading = headings.filter(function (h) { return /^Step 2\./.test(h.textContent.trim()); })[0] || null;
var step3Heading = headings.filter(function (h) { return /^Step 3\./.test(h.textContent.trim()); })[0] || null;
var step2Group = [];
if (step2Heading) { step2Group.push(step2Heading); var n = step2Heading.nextElementSibling; if (n && n.tagName === 'P') step2Group.push(n); }
if (confirmBtns[0].el && confirmBtns[0].el.parentElement) step2Group.push(confirmBtns[0].el.parentElement);
var qs = new URLSearchParams(location.search); var mode = qs.get('mode') === 'return' ? 'return' : 'first'; if (qs.get('u') || qs.get('username')) identifierEl.value = qs.get('u') || qs.get('username');
var busy = false; var introEl = $('intro'); var confirmed = {};
function say(msg) { msg = String(msg).replace(/\s*Details:.*$/i, '').replace(/https?:\/\/\S+/g, '').replace(/NotReadableError[^.]*\.?/g, 'your device could not be read. Please try again.').replace(/NotAllowedError[^.]*\.?/g, 'the fingerprint prompt was cancelled or timed out. Please try again.').replace(/InvalidStateError[^.]*\.?/g, 'this device is already registered.').replace(/credentials\.(create|get)/g, 'fingerprint step'); if (outEl) { outEl.style.display = 'block'; outEl.textContent = msg; } if (statusEl) statusEl.style.display = 'none'; } if (step2Group[1]) step2Group[1].textContent = 'Confirm with your device or fingerprint.';
function identifier() { return (identifierEl.value || '').trim(); }
function setMode(next) {
mode = next === 'return' ? 'return' : 'first';
document.body.setAttribute('data-msr-login-mode', mode);
modeFirst.setAttribute('aria-pressed', mode === 'first' ? 'true' : 'false');
modeReturning.setAttribute('aria-pressed', mode === 'return' ? 'true' : 'false');
modeFirst.classList.toggle('active', mode === 'first');
modeReturning.classList.toggle('active', mode === 'return');
if (mode === 'first') {
if (codeField) codeField.style.display = '';
step2Group.forEach(function (el) { el.style.display = 'none'; });
if (step3Heading) step3Heading.textContent = 'Step 2. Sign in';
goBtn.textContent = 'Sign in with one-time code';
if (introEl) introEl.textContent = 'First login: use the one-time MSR96 code you received at sign up.'; say('First login: enter your username, email or phone and the one-time MSR96 code you received at sign up.');
} else {
if (codeField) codeField.style.display = 'none';
if (codeEl) codeEl.value = '';
step2Group.forEach(function (el) { el.style.display = ''; });
if (step3Heading) step3Heading.textContent = 'Step 3. Sign in';
goBtn.textContent = 'Sign in with device / fingerprint';
if (introEl) introEl.textContent = 'Return login: confirm with your device or fingerprint. No code needed.'; say('Return login: enter your username, email or phone, then confirm with your device or fingerprint.');
}
goBtn.disabled = false;
}
function b64ToBuf(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), buf = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); return buf.buffer; }
function bufToB64(buf) { if (!buf) return null; var bytes = new Uint8Array(buf), bin = ''; bytes.forEach(function (b) { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function post(path, body) { return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.ok === false) throw new Error(j.error || ('Request failed (' + r.status + ')')); return j; }); }); }
function saveSession(j, id) { try { if (j.session_token) sessionStorage.setItem('msr4096_session', j.session_token); if (j.profile) sessionStorage.setItem('msr4096_profile', JSON.stringify(j.profile)); var token = j.session_token || j.token || ''; var user = (j.profile && j.profile.username) || j.username || id; if (token) { sessionStorage.setItem('msr4096_token', token); sessionStorage.setItem('msr_token', token); localStorage.removeItem('msr4096_token'); localStorage.removeItem('msr_token'); } localStorage.setItem('msr4096_user', user); localStorage.setItem('msr_user', user); } catch (e) {} }
function showRecoverySuccess(j,id){saveSession(j,id);var line='One-time code: '+(j.one_time_code||'')+' | Recovery phrase: '+String(j.recovery_phrase||'').replace(/-/g,' ');say('Recovery successful. Save the line in the box below (shown once). Old sessions, credentials, phrase and code are revoked. Now re-add device and fingerprint below, then Return login, or First login with the new code.');var panel=$('recovery');if(!panel)return;var box=document.createElement('div');var combo=document.createElement('div');combo.textContent=line;combo.style.cssText='border:1px solid #d4af37;border-radius:12px;padding:12px;margin:10px 0;word-break:break-word';box.appendChild(combo);var cp=document.createElement('button');cp.type='button';cp.textContent='Copy';cp.onclick=function(){if(navigator.clipboard)navigator.clipboard.writeText(line);cp.textContent='Copied';};box.appendChild(cp);var h=document.createElement('h3');h.textContent='Re-add device and fingerprint';box.appendChild(h);['device','fingerprint'].forEach(function(method){var b=document.createElement('button');b.type='button';b.textContent=method==='device'?'Add device':'Add fingerprint';b.onclick=function(){addRecoveryPasskey(method,b,j,id);};box.appendChild(b);});var a=document.createElement('a');a.href='/signin.html?mode=first&username='+encodeURIComponent(j.profile.username);a.textContent='Go to First login';box.appendChild(a);panel.appendChild(box);} function addRecoveryPasskey(method,b,j,id){say('Opening prompt...');post('/auth/register/options',{username:j.profile.username,email:j.profile.email,name:j.profile.name,recovery_token:j.session_token,method:method}).then(function(o){var pk=o.options||o;pk.challenge=b64ToBuf(pk.challenge);pk.user.id=b64ToBuf(pk.user.id);if(pk.excludeCredentials)pk.excludeCredentials=pk.excludeCredentials.map(function(c){return{type:c.type||'public-key',id:b64ToBuf(c.id),transports:c.transports};});return navigator.credentials.create({publicKey:pk}).then(function(cred){return post('/auth/register/verify',{pendingId:o.pendingId,method:method,credential:{id:cred.id,type:cred.type,response:{clientDataJSON:bufToB64(cred.response.clientDataJSON),attestationObject:bufToB64(cred.response.attestationObject)}}});});}).then(function(r){saveSession(r,id);b.textContent='Added';b.disabled=true;say('Recovery: added. Add the other if needed, then Return login or dashboard.');}).catch(function(e){say('Recovery re-add failed: '+((e&&e.message)||'prompt cancelled. Try again.'));});}
function finish(j,id,label){saveSession(j,id);say(label+' successful. Opening your dashboard...');location.href='/dashboard';}
function firstLogin(){var id = identifier(); var code = codeEl ? codeEl.value.trim() : '';
if (!id) { say('First login: enter your username, email or phone first.'); identifierEl.focus(); return; }
if (!code) { say('First login: enter the one-time MSR96 code you received at sign up.'); if (codeEl) codeEl.focus(); return; }
if (busy) return; busy = true; goBtn.disabled = true;
say('First login: checking your one-time code...');
post('/auth/first-signin', { identifier: id.toLowerCase(), code: code }).then(function (j) { finish(j, id, 'First login'); }).catch(function (e) { say('First login failed: ' + e.message); }).then(function () { busy = false; goBtn.disabled = false; });
}
function returnLogin(method) {
var id = identifier();
if (!id) { say('Return login: enter your username, email or phone first.'); identifierEl.focus(); return; }
if (!window.PublicKeyCredential || !navigator.credentials) { say('Return login failed: this browser does not support device / fingerprint passkeys. Use First login with your one-time code instead.'); return; }
if (busy) return; busy = true; goBtn.disabled = true;
say('Return login: checking your account and opening the device / fingerprint prompt...');
var challengeId = null; post('/auth/login/options', { username: id.toLowerCase(), method: method || 'device' }).then(function (j) {
challengeId = j.challengeId; var pk = j.publicKey || j.options || j;
pk.challenge = b64ToBuf(pk.challenge);
if (pk.allowCredentials) { pk.allowCredentials = pk.allowCredentials.map(function (c) { return { type: c.type || 'public-key', id: b64ToBuf(c.id), transports: c.transports }; }); }
pk.timeout = pk.timeout || 60000; pk.userVerification = 'required';
return navigator.credentials.get({ publicKey: pk });
}).then(function (cred) {
return post('/auth/login/verify', { challengeId: challengeId, credential: { id: cred.id, type: cred.type, response: { clientDataJSON: bufToB64(cred.response.clientDataJSON), authenticatorData: bufToB64(cred.response.authenticatorData), signature: bufToB64(cred.response.signature), userHandle: bufToB64(cred.response.userHandle) } } });
}).then(function (j) { finish(j, id, 'Return login'); }).catch(function (e) {
var msg = e && e.name === 'NotAllowedError' ? 'the device / fingerprint prompt was cancelled or timed out. Tap Return login and try again.' : ((e && e.message) || 'device / fingerprint confirmation failed.');
say('Return login failed: ' + msg);
}).then(function () { busy = false; goBtn.disabled = false; });
}
modeFirst.addEventListener('click', function () { setMode('first'); });
modeReturning.addEventListener('click', function () { setMode('return'); });
goBtn.addEventListener('click', function () { if (mode === 'first') firstLogin(); else if (!(confirmed.device && confirmed.fingerprint)) say('Return login: please confirm ' + (!confirmed.device && !confirmed.fingerprint ? 'Add device and Add fingerprint' : (!confirmed.device ? 'Add device' : 'Add fingerprint')) + ' first, then tap Sign in with device / fingerprint.'); else returnLogin('device'); });
confirmBtns.forEach(function (b) { if (!b.el) return; b.el.addEventListener('click', function () { if (mode !== 'return') setMode('return'); confirmed[b.method]=true; b.el.textContent=b.label+' \u2713'; say('Return login: '+b.label+' confirmed. '+(confirmed.device&&confirmed.fingerprint?'Now tap Sign in with device / fingerprint.':'Please also confirm '+(!confirmed.device?'Add device':'Add fingerprint')+' before signing in.')); }); });
[identifierEl, codeEl].forEach(function (el) { if (!el) return; el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); goBtn.click(); } }); });
var recovery = $('showRecovery'); if (recovery) recovery.textContent = 'Forgot your code? Recover account';
if (recovery) recovery.addEventListener('click', function (ev) { ev.preventDefault(); var rp=$('recovery'); if(rp){rp.classList.toggle('hidden'); recovery.setAttribute('aria-expanded',rp.classList.contains('hidden')?'false':'true'); if(!rp.classList.contains('hidden')){say('Recovery: enter your identifier above and your recovery phrase below.'); var rph=$('recoveryPhrase'); if(rph)rph.focus();}} });
var recSubmit=$('recover'); if(recSubmit)recSubmit.addEventListener('click',function(){var id=identifier();var rph=$('recoveryPhrase');var phrase=rph?rph.value.trim():'';if(!id){say('Recovery: enter your username, email or phone first.');identifierEl.focus();return;}if(!phrase){say('Recovery: enter your recovery phrase.');if(rph)rph.focus();return;}say('Recovery: checking your recovery phrase...');post('/auth/recover',{identifier:id.toLowerCase(),recovery_phrase:phrase}).then(function(j){showRecoverySuccess(j,id);}).catch(function(e){var m=e.message||'';say(/too many/i.test(m)?'Recovery failed: too many recovery attempts. Please try later.':/not found/i.test(m)?'Recovery failed: account not found for that username, email or phone. Check the identifier above the recovery box.':/invalid recovery/i.test(m)?'Recovery failed: that recovery phrase does not match this account. Check the phrase and try again, or contact support.':'Recovery failed: '+m);});}); setMode('first'); })();
