// Secure WebAuthn auth. No secrets in localStorage. Session+profile in sessionStorage only.
(function(){
'use strict';
['msr4096_device_secret','msr4096_customer','msr4096_recovery','msr4096_code'].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
const API='https://msr-4096.sultanramzanrana.workers.dev';
const $=id=>document.getElementById(id);
const b64u=b=>{let s='';new Uint8Array(b).forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const ub64=s=>{s=String(s).replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a.buffer};
function out(msg){const el=$('auth-out')||$('out')||document.querySelector('[id$=out]');if(el){el.textContent=msg;el.style.display='block'}else alert(msg)}
async function api(path,body){const r=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok||d.ok===false)throw new Error(d.error||('HTTP '+r.status));return d}
function saveSession(d){sessionStorage.setItem('msr4096_session',d.session_token||'');sessionStorage.setItem('msr4096_profile',JSON.stringify({username:d.username,email:d.email,name:d.name,tier:d.tier,devices_registered:d.devices_registered}))}
function credJSON(c){const r=c.response;const o={id:c.id,type:c.type,response:{clientDataJSON:b64u(r.clientDataJSON)}};if(r.attestationObject)o.response.attestationObject=b64u(r.attestationObject);if(r.authenticatorData)o.response.authenticatorData=b64u(r.authenticatorData);if(r.signature)o.response.signature=b64u(r.signature);if(r.userHandle)o.response.userHandle=b64u(r.userHandle);return o}
async function register(method){
 const username=($('username')||{}).value?.trim().toLowerCase(),email=($('email')||{}).value?.trim().toLowerCase(),name=($('name')||{}).value?.trim()||'';
 if(!username||!email){out('Enter username and email first.');return}
 out('Creating secure credential... approve with '+(method==='fingerprint'?'fingerprint / passkey':method==='nfc'?'NFC security key':'device passkey')+'.');
 const opt=await api('/auth/register/options',{username,email,name,method});
 const pk=opt.publicKey;pk.challenge=ub64(pk.challenge);pk.user.id=ub64(pk.user.id);
 const cred=await navigator.credentials.create({publicKey:pk});
 const d=await api('/auth/register/verify',{pendingId:opt.pendingId,method,credential:credJSON(cred)});
 saveSession(d);
 out('Account created. SAVE this recovery phrase now (shown once, never stored on this device): '+d.recovery_phrase+'  Then open dashboard.html');
}
async function login(method){
 const username=(($('username')||$('identifier')||{}).value||'').trim().toLowerCase();
 if(!username){out('Enter your username first.');return}
 const phraseEl=$('recovery')||$('recovery-phrase')||$('code');
 const opt=await api('/auth/login/options',{username,method});
 if(phraseEl&&phraseEl.value.trim()){const d=await api('/auth/login/verify',{challengeId:opt.challengeId,recovery_phrase:phraseEl.value.trim()});saveSession(d);out('Signed in. New recovery phrase (save now, shown once): '+d.recovery_phrase);return}
 out('Approve with '+(method==='fingerprint'?'fingerprint / passkey':method==='nfc'?'NFC security key':'device passkey')+'...');
 const pk=opt.publicKey;pk.challenge=ub64(pk.challenge);pk.allowCredentials=(pk.allowCredentials||[]).map(c=>({type:'public-key',id:ub64(c.id)}));
 const cred=await navigator.credentials.get({publicKey:pk});
 const d=await api('/auth/login/verify',{challengeId:opt.challengeId,credential:credJSON(cred)});
 saveSession(d);out('Signed in as '+d.username+'. Open dashboard.html');
}
function bind(id,fn){const el=$(id);if(el)el.addEventListener('click',e=>{e.preventDefault();fn().catch(err=>out('Error: '+(err.message||err)))})}
const isSignup=!!$('signup-btn')||location.pathname.includes('signup');
const handler=isSignup?register:login;
bind('device-btn',()=>handler('device'));bind('nfc-btn',()=>handler('nfc'));bind('finger-btn',()=>handler('fingerprint'));bind('fingerprint-btn',()=>handler('fingerprint'));bind('signup-btn',()=>handler('device'));
window.MSR4096SecureAuth={register,login};
})();

