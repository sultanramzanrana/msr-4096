// MSR 4096 secure auth worker. KV binding: MSR96_KV. RP ID: msr-4096.pages.dev
const RP='msr-4096.pages.dev', ORIGINS=['https://msr-4096.pages.dev'];
const TIERS={free:{priceUsd:0,billing:'free',humans:1,deviceLimit:1}};
const enc=new TextEncoder(), dec=new TextDecoder();
const b64u=b=>{let s='';new Uint8Array(b).forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const ub64=s=>{s=String(s||'').replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const sha=async d=>new Uint8Array(await crypto.subtle.digest('SHA-256',typeof d==='string'?enc.encode(d):d));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const hashHex=async s=>hex(await sha(s));
const eq=(a,b)=>{a=new Uint8Array(a);b=new Uint8Array(b);if(a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a[i]^b[i];return v===0};
function json(o,st=200){return new Response(JSON.stringify(o),{status:st,headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'https://msr-4096.pages.dev','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Cache-Control':'no-store'}})}
const db=env=>env.MSR96_KV;
async function get(env,k){const v=await db(env).get(k);return v?JSON.parse(v):null}
async function put(env,k,v,ttl){await db(env).put(k,JSON.stringify(v),ttl?{expirationTtl:ttl}:undefined)}
// Minimal CBOR decoder (maps, arrays, bytes, text, ints, bool/null)
function cbor(buf){let o=0;const u=new Uint8Array(buf);function rd(){const ib=u[o++],mt=ib>>5,ai=ib&31;let n=ai;if(ai===24)n=u[o++];else if(ai===25){n=(u[o]<<8)|u[o+1];o+=2}else if(ai===26){n=((u[o]<<24)|(u[o+1]<<16)|(u[o+2]<<8)|u[o+3])>>>0;o+=4}else if(ai===27){n=Number(BigInt('0x'+hex(u.slice(o,o+8))));o+=8}if(mt===0)return n;if(mt===1)return -1-n;if(mt===2){const v=u.slice(o,o+n);o+=n;return v}if(mt===3){const v=dec.decode(u.slice(o,o+n));o+=n;return v}if(mt===4){const a=[];for(let i=0;i<n;i++)a.push(rd());return a}if(mt===5){const m=new Map();for(let i=0;i<n;i++){const k=rd();m.set(k,rd())}return m}if(mt===7){if(ai===20)return false;if(ai===21)return true;if(ai===22)return null}throw new Error('cbor')}return rd()}
async function verifyClient(cdBuf,challenge,type){const cd=JSON.parse(dec.decode(cdBuf));if(cd.type!==type)throw new Error('type');if(cd.challenge!==challenge)throw new Error('challenge');if(!ORIGINS.includes(cd.origin))throw new Error('origin');return cd}
async function checkAuthData(ad){if(ad.length<37)throw new Error('authdata');const rpHash=await sha(RP);if(!eq(ad.slice(0,32),rpHash))throw new Error('rpid');const flags=ad[32];if(!(flags&1))throw new Error('user-presence');const counter=((ad[33]<<24)|(ad[34]<<16)|(ad[35]<<8)|ad[36])>>>0;return{flags,counter}}
async function importKey(cose){const kty=cose.get(1),alg=cose.get(3);if(kty===2&&alg===-7){return crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64u(cose.get(-2)),y:b64u(cose.get(-3))},{name:'ECDSA',namedCurve:'P-256'},false,['verify'])}if(kty===3&&alg===-257){return crypto.subtle.importKey('jwk',{kty:'RSA',n:b64u(cose.get(-1)),e:b64u(cose.get(-2))},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])}throw new Error('unsupported key')}
function derToRaw(sig){let o=0;if(sig[o++]!==0x30)throw new Error('sig');o++;if(sig[o++]!==2)throw new Error('sig');let rl=sig[o++];let r=sig.slice(o,o+rl);o+=rl;if(sig[o++]!==2)throw new Error('sig');let sl=sig[o++];let s=sig.slice(o,o+sl);const pad=v=>{v=v.slice(-32);const out=new Uint8Array(32);out.set(v,32-v.length);return out};const out=new Uint8Array(64);out.set(pad(r),0);out.set(pad(s),32);return out}
async function verifySig(key,alg,sig,data){if(alg===-7)return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,derToRaw(sig),data);return crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,sig,data)}
async function makeSession(env,user){const token=b64u(rnd(32));await put(env,'session:'+await hashHex(token),{username:user.username,exp:Date.now()+7*864e5},7*86400);return token}
function pubUser(u,token){return{ok:true,session_token:token,username:u.username,email:u.email,name:u.name||'',tier:u.tier||'free',devices_registered:(u.credentials||[]).length}}
const WORDS=['amber','arrow','atlas','breeze','cinder','cobalt','comet','copper','delta','ember','falcon','forest','garnet','harbor','indigo','juniper','karma','lagoon','lunar','marble','nebula','onyx','orbit','pearl','quartz','raven','river','saffron','solar','tundra','velvet','willow','zephyr','anchor','beacon','cedar','drift','echo','flint','glacier','haven','iris','jade','keel','lotus','meadow','north','opal','pine','ridge','sage','tide','umbra','vale','wave','yonder','zenith','alpine','birch','coral','dune','elm','fern','grove','heron','isle','jasper'];
function recoveryPhrase(){return[...rnd(12)].map(b=>WORDS[b%WORDS.length]).join('-')}
export default{async fetch(req,env){const url=new URL(req.url);try{
if(req.method==='OPTIONS')return json({ok:true});
if(url.pathname==='/health')return json({ok:true,service:'MSR 4096 secure auth'});
if(url.pathname==='/tiers'||url.pathname==='/pricing')return json({ok:true,tiers:TIERS});
if(url.pathname==='/check-username'){const u=(url.searchParams.get('username')||'').toLowerCase();const ex=u?await get(env,'user:'+u):null;return json({ok:true,available:!ex,username:u})}
const body=req.method==='POST'?await req.json().catch(()=>({})):{};
if(url.pathname==='/auth/register/options'&&req.method==='POST'){
 const username=String(body.username||'').trim().toLowerCase(),email=String(body.email||'').trim().toLowerCase(),name=String(body.name||'').trim();
 if(!/^[a-z0-9_.-]{3,32}$/.test(username)||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return json({ok:false,error:'invalid username or email'},400);
 if(await get(env,'user:'+username))return json({ok:false,error:'username already registered, please sign in or re-register with a new username'},409);
 const challenge=b64u(rnd(32)),pendingId=b64u(rnd(24)),userId=b64u(rnd(16));
 await put(env,'pending:'+pendingId,{username,email,name,challenge,userId,exp:Date.now()+3e5},300);
 return json({ok:true,pendingId,publicKey:{challenge,rp:{id:RP,name:'MSR 4096'},user:{id:userId,name:username,displayName:name||username},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:body.method==='fingerprint'?'platform':'cross-platform',userVerification:'required',residentKey:'preferred'},attestation:'none',timeout:120000}})}
if(url.pathname==='/auth/register/verify'&&req.method==='POST'){
 const pend=await get(env,'pending:'+body.pendingId);if(!pend||pend.exp<Date.now())return json({ok:false,error:'challenge expired, try again'},400);
 await db(env).delete('pending:'+body.pendingId);
 const cred=body.credential||{},resp=cred.response||{};
 const cdBuf=ub64(resp.clientDataJSON),attBuf=ub64(resp.attestationObject);
 await verifyClient(cdBuf,pend.challenge,'webauthn.create');
 const att=cbor(attBuf);if(att.get('fmt')!=='none')return json({ok:false,error:'attestation format not accepted'},400);
 const ad=att.get('authData');const{flags}=await checkAuthData(ad);if(!(flags&64))return json({ok:false,error:'no attested credential'},400);
 let o=37+16;const idLen=(ad[o]<<8)|ad[o+1];o+=2;const credId=ad.slice(o,o+idLen);o+=idLen;
 if(b64u(credId)!==cred.id)return json({ok:false,error:'credential id mismatch'},400);
 const cose=cbor(ad.slice(o));await importKey(cose);
 const phrase=recoveryPhrase();
 const user={username:pend.username,email:pend.email,name:pend.name,tier:'free',created:Date.now(),recoveryHash:await hashHex(phrase),credentials:[{id:cred.id,publicKey:b64u(ad.slice(o)),alg:cose.get(3),counter:0,method:body.method||'device'}]};
 await put(env,'user:'+pend.username,user);
 const token=await makeSession(env,user);
 return json({...pubUser(user,token),recovery_phrase:phrase})}
if(url.pathname==='/auth/login/options'&&req.method==='POST'){
 const username=String(body.username||'').trim().toLowerCase();const user=await get(env,'user:'+username);
 if(!user)return json({ok:false,error:'account not found, please register again'},404);
 const challenge=b64u(rnd(32)),challengeId=b64u(rnd(24));
 await put(env,'challenge:'+challengeId,{username,challenge,exp:Date.now()+3e5},300);
 return json({ok:true,challengeId,publicKey:{challenge,rpId:RP,allowCredentials:(user.credentials||[]).map(c=>({type:'public-key',id:c.id})),userVerification:'required',timeout:120000}})}
if(url.pathname==='/auth/login/verify'&&req.method==='POST'){
 const ch=await get(env,'challenge:'+body.challengeId);if(!ch||ch.exp<Date.now())return json({ok:false,error:'challenge expired, try again'},400);
 await db(env).delete('challenge:'+body.challengeId);
 const user=await get(env,'user:'+ch.username);if(!user)return json({ok:false,error:'account not found'},404);
 if(body.recovery_phrase){const h=await hashHex(String(body.recovery_phrase).trim().toLowerCase());if(h!==user.recoveryHash)return json({ok:false,error:'invalid recovery phrase'},401);const phrase=recoveryPhrase();user.recoveryHash=await hashHex(phrase);await put(env,'user:'+user.username,user);const token=await makeSession(env,user);return json({...pubUser(user,token),recovery_phrase:phrase})}
 const cred=body.credential||{},resp=cred.response||{};
 const stored=(user.credentials||[]).find(c=>c.id===cred.id);if(!stored)return json({ok:false,error:'credential not registered for this account'},401);
 const cdBuf=ub64(resp.clientDataJSON),ad=ub64(resp.authenticatorData),sig=ub64(resp.signature);
 await verifyClient(cdBuf,ch.challenge,'webauthn.get');
 const{counter}=await checkAuthData(ad);
 if(counter>0&&stored.counter>0&&counter<=stored.counter)return json({ok:false,error:'credential counter replay detected'},401);
 const cose=cbor(ub64(stored.publicKey));const key=await importKey(cose);
 const signed=new Uint8Array(ad.length+32);signed.set(ad,0);signed.set(await sha(cdBuf),ad.length);
 if(!await verifySig(key,stored.alg,sig,signed))return json({ok:false,error:'invalid credential signature'},401);
 stored.counter=counter;await put(env,'user:'+user.username,user);
 const token=await makeSession(env,user);return json(pubUser(user,token))}
if(url.pathname==='/auth/me'){const auth=req.headers.get('Authorization')||'';const token=auth.replace(/^Bearer\s+/i,'');const s=token?await get(env,'session:'+await hashHex(token)):null;if(!s||s.exp<Date.now())return json({ok:false,error:'invalid session'},401);const user=await get(env,'user:'+s.username);return json(pubUser(user,token))}
if(url.pathname==='/referrals'||url.pathname==='/referral'){return json({ok:false,error:'sign in required'},401)}
return json({ok:false,error:'not found'},404);
}catch(e){return json({ok:false,error:String(e&&e.message||e)},400)}}};
