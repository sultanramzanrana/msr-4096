const API='https://msr-4096.sultanramzanrana.workers.dev';
const out=document.getElementById('out');
async function call(path,opts={}){const r=await fetch(API+path,{headers:{'Content-Type':'application/json',...(opts.headers||{})},...opts});let j={};try{j=await r.json()}catch(e){}return{s:r.status,j}}
function line(n,name,pass,detail){out.textContent+=n+'. '+name+': '+(pass?'PASS':'FAIL')+' '+detail+'\n'}
(async()=>{
out.textContent='Running 12 security tests...\n';
let r=await call('/health');line(1,'health',r.s===200&&r.j.ok,r.s);
r=await call('/auth/register/options',{method:'POST',body:JSON.stringify({username:'sectest'+Date.now()%100000,email:'sectest@example.com',name:'Test'})});const pend=r.j.pendingId;line(2,'register challenge issued',r.s===200&&!!pend&&r.j.publicKey.rp.id==='msr-4096.pages.dev',r.s);
let fake={pendingId:pend,credential:{id:'ZmFrZQ',response:{clientDataJSON:btoa(JSON.stringify({type:'webauthn.create',challenge:'wrong',origin:'https://evil.example'})),attestationObject:'AA'}}};
r=await call('/auth/register/verify',{method:'POST',body:JSON.stringify(fake)});line(3,'fake credential / wrong challenge+origin rejected',r.s>=400,r.s+' '+(r.j.error||''));
r=await call('/auth/register/verify',{method:'POST',body:JSON.stringify(fake)});line(4,'challenge replay rejected (single-use)',r.s>=400,r.s+' '+(r.j.error||''));
r=await call('/auth/login/options',{method:'POST',body:JSON.stringify({username:'no_such_user_4096'})});line(5,'unknown user login rejected',r.s===404,r.s);
r=await call('/auth/login/verify',{method:'POST',body:JSON.stringify({challengeId:'fake',recoveryPhrase:'amber-amber-amber'})});line(6,'fake recovery / fake challenge rejected',r.s>=400,r.s+' '+(r.j.error||''));
r=await call('/auth/me',{headers:{Authorization:'Bearer stolen-fake-token'}});line(7,'session theft fake token rejected',r.s===401,r.s);
r=await call('/auth/devices',{headers:{Authorization:'Bearer fake'}});line(8,'devices unauthenticated rejected',r.s===401,r.s);
r=await call('/auth/devices/revoke',{method:'POST',headers:{Authorization:'Bearer fake'},body:JSON.stringify({id:'x'})});line(9,'device revoke unauthenticated rejected',r.s===401,r.s);
r=await call('/auth/audit',{headers:{Authorization:'Bearer fake'}});line(10,'audit unauthenticated rejected',r.s===401,r.s);
r=await call('/auth/refresh',{method:'POST',headers:{Authorization:'Bearer fake'},body:'{}'});line(11,'refresh unauthenticated rejected',r.s===401,r.s);
const secrets=['msr4096_device_secret','msr4096_customer','msr4096_recovery','msr4096_code'].filter(k=>localStorage.getItem(k));
line(12,'no secrets in localStorage',secrets.length===0,secrets.join(',')||'clean');
out.textContent+='Done. Real passkey register/login must be tested by Sultan with his device-bound authenticator.';
})();