// Bind actual page IDs (signup addDevice/addNfc/addFingerprint, signin confirm*)
(function(){const A=window.MSR4096SecureAuth;if(!A)return;const isSignup=location.pathname.includes('signup');function ensureUsername(){if(!document.getElementById('username')){const i=document.createElement('input');i.type='hidden';i.id='username';i.value=(document.getElementById('email')||{}).value||'';document.body.appendChild(i)}else if(document.getElementById('email')&&!document.getElementById('username').value){}}function bind(id,method){const el=document.getElementById(id);if(el)el.addEventListener('click',e=>{e.preventDefault();ensureUsername();(isSignup?A.register:A.login)(method).catch(err=>alert('Error: '+(err.message||err)))})}bind('addDevice','device');bind('addNfc','nfc');bind('addFingerprint','fingerprint');bind('confirmDevice','device');bind('confirmNfc','nfc');bind('confirmFingerprint','fingerprint');const go=document.getElementById('go');if(go){go.disabled=false;go.textContent='Create free account with device passkey';bind('go','device')}})();

(function(){const f=window.fetch;window.fetch=function(u,o){try{if(o&&typeof o.body==='string'&&o.body.includes('recovery_phrase')){const b=JSON.parse(o.body);b.recoveryPhrase=b.recovery_phrase;delete b.recovery_phrase;o={...o,body:JSON.stringify(b)}}}catch(e){}return f(u,o)}})();

// Live username availability on signup
(function(){const input=document.getElementById('username');if(!input||!location.pathname.includes('signup'))return;let status=document.getElementById('username-status');if(!status){status=document.createElement('div');status.id='username-status';status.style.cssText='margin:6px 2px;font-weight:700;min-height:20px';input.insertAdjacentElement('afterend',status)}let timer=0,seq=0;async function check(){const u=input.value.trim().toLowerCase();const my=++seq;if(!u){status.textContent='';return}if(!/^[a-z0-9_.-]{3,32}$/.test(u)){status.textContent='Username must be 3-32 characters: letters, numbers, _ . -';status.style.color='#ffd166';return}status.textContent='Checking username...';status.style.color='#fff';try{const r=await fetch('https://msr-4096.sultanramzanrana.workers.dev/check-username?username='+encodeURIComponent(u));const d=await r.json();if(my!==seq)return;if(d.available){status.textContent='\u2713 Username available';status.style.color='#7CFC9A'}else{status.textContent='\u2717 Username already taken';status.style.color='#ff8fa3'}}catch(e){if(my===seq){status.textContent='Could not check username, try again';status.style.color='#ffd166'}}}input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(check,350)});input.addEventListener('blur',check);if(input.value)check()})();

// One passkey for device+fingerprint (Android Chrome), clear retry errors
(function(){const d=document.getElementById('addDevice'),f=document.getElementById('addFingerprint'),n=document.getElementById('addNfc');if(d)d.textContent='\u{1F4F1} Add device + fingerprint (one passkey)';if(f)f.textContent='\u{1F446} Same passkey \u2014 tap once';const cd=document.getElementById('confirmDevice'),cf=document.getElementById('confirmFingerprint');if(cd)cd.textContent='\u{1F4F1} Sign in with device + fingerprint';if(cf)cf.textContent='\u{1F446} Same passkey \u2014 tap once';let busy=false;document.addEventListener('click',e=>{const id=e.target&&e.target.id;if(!['addDevice','addFingerprint','addNfc','confirmDevice','confirmFingerprint','confirmNfc','go'].includes(id))return;if(busy){e.preventDefault();e.stopImmediatePropagation();alert('Passkey prompt already open. Approve with fingerprint, or wait and tap Retry.');return}busy=true;setTimeout(()=>busy=false,120000)},true);const origAlert=window.alert;window.alert=function(msg){let m=String(msg||'');if(/NotAllowedError|not allowed|timed out|timeout/i.test(m))m='Passkey was not approved or timed out. Tap Add device + fingerprint once, approve with fingerprint/PIN, then Retry if needed. Use Android Chrome, not in-app browser.';else if(/InvalidStateError|already/i.test(m))m='This passkey already exists on this device. Sign in instead, or tap Retry.';origAlert(m)}})();

// Signin page fix: correct labels, visible status, username from email field
(function(){if(!location.pathname.includes('signin'))return;const go=document.getElementById('go');if(go){go.disabled=false;go.textContent='Sign in with device + fingerprint'}let st=document.getElementById('auth-out');if(!st){st=document.createElement('div');st.id='auth-out';st.style.cssText='margin:12px 2px;font-weight:700;color:#fff;min-height:24px';(go||document.body).insertAdjacentElement('afterend',st)}const email=document.getElementById('email');if(email){email.placeholder='Your username';const lab=document.querySelector('label[for=email]');if(lab)lab.textContent='Username'}document.addEventListener('click',e=>{if(['confirmDevice','confirmFingerprint','confirmNfc','go'].includes(e.target.id)){const u=document.getElementById('username');if(u&&email)u.value=email.value.trim().toLowerCase();st.textContent='Checking account and opening passkey... approve with fingerprint.'}},true)})();
