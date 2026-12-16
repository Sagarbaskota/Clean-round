/* Network first with a short timeout (weak signal), cache as fallback. Firebase SDK and fonts are cached so the app can open offline. */
const K='clean-round-v11';
const EXT=/^https:\/\/(www\.gstatic\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==K).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const put=(r,res)=>{try{const c=res.clone();caches.open(K).then(ch=>ch.put(r,c))}catch(e){}return res};
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(EXT.test(r.url)){e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>put(r,res))));return}
 if(u.origin!==location.origin)return;
 const net=fetch(r,{cache:'no-cache'}).then(res=>put(r,res));
 const t=new Promise((_,rej)=>setTimeout(rej,4500));
 e.respondWith(Promise.race([net,t]).catch(()=>caches.match(r).then(m=>m||(r.mode==='navigate'?caches.match('index.html'):net))))});
