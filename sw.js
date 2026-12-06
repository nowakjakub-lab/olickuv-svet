// Jednoduchý service worker: vždy zkusí nejnovější verzi ze sítě, bez sítě použije uloženou.
const C='olicek-v1';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(C).then(ca=>ca.put(r,c));return res}).catch(()=>caches.match(r)))});
