self.addEventListener('install',e=>e.waitUntil(caches.open('pb1').then(c=>c.add('/mark.svg'))))
self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>new Response('Play Beyond needs a connection. Stop playing and return to safety.',{headers:{'Content-Type':'text/plain'}})))})
