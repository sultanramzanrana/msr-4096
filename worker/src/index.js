// MSR 4096 secure auth worker. KV: MSR96_KV. Dual-domain RPs: msr-4096.pages.dev (legacy) + msr4096.com. Spec v2: device-bound, 1h rotating bound sessions, audit, rate limits.
// Allowed browser origins mapped to their WebAuthn RP ID. www shares the apex RP. No other origin is trusted.
const ORIGIN_RP={'https://msr-4096.pages.dev':'msr-4096.pages.dev','https://msr4096.com':'msr4096.com','https://www.msr4096.com':'msr4096.com'};
const LEGACY_RP='msr-4096.pages.dev';
const rpForOrigin=o=>ORIGIN_RP[o]||null;
// Credentials stored before dual-domain support have no rp field; they were created under the legacy RP only.
const credRp=c=>(c&&c.rp)||LEGACY_RP;
const TIERS={free:{priceUsd:0,billing:'free',people:1,deviceLimit:1}};
const enc=new TextEncoder(),dec=new TextDecoder();
const b64u=b=>{let s='';new Uint8Array(b).forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const ub64=s=>{s=String(s||'').replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const sha=async d=>new Uint8Array(await crypto.subtle.digest('SHA-256',typeof d==='string'?enc.encode(d):d));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const hashHex=async s=>hex(await sha(s));
const eq=(a,b)=>{a=new Uint8Array(a);b=new Uint8Array(b);if(a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a[i]^b[i];return v===0};
// CORS: echo the request Origin only when it is allowlisted. A missing/disallowed origin gets the legacy
// pages.dev value, so a disallowed site is never echoed and its browser still blocks reading the response.
function jsonRes(o,st=200,req){const origin=req&&req.headers?req.headers.get('origin'):null;const acao=origin&&ORIGIN_RP[origin]?origin:'https://msr-4096.pages.dev';return new Response(JSON.stringify(o),{status:st,headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':acao,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
const db=env=>{if(!env||!env.MSR96_KV)throw new Error('MSR96_KV missing: fail closed');return env.MSR96_KV};
async function get(env,k){const v=await db(env).get(k);return v?JSON.parse(v):null}
async function put(env,k,v,ttl){await db(env).put(k,JSON.stringify(v),ttl?{expirationTtl:ttl}:undefined)}
async function audit(env,u,e){try{const k='audit:'+u,a=(await get(env,k))||[];for(const x of(Array.isArray(e)?e:[e]))a.push({e:x,t:new Date().toISOString()});await put(env,k,a.slice(-100))}catch(_){}}
async function recHash(phrase,salt){salt=salt||b64u(rnd(16));const k=await crypto.subtle.importKey('raw',enc.encode(phrase),'PBKDF2',false,['deriveBits']);const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:ub64(salt),iterations:100000,hash:'SHA-256'},k,256);return salt+':'+b64u(new Uint8Array(b))}
function cbor(buf){let o=0;const u=new Uint8Array(buf);function rd(){const ib=u[o++],mt=ib>>5,ai=ib&31;let n=ai;if(ai===24)n=u[o++];else if(ai===25){n=(u[o]<<8)|u[o+1];o+=2}else if(ai===26){n=((u[o]<<24)|(u[o+1]<<16)|(u[o+2]<<8)|u[o+3])>>>0;o+=4}else if(ai===27){n=Number((BigInt(u[o])<<56n)|(BigInt(u[o+1])<<48n)|(BigInt(u[o+2])<<40n)|(BigInt(u[o+3])<<32n)|(BigInt(u[o+4])<<24n)|(BigInt(u[o+5])<<16n)|(BigInt(u[o+6])<<8n)|BigInt(u[o+7]));o+=8}else if(ai>27)throw new Error('cbor');if(mt===0)return n;if(mt===1)return -1-n;if(mt===2){const v=u.slice(o,o+n);o+=n;return v}if(mt===3){const v=dec.decode(u.slice(o,o+n));o+=n;return v}if(mt===4){const a=[];for(let i=0;i<n;i++)a.push(rd());return a}if(mt===5){const m=new Map();for(let i=0;i<n;i++){const k=rd();m.set(k,rd())}return m}if(mt===7){if(ai===20)return false;if(ai===21)return true;if(ai===22)return null}throw new Error('cbor mt '+mt)}return rd()}
async function verifyClient(cdBuf,challenge,type){const cd=JSON.parse(dec.decode(cdBuf));if(cd.type!==type)throw new Error('type');if(cd.challenge!==challenge)throw new Error('challenge');const rp=rpForOrigin(cd.origin);if(!rp)throw new Error('origin');return rp}
async function checkAuthData(ad,rp){if(ad.length<37)throw new Error('authdata');const rpHash=await sha(rp||LEGACY_RP);if(!eq(ad.slice(0,32),rpHash))throw new Error('rpid');const flags=ad[32];if(!(flags&1))throw new Error('user presence required');if(!(flags&4))throw new Error('user verification required');const counter=((ad[33]<<24)|(ad[34]<<16)|(ad[35]<<8)|ad[36])>>>0;return{flags,counter,synced:!!(flags&8)}}
async function importKey(cose){const kty=cose.get(1),alg=cose.get(3);if(kty===2&&alg===-7){return crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64u(cose.get(-2)),y:b64u(cose.get(-3))},{name:'ECDSA',namedCurve:'P-256'},false,['verify'])}if(kty===3&&alg===-257){return crypto.subtle.importKey('jwk',{kty:'RSA',n:b64u(cose.get(-1)),e:b64u(cose.get(-2))},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])}throw new Error('unsupported key alg '+alg)}
function derToRaw(sig){let o=0;if(sig[o++]!==0x30)throw new Error('sig');o++;if(sig[o++]!==2)throw new Error('sig');let l=sig[o++];let r=sig.slice(o,o+l);o+=l;if(sig[o++]!==2)throw new Error('sig');l=sig[o++];let s=sig.slice(o,o+l);const pad=x=>{x=x.slice(-32);const a=new Uint8Array(32);a.set(x,32-x.length);return a};const out=new Uint8Array(64);out.set(pad(r),0);out.set(pad(s),32);return out}
async function verifySig(key,alg,sig,data){if(alg===-7)return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,derToRaw(sig),data);return crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,sig,data)}
async function makeSession(env,user,req,cred,events){const token=b64u(rnd(32)),h=await hashHex(token);await put(env,'session:'+h,{username:user.username,cred:cred||null,ua:await hashHex(req.headers.get('user-agent')||''),exp:Date.now()+36e5},3600);user.sessionHashes=[...(user.sessionHashes||[]),h].slice(-10);await put(env,'user:'+user.username,user);await audit(env,user.username,[...(events||[]),'session_created']);return token}
function pubUser(u,token){return{ok:true,session_token:token,expires_in:3600,profile:{username:u.username,email:u.email,name:u.name},username:u.username,email:u.email,name:u.name,phone:u.phone||'',tier:u.tier||'free',devices_registered:(u.credentials||[]).length,created_at:u.created||null,credential_methods:(u.credentials||[]).map(c=>c.method||'passkey'),passkey_registered:(u.credentials||[]).length>0}}
const WORDS=['amber','arrow','atlas','breeze','cinder','cobalt','comet','copper','delta','ember','falcon','forest','garnet','harbor','indigo','juniper','karma','lagoon','lunar','marble','nebula','onyx','orbit','pepper','quartz','raven','saffron','tundra','velvet','willow','zephyr','zinc'];
function recoveryPhrase(){return[...rnd(12)].map(b=>WORDS[b%WORDS.length]).join('-')}
export class RateLimiter{constructor(state){this.state=state}async fetch(req){const b=await req.json().catch(()=>({}));const key=String(b.key||'x');if(b.reset){await this.state.storage.delete(key);return jsonRes({ok:true,reset:true})}if(b.action==='chPut'){await this.state.storage.put(key,{v:b.value,exp:Date.now()+3e5});return jsonRes({ok:true})}if(b.action==='chTake'){const r=await this.state.storage.get(key);await this.state.storage.delete(key);return jsonRes({value:r&&r.exp>Date.now()?r.v:null})}const now=Date.now();let rec=await this.state.storage.get(key);if(!rec||rec.exp<now)rec={n:0,exp:now+(b.windowMs||3600000)};rec.n++;await this.state.storage.put(key,rec);return Response.json({n:rec.n,limited:rec.n>(b.limit||5),retryAfter:Math.max(0,Math.ceil((rec.exp-now)/1000))})}} async function rlHit(env,key,limit,windowMs){try{const stub=env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName(key));const r=await stub.fetch('https://rl/hit',{method:'POST',body:JSON.stringify({key,limit,windowMs})});return await r.json()}catch(e){return{n:0,limited:false}}} async function chStore(env,prefix,id,value){if(env.RATE_LIMITER){try{const stub=env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName('ch:'+prefix+id));await stub.fetch('https://rl/ch',{method:'POST',body:JSON.stringify({key:'ch',action:'chPut',value})});return}catch(e){}}await put(env,prefix+id,value,300)} async function chTake(env,prefix,id){if(env.RATE_LIMITER){try{const stub=env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName('ch:'+prefix+id));const r=await stub.fetch('https://rl/ch',{method:'POST',body:JSON.stringify({key:'ch',action:'chTake'})});const j=await r.json();if(j.value)return j.value}catch(e){}}const v=await get(env,prefix+id);if(v)await db(env).delete(prefix+id);return v} export default{async fetch(req,env){const url=new URL(req.url);const json=(o,st)=>jsonRes(o,st,req);const reqRp=rpForOrigin(req.headers.get('origin')||'')||LEGACY_RP;try{
if(req.method==='OPTIONS')return json({ok:true});
if(url.pathname==='/health')return json({ok:true,service:'MSR 4096 secure auth'}); if(url.pathname==='/auth/logout'&&req.method==='POST'){const auth=req.headers.get('authorization')||'';const tok=auth.startsWith('Bearer ')?auth.slice(7):'';if(tok){const h=await hashHex(tok);const sess=await get(env,'session:'+h);await db(env).delete('session:'+h);if(sess&&sess.username)await audit(env,sess.username,'logout');}return json({ok:true,signed_out:true});}
if(url.pathname==='/tiers'||url.pathname==='/pricing')return json({ok:true,tiers:TIERS});
if(url.pathname==='/check-username'){const u=(url.searchParams.get('username')||'').toLowerCase();const ex=u?await get(env,'user:'+u):null;const reserved=['admin','msr4096','msr-4096','support','root'].includes(u);return json({ok:true,available:!ex&&!reserved,username:u})}
// API protection: per-IP rate limit on auth paths
if(url.pathname.startsWith('/auth/')){const ip=req.headers.get('cf-connecting-ip')||'unknown';const ipRl=await rlHit(env,'iprl:'+await hashHex(ip),120,60000);if(ipRl.limited)return json({ok:false,error:'rate limited'},429)}
if(req.method==='POST'&&Number(req.headers.get('content-length')||0)>65536)return json({ok:false,error:'request too large'},413);const body=req.method==='POST'?await req.json().catch(()=>({})):{};if(body&&body.tier!==undefined&&body.tier!=='free')return json({ok:false,error:'paid tiers are not activated online yet'},403);if(url.pathname==='/auth/recover'&&req.method==='POST'){try{const rid=String(body.username||body.identifier||'').trim().toLowerCase();const stub=env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName('rec:'+rid+':'+(req.headers.get('cf-connecting-ip')||'unknown')));const rr=await stub.fetch('https://rl/hit',{method:'POST',body:JSON.stringify({key:'rec'})});const rj=await rr.json();if(rj.limited)return json({ok:false,error:'too many recovery attempts. Please wait up to 60 minutes from your first attempt in this hour, then try again.'},429);}catch(e){}}
if(url.pathname==='/auth/register/options'&&req.method==='POST'){
let username=String(body.username||'').trim().toLowerCase(),email=String(body.email||'').trim().toLowerCase(),name=String(body.name||'').trim();
if(!/^[a-z0-9_.-]{3,32}$/.test(username)||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return json({ok:false,error:'invalid username or email'},400);
let existingUser=await get(env,'user:'+username);let isRecovery=false;if(existingUser){if(body.recovery_token&&existingUser.sessionHashes&&existingUser.sessionHashes.includes(await hashHex(String(body.recovery_token)))){isRecovery=true;email=existingUser.email;name=existingUser.name;}else return json({ok:false,error:'username already registered, please sign in'},409);}
const challenge=b64u(rnd(32)),pendingId=b64u(rnd(24)),userId=b64u(rnd(16));
await chStore(env,'pending:',pendingId,{username,email,name,phone:String(body.phone||'').replace(/[^0-9+]/g,''),challenge,userId,recovery:isRecovery,rp:reqRp,exp:Date.now()+3e5});
return json({ok:true,pendingId,publicKey:{challenge,rp:{id:reqRp,name:'MSR 4096'},user:{id:userId,name:username,displayName:name||username},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],timeout:60000,attestation:'none',authenticatorSelection:{authenticatorAttachment:body.method==='nfc'?'cross-platform':'platform',residentKey:'discouraged',requireResidentKey:false,userVerification:'required'},excludeCredentials:[]}})}
if(url.pathname==='/auth/register/verify'&&req.method==='POST'){
const pend=await chTake(env,'pending:',body.pendingId);if(!pend||pend.exp<Date.now())return json({ok:false,error:'registration challenge expired, start again'},400);
/*pending consumed by chTake*/
const cred=body.credential||{},resp=cred.response||{};
const cdBuf=ub64(resp.clientDataJSON),attBuf=ub64(resp.attestationObject);
const rp=await verifyClient(cdBuf,pend.challenge,'webauthn.create');if(pend.rp&&rp!==pend.rp)throw new Error('origin');
const att=cbor(attBuf);if(att.get('fmt')!=='none')return json({ok:false,error:'attestation format not supported'},400);
const ad=att.get('authData');const{flags,synced}=await checkAuthData(ad,rp);if(!(flags&64))return json({ok:false,error:'no attested credential data'},400);
let o=37+16;const idLen=(ad[o]<<8)|ad[o+1];o+=2;const credId=ad.slice(o,o+idLen);o+=idLen;
if(b64u(credId)!==cred.id)return json({ok:false,error:'credential id mismatch'},400);
const cose=cbor(ad.slice(o));await importKey(cose);if(pend.recovery){let ru=await get(env,'user:'+pend.username);if(!ru)return json({ok:false,error:'account not found'},404);ru.credentials=[...(ru.credentials||[]),{id:cred.id,cose:b64u(ad.slice(o)),alg:cose.get(3),counter:0,method:body.method||'passkey',rp,synced:!!synced,securityTier:synced?'synced-warning':'device-bound'}];const rtoken=await makeSession(env,ru,req,cred.id,['recovery_credential_registered']);return json({...pubUser(ru,rtoken),recovered:true});}
const phrase=recoveryPhrase();
const code='MSR96-'+b64u(rnd(6)).replace(/[^A-Z0-9]/gi,'').slice(0,8).toUpperCase();const user={username:pend.username,email:pend.email,name:pend.name,phone:pend.phone||'',codeHash:await recHash(code),codeExp:Date.now()+864e5,tier:'free',created:Date.now(),recoveryHash:await recHash(phrase),credentials:[{id:cred.id,cose:b64u(ad.slice(o)),alg:cose.get(3),counter:0,method:body.method||'passkey',rp,synced:!!synced,securityTier:synced?'synced-warning':'device-bound'}],sessionHashes:[]};
await put(env,'email:'+user.email,user.username);if(user.phone)await put(env,'phone:'+user.phone,user.username);
const token=await makeSession(env,user,req,cred.id,['registered']);
return json({...pubUser(user,token),recovery_phrase:phrase,one_time_code:code,security_tier:synced?'synced-warning':'device-bound',warning:synced?'Android created a synced passkey. Accepted with warning tier; add a device-bound hardware/NFC key for maximum security.':undefined})}
if((url.pathname==='/auth/login/options'||url.pathname==='/auth/recovery/options')&&req.method==='POST'){
let username=String(body.username||body.identifier||'').trim().toLowerCase();if(url.pathname==='/auth/recovery/options'){try{const stub=env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName('rec:'+username+':'+(req.headers.get('cf-connecting-ip')||'unknown')));const rr=await stub.fetch('https://rl/hit',{method:'POST',body:JSON.stringify({key:'rec'})});const rj=await rr.json();if(rj.limited)return json({ok:false,error:'too many recovery attempts. Please wait up to 60 minutes from your first attempt in this hour, then try again.'},429);}catch(e){}}let user=await get(env,'user:'+username);if(!user){const idx=await get(env,(username.includes('@')?'email:':'phone:')+username.replace(/[^0-9+@.a-z_-]/g,''));if(idx){username=idx;user=await get(env,'user:'+username)}}
if(!user){try{const l3=await db(env).list({prefix:'user:'});for(const k3 of l3.keys){if(k3.name.slice(5).toLowerCase()===username){user=await get(env,k3.name);break}}}catch(e){}}if(!user)return json({ok:false,error:'account not found, please register again'},404);
const challenge=b64u(rnd(32)),challengeId=b64u(rnd(24));
await chStore(env,'challenge:',challengeId,{username,challenge,rp:reqRp,exp:Date.now()+3e5});
return json({ok:true,challengeId,publicKey:{challenge,rpId:reqRp,allowCredentials:(user.credentials||[]).filter(c=>credRp(c)===reqRp).map(c=>({type:'public-key',id:c.id})),timeout:60000,userVerification:'required'}})}
if(url.pathname==='/auth/first-signin'&&req.method==='POST'){
let id=String(body.username||body.identifier||'').trim().toLowerCase();let user=await get(env,'user:'+id);if(!user){const idx=await get(env,(id.includes('@')?'email:':'phone:')+id.replace(/[^0-9+@.a-z_-]/g,''));if(idx)user=await get(env,'user:'+idx)}
if(!user)return json({ok:false,error:'account not found. Check username, email or phone, or sign up first.'},404);
const rawCode=String(body.code||'');const codeMatch=rawCode.match(/MSR96-[A-Za-z0-9]+/i);const code=codeMatch?('MSR96-'+codeMatch[0].slice(6).toUpperCase()):rawCode.trim();
if(!user.codeHash||!user.codeExp||user.codeExp<Date.now())return json({ok:false,error:'one-time code expired or already used. Use Return sign in with device + fingerprint.'},401);
let ok=false;try{ok=(await recHash(code,String(user.codeHash).split(':')[0]))===user.codeHash}catch(_){}
if(!ok){await audit(env,user.username,'first_signin_code_failed');return json({ok:false,error:'wrong one-time code. Check the code shown at signup and try again.'},401)}
user.codeHash=null;user.codeExp=null;
const token=await makeSession(env,user,req,null,['first_signin']);return json(pubUser(user,token))}
if((url.pathname==='/auth/login/verify'||url.pathname==='/auth/recover')&&req.method==='POST'){
if(url.pathname==='/auth/recover'&&!body.challengeId){const rid=String(body.identifier||body.username||'').trim().toLowerCase();if(!rid)return json({ok:false,error:'enter your username, email or phone first'},400);let ru2=await get(env,'user:'+rid);if(!ru2){const idx2=await get(env,(rid.includes('@')?'email:':'phone:')+rid.replace(/[^0-9+@a-z_.-]/g,''));if(idx2)ru2=await get(env,'user:'+idx2)}if(!ru2){try{const l2=await db(env).list({prefix:'user:'});for(const k2 of l2.keys){if(k2.name.slice(5).toLowerCase()===rid){ru2=await get(env,k2.name);break}}}catch(e){}}if(!ru2)return json({ok:false,error:'account not found, please register again'},404);body.challengeId=b64u(rnd(24));await chStore(env,'challenge:',body.challengeId,{username:ru2.username,exp:Date.now()+3e5,allow:[],recovery:true})}const ch=await chTake(env,'challenge:',body.challengeId);if(!ch||ch.exp<Date.now())return json({ok:false,error:'login challenge expired or replayed, start again'},400);
/*challenge consumed by chTake*/
const user=await get(env,'user:'+ch.username);if(!user)return json({ok:false,error:'account not found'},404);
if(body.recoveryPhrase||body.recovery_phrase){body.recoveryPhrase=body.recoveryPhrase||body.recovery_phrase;
const rl=(await get(env,'rl:'+user.username))||0;if(rl>=5){await audit(env,user.username,'recovery_rate_limited');return json({ok:false,error:'too many recovery attempts. Please wait up to 60 minutes from your first attempt in this hour, then try again.'},429)}
let ok=false;try{ok=(await recHash(String(body.recoveryPhrase||body.recovery_phrase||'').split(/recovery phrase\s*:/i).pop().trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase(),String(user.recoveryHash).split(':')[0]))===user.recoveryHash}catch(_){}
if(!ok){await put(env,'rl:'+user.username,rl+1,3600);await audit(env,user.username,'recovery_failed');return json({ok:false,error:'invalid recovery phrase'},401)}
if(rl)await db(env).delete('rl:'+user.username);
for(const h of user.sessionHashes||[])await db(env).delete('session:'+h);
user.sessionHashes=[];user.credentials=[];const phrase=recoveryPhrase();user.recoveryHash=await recHash(phrase);const newCode='MSR96-'+b64u(rnd(6)).replace(/[^A-Z0-9]/gi,'').slice(0,8).toUpperCase();user.codeHash=await recHash(newCode);user.codeExp=Date.now()+864e5;
/*user+audit written by makeSession*/
const token=await makeSession(env,user,req,null,['recovery_used_old_keys_revoked_notification']);
try{const ip2=req.headers.get('cf-connecting-ip')||'unknown';for(const kk of [user.username,String(body.identifier||body.username||'').trim().toLowerCase()]){if(kk)await env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName('rec:'+kk+':'+ip2)).fetch('https://rl/check',{method:'POST',body:JSON.stringify({key:'rec:'+kk+':'+ip2,reset:true})})}}catch(e){}return json({...pubUser(user,token),recovery_phrase:phrase,one_time_code:newCode,next:'add_device_fingerprint',note:'old credentials, sessions and recovery phrase revoked; re-register a device-bound passkey'})}
const cred=body.credential||{},resp=cred.response||{};
const stored=(user.credentials||[]).find(c=>c.id===cred.id);
if(!stored){await audit(env,user.username,'login_fake_credential_rejected');return json({ok:false,error:'credential not registered for this account'},401)}
const cdBuf=ub64(resp.clientDataJSON),ad=ub64(resp.authenticatorData),sig=ub64(resp.signature);
const rp=await verifyClient(cdBuf,ch.challenge,'webauthn.get');if(rp!==(ch.rp||LEGACY_RP)||credRp(stored)!==rp)return json({ok:false,error:'credential not registered for this account'},401);
const{counter}=await checkAuthData(ad,rp);
if(counter&&stored.counter&&counter<=stored.counter)return json({ok:false,error:'authenticator counter replay detected'},401);
const key=await importKey(cbor(ub64(stored.cose)));
const signed=new Uint8Array(ad.length+32);signed.set(ad,0);signed.set(await sha(cdBuf),ad.length);
if(!await verifySig(key,stored.alg,sig,signed)){await audit(env,user.username,'login_bad_signature_rejected');return json({ok:false,error:'signature verification failed'},401)}
stored.counter=counter;
const token=await makeSession(env,user,req,cred.id,['login']);
return json(pubUser(user,token))}
if(['/auth/me','/auth/refresh','/auth/audit','/auth/devices','/auth/devices/revoke'].includes(url.pathname)){
const tok=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
const sess=tok?await get(env,'session:'+await hashHex(tok)):null;
if(!sess||sess.exp<Date.now())return json({ok:false,error:'session expired, sign in again'},401);
if(sess.ua&&sess.ua!==await hashHex(req.headers.get('user-agent')||'')){await audit(env,sess.username,'session_binding_mismatch');return json({ok:false,error:'session binding mismatch'},401)}
const user=await get(env,'user:'+sess.username);if(!user)return json({ok:false,error:'account not found'},404);
if(url.pathname==='/auth/devices')return json({ok:true,devices:(user.credentials||[]).map(c=>({id:c.id,method:c.method,counter:c.counter}))});
if(url.pathname==='/auth/devices/revoke'){user.credentials=(user.credentials||[]).filter(c=>c.id!==body.id);await put(env,'user:'+user.username,user);await audit(env,user.username,'device_revoked');return json({ok:true,devices:user.credentials.length})}
if(url.pathname==='/auth/audit')return json({ok:true,audit:(await get(env,'audit:'+user.username))||[]});
if(url.pathname==='/auth/refresh'){const h=await hashHex(tok);await db(env).delete('session:'+h);user.sessionHashes=(user.sessionHashes||[]).filter(x=>x!==h);const token=await makeSession(env,user,req,sess.cred,['session_rotated']);return json(pubUser(user,token))}
return json(pubUser(user,tok))}
if(url.pathname.startsWith('/referral'))return json({ok:false,error:'sign in required'},401);
return json({ok:false,error:'not found'},404);
}catch(e){return json({ok:false,error:String(e&&e.message||e)},(url.pathname==='/auth/audit'||url.pathname==='/auth/refresh')?401:400)}}};
