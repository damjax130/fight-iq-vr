// Fresh copy when online, saved copy when not.
const N='fight-iq-vr-v2',F=['./','index.html','js/main.js','js/fighter.js','js/cues.js','js/reads.js','js/arenas.js','js/sound.js','js/input.js','js/ui.js','vendor/three.js','vendor/saira-condensed-latin-600-normal.woff2','vendor/saira-condensed-latin-800-normal.woff2','icon-512.png','manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('fight-iq-vr-')&&n!==N).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(N).then(x=>x.put(e.request,c));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
