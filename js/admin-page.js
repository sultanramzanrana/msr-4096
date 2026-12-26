"use strict";
const $=(id)=>document.getElementById(id);
const b64d=(t)=>Uint8Array.from(atob(t.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((t.length+3)%4)),(c)=>c.charCodeAt(0));
const b64e=(b)=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function post(path,body){const r=await fetch(path,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"request failed");return d;}
async function sha(text){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));return [...new Uint8Array(d)].map((b)=>b.toString(16).padStart(2,"0")).join("");}
const buttons=[...document.querySelectorAll("button[data-action]")];
let running=false;
function setBusy(busy){running=busy;buttons.forEach((b)=>{b.disabled=busy;});}
function plainError(e){
  const name=e&&e.name||"", msg=String(e&&e.message||e||"");
  if(name==="InvalidStateError"||/already registered/i.test(msg))
    return "This phone already has a fingerprint saved for this account, so a second one was not created. Refresh this page and tap Sign in with fingerprint once. Your one-time code still works.";
  if(name==="NotAllowedError")return "Fingerprint was cancelled or timed out. Tap the button once and touch your fingerprint.";
  if(name==="NotSupportedError"||name==="SecurityError"||/not supported|not available/i.test(msg))
    return "Fingerprint login does not work inside this app browser. Open msr4096.com/admin in Chrome on this phone, then tap once.";
  if(/fingerprint verification failed/i.test(msg))
    return "Fingerprint did not verify. Tap the button once, wait for the fingerprint prompt, and touch it. If it keeps failing, open this page in Chrome.";
  if(/rate/i.test(msg))return "Too many tries. Wait a few minutes, then tap once.";
  return msg||"Something failed. Tap the button once and try again.";
}
if(!window.PublicKeyCredential||!navigator.credentials){
  $("status").textContent="Fingerprint login does not work inside this app browser. Open msr4096.com/admin in Chrome on this phone.";
}
function attachAction(btn){
  btn.onclick=async()=>{
    if(running)return; // one tap only: a second tap used to kill the first prompt
    setBusy(true);
    try{
      const username=$("username").value.trim().toLowerCase().replace(/\s+/g,"");
      const action=btn.dataset.action, clearWords=btn.dataset.words;
      const target=btn.dataset.target||(action==="admin-enroll-owner"?"slot-1":action==="admin-manage"?$("product").value:"all");
      if(!window.PublicKeyCredential||!navigator.credentials)
        throw Object.assign(new Error("not supported"),{name:"NotSupportedError"});
      $("status").textContent="Clear words: "+clearWords+". Touch your fingerprint now.";
      const opts=await post("/api/fingerprint/auth/options",{username,action:"approve"});
      if(opts.credentialDeviceBound===false){$("status").textContent="First tap Sign in with fingerprint at the top and enter the one-time code. Google will not open.";window.scrollTo({top:0,behavior:"smooth"});return;}
      const assertion=await navigator.credentials.get({publicKey:{hints:["client-device"],challenge:b64d(opts.challenge),rpId:opts.rpId,userVerification:"required",timeout:opts.timeout,allowCredentials:opts.allowCredentials.map((c)=>({type:c.type,id:b64d(c.id),transports:c.transports}))}});
      if(!assertion)throw Object.assign(new Error("cancelled"),{name:"NotAllowedError"});
      $("status").textContent="Fingerprint accepted. Finishing: "+clearWords;
      const gate=await post("/api/fingerprint/auth/verify",{username,action:"approve",credentialIdB64:b64e(assertion.rawId),authenticatorDataB64:b64e(assertion.response.authenticatorData),clientDataJSONB64:b64e(assertion.response.clientDataJSON),signatureB64:b64e(assertion.response.signature)});
      const digest=await sha("msr-4096|"+action+"|"+target+"|"+username);
      const approved=await post("/api/approval/app-approve",{app:"msr-4096",action,username,target,digest,gateToken:gate.gateToken});
      const result=await post("/api96/admin/action",{username,action,target,clearWords,approvalToken:approved.approval_token});
      render(result);
      $("status").textContent="Done: "+clearWords;
    }catch(e){$("status").textContent=plainError(e);}
    finally{setBusy(false);}
  };
}
buttons.forEach(attachAction);


