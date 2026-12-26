"use strict";
const $=(id)=>document.getElementById(id);
const b64d=(t)=>Uint8Array.from(atob(t.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((t.length+3)%4)),(c)=>c.charCodeAt(0));
const b64e=(b)=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function post(path,body){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"request failed");return d;}
async function sha(text){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));return [...new Uint8Array(d)].map((b)=>b.toString(16).padStart(2,"0")).join("");}
const buttons=[...document.querySelectorAll("button[data-action]")];
let running=false;
function setBusy(busy){running=busy;buttons.forEach((b)=>{b.disabled=busy;});}
function plainError(e){
  const name=e&&e.name||"", msg=String(e&&e.message||e||"");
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
buttons.forEach((btn)=>{
  btn.onclick=async()=>{
    if(running)return; // one tap only: a second tap used to kill the first prompt
    setBusy(true);
    try{
      const username=$("username").value.trim().toLowerCase().replace(/\s+/g,"");
      const action=btn.dataset.action, clearWords=btn.dataset.words;
      const target=action==="admin-enroll-owner"?"slot-1":action==="admin-manage"?$("product").value:"all";
      if(!window.PublicKeyCredential||!navigator.credentials)
        throw Object.assign(new Error("not supported"),{name:"NotSupportedError"});
      $("status").textContent="Clear words: "+clearWords+". Touch your fingerprint now.";
      const opts=await post("/api/fingerprint/auth/options",{username,action:"approve"});
      const assertion=await navigator.credentials.get({publicKey:{challenge:b64d(opts.challenge),rpId:opts.rpId,userVerification:"required",timeout:opts.timeout,allowCredentials:opts.allowCredentials.map((c)=>({type:c.type,id:b64d(c.id),transports:c.transports}))}});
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
});

function esc(t){return String(t).replace(/[&<>"]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function render(r){
  let h="<p><b>"+esc(r.clearWords||"Done")+"</b></p>";
  if(r.note)h+="<p>"+esc(r.note)+"</p>";
  if(r.accountLinked)h+='<p><b>Account linked: '+esc(r.account||"sultanramzan")+'</b></p><p><a href="/signin?mode=return&u=sultanramzan">Now sign in with Return login</a></p>';
  else if(r.accountLinked===false)h+="<p><b>Account not linked yet:</b> "+esc(r.error||"tap Link my account once")+"</p>";
  if(Array.isArray(r.productList)){
    h+='<div class="admin-grid">'+r.productList.map((p)=>
      '<div class="admin-cell"><b>'+esc(p.name)+'</b><span>'+esc(p.group)+'</span>'+
      '<span class="pill '+(p.status==="LIVE"?"live":p.status==="IN DEVELOPMENT"?"dev":"none")+'">'+esc(p.status)+'</span>'+
      '<span>Service: <b>'+esc(p.service)+'</b></span></div>').join("")+"</div>";
  }
  if(Array.isArray(r.audit)){
    h+=r.audit.length?("<ul>"+r.audit.slice(-20).reverse().map((a)=>
      "<li>"+esc(a.at)+" — "+esc(a.clearWords)+" ("+esc(a.target)+")</li>").join("")+"</ul>")
      :"<p>Audit log is empty.</p>";
  }
  $("out").innerHTML=h;
}
