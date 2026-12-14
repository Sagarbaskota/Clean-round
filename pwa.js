/* Firebase bridge: makes the app's claude.use('user'/'db') calls work on Firebase.
   Sign in with email + password, verified email, one-time crew code. */
(()=>{
const C=window.APP_CONFIG||{};
const ADMINS=(C.adminEmails||[]).map(e=>String(e).trim().toLowerCase());
const cfgOk=!!(C.firebase&&C.firebase.apiKey&&!/PASTE/i.test(C.firebase.apiKey)&&typeof firebase!=='undefined');
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let resolveUser;const userP=new Promise(r=>{resolveUser=r});
let auth=null,fdb=null,cur=null,done=false;
const HERO=window.__HERO||'';
const ov=document.createElement('div');ov.id='authov';ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Sign in');
ov.innerHTML='<div class="wrap"><header><div class="brand"><svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="rgba(255,255,255,.22)"/><path d="M20 8l2.6 7.4L30 18l-7.4 2.6L20 28l-2.6-7.4L10 18l7.4-2.6z" fill="#fff"/></svg><div><h1>Dandenong Clean Round</h1><div class="sub">Cleaning scope, shifts and reports</div></div></div></header><div id="authc" class="card"></div></div>';
document.addEventListener('DOMContentLoaded',()=>document.body.appendChild(ov));
if(document.body)document.body.appendChild(ov);
const A=()=>document.getElementById('authc');
const g=id=>document.getElementById(id);
const MSG={'auth/invalid-credential':'Wrong email or password.','auth/wrong-password':'Wrong email or password.','auth/user-not-found':'Wrong email or password.','auth/invalid-email':'That email does not look right.','auth/email-already-in-use':'This email already has an account. Tap Login instead.','auth/weak-password':'Password must be at least 6 characters.','auth/too-many-requests':'Too many tries. Wait a few minutes and try again.','auth/network-request-failed':'No internet connection. Try again.','permission-denied':'That code is not right. Ask your supervisor for the crew code.'};
const em=x=>MSG[x&&x.code]||'Something went wrong. Try again.';
function icon(k){return k==='mail'?'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 8l8 6 8-6"/></svg>':k==='lock'?'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6 8-6s7 1.5 8 6"/></svg>'}
const field=(id,ic,ph,type,ac)=>'<div class="uf">'+icon(ic)+'<input id="'+id+'" type="'+type+'" placeholder="'+ph+'" aria-label="'+ph+'" autocomplete="'+ac+'" maxlength="120"></div>';
const head=(h,sub)=>'<div class="herowrap">'+HERO+'</div><h2>'+h+'</h2><p class="sub">'+sub+'</p>';
function setErr(m){const e=g('ae');if(e)e.textContent=m||''}
function busy(b){A().querySelectorAll('button').forEach(x=>{x.disabled=b})}
async function run(fn){busy(true);setErr('');try{await fn()}catch(x){setErr(em(x))}busy(false)}
function show(mode,msg){ov.hidden=false;const a=A();
 if(mode==='setup'){a.innerHTML=head('Almost ready','This app is not connected to its database yet. Whoever set it up needs to paste the Firebase details into config.js. See SETUP in the project folder.');return}
 if(mode==='login'){a.innerHTML=head('Login','Please sign in to continue.')+field('ae1','mail','Email','email','email')+field('ap1','lock','Password','password','current-password')+'<div class="err" id="ae" role="alert">'+esc(msg||'')+'</div><div class="lgrow"><button class="link" id="afg" type="button">Forgot password?</button><button class="lgbtn" id="alg" type="button">Login</button></div><div class="note" style="text-align:center;margin-top:14px">New here? <button class="link" id="ago" type="button">Create your account</button></div>';
  const go=()=>run(async()=>{await auth.signInWithEmailAndPassword(g('ae1').value.trim(),g('ap1').value)});
  g('alg').onclick=go;g('ap1').onkeydown=e=>{if(e.key==='Enter')go()};g('ago').onclick=()=>show('signup');
  g('afg').onclick=()=>run(async()=>{const e=g('ae1').value.trim();if(!e){setErr('Type your email first.');return}await auth.sendPasswordResetEmail(e);setErr('Reset link sent. Check your email.')});return}
 if(mode==='signup'){a.innerHTML=head('Create account','Use your own email. We will send you a link to confirm it.')+field('ae1','mail','Email','email','email')+field('ap1','lock','Password (6 or more)','password','new-password')+'<div class="err" id="ae" role="alert">'+esc(msg||'')+'</div><div class="lgrow"><button class="link" id="abk" type="button">Back to login</button><button class="lgbtn" id="asu" type="button">Create</button></div>';
  const go=()=>run(async()=>{const c=await auth.createUserWithEmailAndPassword(g('ae1').value.trim(),g('ap1').value);try{await c.user.sendEmailVerification()}catch(x){}});
  g('asu').onclick=go;g('ap1').onkeydown=e=>{if(e.key==='Enter')go()};g('abk').onclick=()=>show('login');return}
 if(mode==='verify'){a.innerHTML=head('Check your email','We sent a link to <b>'+esc(cur&&cur.email)+'</b>. Open it, then come back and tap the button. If you cannot see it, look in Spam.')+'<div class="err" id="ae" role="alert">'+esc(msg||'')+'</div><div class="lgrow"><button class="link" id="ars" type="button">Send again</button><button class="lgbtn" id="avd" type="button">I verified</button></div><div class="note" style="text-align:center;margin-top:14px"><button class="link" id="aout" type="button">Use another account</button></div>';
  g('avd').onclick=()=>run(async()=>{await cur.reload();await cur.getIdToken(true);cur=auth.currentUser;if(!cur.emailVerified){setErr('Not verified yet. Open the link in the email first.');return}await route(cur)});
  g('ars').onclick=()=>run(async()=>{await cur.sendEmailVerification();setErr('Sent again. Check your email.')});g('aout').onclick=()=>out();return}
 if(mode==='code'){a.innerHTML=head('Crew code','Type the crew code your supervisor gave you. You only do this once.')+field('ac1','user','Crew code','text','off')+'<div class="err" id="ae" role="alert">'+esc(msg||'')+'</div><div class="lgrow"><button class="link" id="aout" type="button">Use another account</button><button class="lgbtn" id="acd" type="button">Continue</button></div>';
  const go=()=>run(async()=>{const c=g('ac1').value.trim();if(!c){setErr('Type the crew code.');return}try{await fdb.doc('members/'+cur.uid).set({code:c,email:cur.email,ts:Date.now()})}catch(x){setErr(em({code:'permission-denied'}));return}await route(cur)});
  g('acd').onclick=go;g('ac1').onkeydown=e=>{if(e.key==='Enter')go()};g('aout').onclick=()=>out()}}
function out(){auth.signOut().then(()=>location.reload())}
const isAdmin=u=>ADMINS.includes(String((u&&u.email)||'').toLowerCase());
async function route(u){cur=u;if(!u){show('login');return}
 if(!u.emailVerified){show('verify');return}
 if(!isAdmin(u)){let m=null;try{m=await fdb.doc('members/'+u.uid).get()}catch(x){show('code');return}if(!m.exists){show('code');return}}
 window.__authEmail=u.email||'';
 window.__isSup=false;if(!isAdmin(u)){try{const sd=await Promise.race([fdb.doc('supervisors/'+String(u.email||'').toLowerCase()).get(),new Promise((_,j)=>setTimeout(()=>j(0),3500))]);window.__isSup=!!sd.exists}catch(x){}}
 const pOK=await Promise.race([window.__persistP||Promise.resolve(false),new Promise(r=>setTimeout(()=>r(false),3500))]);
 if(!pOK)document.addEventListener('DOMContentLoaded',()=>{});(()=>{if(pOK)return;const n=document.createElement('div');n.id='nopersist';n.style.cssText='position:fixed;left:12px;right:12px;top:12px;z-index:60;background:#9A5B00;color:#fff;border-radius:14px;padding:10px 14px;font:500 14px/1.35 system-ui,sans-serif';n.innerHTML='Offline saving is not available in this browser. Keep your internet on when you tick or send. <button style="margin-left:8px;border:0;background:rgba(255,255,255,.25);color:#fff;border-radius:8px;padding:2px 10px" id="npx">OK</button>';document.body.appendChild(n);n.querySelector('#npx').onclick=()=>n.remove()})();
 ov.hidden=true;done=true;resolveUser({u,admin:isAdmin(u)})}
if(!cfgOk){document.addEventListener('DOMContentLoaded',()=>show('setup'))}
else{firebase.initializeApp(C.firebase);auth=firebase.auth();fdb=firebase.firestore();try{fdb.settings({ignoreUndefinedProperties:true})}catch(e){}
 try{window.__persistP=fdb.enablePersistence({synchronizeTabs:true}).then(()=>true).catch(()=>false)}catch(e){window.__persistP=Promise.resolve(false)}
 /* Second open fix: with offline saving on, a listener first gets the phone's saved copy (fromCache) and, if nothing changed, never hears from the server again. Ask for that change too, and pass it on once. */
 try{const FS=firebase.firestore;const wrapSnap=o=>function(a,...r){if(typeof a!=='function')return o.call(this,a,...r);let lf=null,lk=null;return o.call(this,{includeMetadataChanges:true},sn=>{const f=!!sn.metadata.fromCache,isQ=!!sn.docs;let fire=false,k=null;if(!isQ)k=sn.exists?JSON.stringify(sn.data()):'-';if(lf===null||f!==lf)fire=true;else if(isQ)fire=sn.docChanges().length>0;else fire=k!==lk;lf=f;if(!isQ)lk=k;if(fire)a(sn)},...r)};[FS.DocumentReference,FS.Query].forEach(C=>{if(C&&C.prototype&&C.prototype.onSnapshot)C.prototype.onSnapshot=wrapSnap(C.prototype.onSnapshot)})}catch(e){}
 /* Offline: a write is saved on the phone and sent later. Do not make the screen wait for the server. */
 try{const DR=firebase.firestore.DocumentReference.prototype;['set','update','delete'].forEach(k=>{const o=DR[k];DR[k]=function(){const p=o.apply(this,arguments);return Promise.race([p,new Promise(r=>setTimeout(r,navigator.onLine?4000:200))])}})}catch(e){}
 auth.onAuthStateChanged(u=>{if(done){if(!u)location.reload();return}const go=()=>route(u);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()})}
window.claude={use:async n=>{if(n==='user'){const r=await userP;return{id:async()=>r.u.uid,can:async()=>true,canEdit:async()=>r.admin}}if(n==='db'){await userP;return fdb}return null}};
document.addEventListener('click',e=>{if(e.target.closest('#px'))out()});
/* offline banner */
(()=>{const b=document.createElement('div');b.id='offb';b.hidden=true;b.setAttribute('role','status');b.style.cssText='position:fixed;left:12px;right:12px;bottom:84px;z-index:60;background:#9A5B00;color:#fff;border-radius:14px;padding:10px 14px;font:500 14px/1.35 system-ui,sans-serif;box-shadow:0 8px 20px rgba(0,0,0,.25)';
 const up=()=>{if(!navigator.onLine){b.textContent='No internet. Keep working. Your ticks and reports are saved on this phone and will send when you are back online.';b.hidden=false}else if(!b.hidden){b.textContent='Back online. Sending your saved work.';(fdb&&fdb.waitForPendingWrites?fdb.waitForPendingWrites():Promise.resolve()).then(()=>{b.textContent='All saved.';setTimeout(()=>{b.hidden=true},3000)}).catch(()=>{setTimeout(()=>{b.hidden=true},3000)})}};
 addEventListener('online',up);addEventListener('offline',up);document.addEventListener('DOMContentLoaded',()=>{document.body.appendChild(b);up()})})();
/* crew code card (admins only) */
userP.then(r=>{if(!r.admin)return;const card=g('cc');if(!card)return;card.hidden=false;const inp=g('cc-in'),note=g('cc-note');
 fdb.doc('meta/join').onSnapshot(sn=>{const c=sn.exists?(sn.data().code||''):'';window.__crewCode=c;if(document.activeElement!==inp)inp.value=c;note.textContent=c?'Current code: '+c:'No code yet. Set one so cleaners can join.';const m=g('invm');if(m&&window.__invMsg)m.value=window.__invMsg()},()=>{note.textContent='Could not load the code.'});
 g('cc-save').onclick=async()=>{const c=inp.value.trim();if(c.length<4){note.textContent='Use at least 4 characters.';return}try{await fdb.doc('meta/join').set({code:c,ts:Date.now()});note.textContent='Saved. Current code: '+c}catch(x){note.textContent='Could not save.'}}});
if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();