const oneBtn=$("oneBtn");
async function migrateDeviceBound(username){
  // Google-synced credential exists: do NOT call credentials.get on it
  // (that opens the Google prompt). Register a phone-only credential:
  // platform authenticator + residentKey discouraged + client-device hint,
  // existing synced credential excluded. One-time code proves ownership.
  const code=($("migrationCode")?$("migrationCode").value:"").trim();
  if(!code){$("status").textContent="Enter the one-time code Noor gave you, then tap once. Your fingerprint will stay on this phone only, Google will not open.";if($("migrationBox"))$("migrationBox").classList.remove("hidden");return null;}
  $("status").textContent="Touch your fingerprint. It will be saved on this phone only.";
  const ro=await post("/api/fingerprint/register/options",{username,action:"enroll",deviceBoundOnly:true});
  const cred=await navigator.credentials.create({publicKey:{hints:["client-device"],challenge:b64d(ro.challenge),rp:ro.rp,user:{id:b64d(ro.user.id),name:ro.user.name,displayName:ro.user.displayName},pubKeyCredParams:ro.pubKeyCredParams,authenticatorSelection:ro.authenticatorSelection,attestation:ro.attestation,timeout:ro.timeout,excludeCredentials:(ro.excludeCredentials||[]).map((c)=>({type:c.type,id:b64d(c.id),transports:c.transports}))}});
  const reg=await post("/api/fingerprint/register/verify",{username,action:"enroll",migrationCode:code,attestationObjectB64:b64e(cred.response.attestationObject),clientDataJSONB64:b64e(cred.response.clientDataJSON)});
  if(!reg.deviceBound)throw new Error("This fingerprint was not saved on this phone only. Try again.");
  $("status").textContent="Saved on this phone only. Touch your fingerprint to sign in.";
  const o2=await post("/api/fingerprint/auth/options",{username,action:"approve"});
  const a2=await navigator.credentials.get({publicKey:{hints:["client-device"],challenge:b64d(o2.challenge),rpId:o2.rpId,userVerification:"required",timeout:o2.timeout,allowCredentials:o2.allowCredentials.map((c)=>({type:c.type,id:b64d(c.id),transports:c.transports}))}});
  return post("/api96/admin/one",{username,credentialIdB64:b64e(a2.rawId),authenticatorDataB64:b64e(a2.response.authenticatorData),clientDataJSONB64:b64e(a2.response.clientDataJSON),signatureB64:b64e(a2.response.signature)});
}
if(oneBtn)oneBtn.onclick=async()=>{
  if(running)return; setBusy(true); oneBtn.disabled=true;
  try{
    const username=$("username").value.trim().toLowerCase().replace(/\s+/g,"");
    if(!window.PublicKeyCredential||!navigator.credentials)
      throw Object.assign(new Error("not supported"),{name:"NotSupportedError"});
    const opts=await post("/api/fingerprint/auth/options",{username,action:"approve"});
    let result;
    if(opts.credentialDeviceBound===false){
      result=await migrateDeviceBound(username);
      if(!result)return;
    }else{
      $("status").textContent="Touch your fingerprint now.";
      const assertion=await navigator.credentials.get({publicKey:{hints:["client-device"],challenge:b64d(opts.challenge),rpId:opts.rpId,userVerification:"required",timeout:opts.timeout,allowCredentials:opts.allowCredentials.map((c)=>({type:c.type,id:b64d(c.id),transports:c.transports}))}});
      if(!assertion)throw Object.assign(new Error("cancelled"),{name:"NotAllowedError"});
      $("status").textContent="Fingerprint accepted. Opening dashboard...";
      result=await post("/api96/admin/one",{username,credentialIdB64:b64e(assertion.rawId),authenticatorDataB64:b64e(assertion.response.authenticatorData),clientDataJSONB64:b64e(assertion.response.clientDataJSON),signatureB64:b64e(assertion.response.signature)});
    }
    render(result);
    if($("dashboard"))$("dashboard").classList.remove("hidden");
    $("status").textContent="Done. You are signed in. Dashboard is open below.";
  }catch(e){$("status").textContent=plainError(e);}
  finally{setBusy(false); oneBtn.disabled=false;}
};

function esc(t){return String(t).replace(/[&<>"]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function render(r){
  let h="<p><b>"+esc(r.clearWords||"Done")+"</b></p>";
  if(r.note)h+="<p>"+esc(r.note)+"</p>";
  if(r.accountLinked)h+='<p><b>Account linked: '+esc(r.account||"sultanramzan")+'</b></p><p><a href="/signin?mode=return&u=sultanramzan">Now sign in with Return login</a></p>';
  else if(r.accountLinked===false)h+="<p><b>Account not linked yet:</b> "+esc(r.error||"tap Link my account once")+"</p>";
  if(Array.isArray(r.productList)){
    const live=r.productList.filter((p)=>p.status==="LIVE").length;
    const on=r.productList.filter((p)=>p.service!=="off").length;
    h+='<p><b>Sultan authority:</b> '+r.productList.length+' products &middot; '+live+' live &middot; service on '+on+'/'+r.productList.length+'. Every switch needs your fresh fingerprint.</p>';
    h+='<div class="admin-grid">'+r.productList.map((p)=>
      '<div class="admin-cell"><b>'+esc(p.name)+'</b><span>'+esc(p.group)+'</span>'+
      '<span class="pill '+(p.status==="LIVE"?"live":p.status==="IN DEVELOPMENT"?"dev":"none")+'">'+esc(p.status)+'</span>'+
      '<span>Service: <b>'+(p.service==="off"?"OFF":"ON")+'</b></span>'+
      '<button type="button" data-action="admin-manage" data-target="'+esc(p.slug)+'" data-words="Manage products, plans and service switches">'+(p.service==="off"?"Turn ON":"Turn OFF")+' — fingerprint</button></div>').join("")+"</div>";
  }
  if(Array.isArray(r.audit)){
    h+=r.audit.length?("<ul>"+r.audit.slice(-20).reverse().map((a)=>
      "<li>"+esc(a.at)+" — "+esc(a.clearWords)+" ("+esc(a.target)+")</li>").join("")+"</ul>")
      :"<p>Audit log is empty.</p>";
  }
  $("out").innerHTML=h;
  $("out").querySelectorAll("button[data-action]").forEach(attachAction);
}

// Session persistence: refresh keeps Sultan signed in (HttpOnly cookie,
// 4 hours, read-only dashboard). Actions still need fresh fingerprint.
(async()=>{
  try{
    const r=await fetch("/api96/admin/session",{credentials:"same-origin"});
    if(!r.ok)return;
    const result=await r.json();
    render(result);
    if($("dashboard"))$("dashboard").classList.remove("hidden");
    $("status").textContent="Signed in. Dashboard is open below. Refresh will not log you out.";
  }catch(e){/* stay on sign-in */}
})();
const signOutBtn=$("signOutBtn");
if(signOutBtn)signOutBtn.onclick=async()=>{
  try{await post("/api96/admin/signout",{});}catch(e){}
  if($("dashboard"))$("dashboard").classList.add("hidden");
  $("out").innerHTML="Nothing yet.";
  $("status").textContent="Signed out.";
};
