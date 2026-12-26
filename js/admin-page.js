"use strict";
const $=(id)=>document.getElementById(id);
const b64d=(t)=>Uint8Array.from(atob(t.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((t.length+3)%4)),(c)=>c.charCodeAt(0));
const b64e=(b)=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function post(path,body){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"request failed");return d;}
async function sha(text){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));return [...new Uint8Array(d)].map((b)=>b.toString(16).padStart(2,"0")).join("");}
document.querySelectorAll("button[data-action]").forEach((btn)=>{
  btn.onclick=async()=>{
    try{
      const username=$("username").value.trim().toLowerCase();
      const action=btn.dataset.action, clearWords=btn.dataset.words;
      const target=action==="admin-enroll-owner"?"slot-1":action==="admin-manage"?$("product").value:"all";
      $("status").textContent="Clear words: "+clearWords+". Touch your fingerprint now.";
      const opts=await post("/api/fingerprint/auth/options",{username,action:"approve"});
      const assertion=await navigator.credentials.get({publicKey:{challenge:b64d(opts.challenge),rpId:opts.rpId,userVerification:"required",timeout:opts.timeout,allowCredentials:opts.allowCredentials.map((c)=>({type:c.type,id:b64d(c.id),transports:c.transports}))}});
      const gate=await post("/api/fingerprint/auth/verify",{username,action:"approve",credentialIdB64:b64e(assertion.rawId),authenticatorDataB64:b64e(assertion.response.authenticatorData),clientDataJSONB64:b64e(assertion.response.clientDataJSON),signatureB64:b64e(assertion.response.signature)});
      const digest=await sha("msr-4096|"+action+"|"+target+"|"+username);
      const approved=await post("/api/approval/app-approve",{app:"msr-4096",action,username,target,digest,gateToken:gate.gateToken});
      const result=await post("/api96/admin/action",{username,action,target,clearWords,approvalToken:approved.approval_token});
      render(result);
      $("status").textContent="Done: "+clearWords;
    }catch(e){$("status").textContent="Error: "+e.message;}
  };
});

function esc(t){return String(t).replace(/[&<>"]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function render(r){
  let h="<p><b>"+esc(r.clearWords||"Done")+"</b></p>";
  if(r.note)h+="<p>"+esc(r.note)+"</p>";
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
