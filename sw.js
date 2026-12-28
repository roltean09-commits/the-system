// This cache has an explicit list of immutable public bytes. Never store
// profiles, POST requests, camera frames, URLs with arguments or replies.
const release = {"version":"791dfb3915330f72b221","assets":{"index.html":"JiF8EYQCzlLnJvTh51UUxALXS0B1W5qMM0q9huEmQ64=","app-7f95e2162ccf6b78.js":"f5XiFizPa3gX2QjUK/ACtPBMJCmfOU/cl5hI0o/ttVg=","look-5e3e2e3b8c41ad0f.css":"Xj4uO4xBrQ8tRmRShMx42+igj4P0cNIEzqNOCeUYY3w=","manifest.webmanifest":"YfwEe2POAF8HwVycttU1xzUJwvRNeOvHyMgszF2ukqg=","icon-180.png":"Tszk6MC4Z24WFS2VTYhafFInRNpMtKVel3Lteu+TB28=","icon-192.png":"NGlOlx+BbmOKRP4TB2vi7EHH6ZsNBUjHuuUJb/wxuYk=","icon-512.png":"eoZTUEjyac0Hg/27LuOSXkotbGRRYOnrLkCsKq5w/ms="}};
const scope = self.registration.scope;
const prefix = 'the-system-app:'+scope+':';
const name = prefix+release.version;
const files = new Map(Object.entries(release.assets).map(([path,hash])=>[new URL(path,scope).href,hash]));
const entry = new URL('index.html',scope).href;

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(name);
    try {
      // Verify every response against the build, including the entry page.
      // A partially propagated deploy must leave the old installation usable.
      for (const [url,expected] of files) {
        const response=await fetch(url,{cache:'no-store',redirect:'error',credentials:'omit'});
        if (!response.ok || response.type!=='basic') throw Error('Asset unavailable');
        const bytes=await response.clone().arrayBuffer();
        const digest=await crypto.subtle.digest('SHA-256',bytes);
        if (btoa(String.fromCharCode(...new Uint8Array(digest)))!==expected) throw Error('Release is incomplete');
        await cache.put(url,response);
      }
    } catch (e) {
      await caches.delete(name);
      throw e;
    }
    // Do not activate over an older app while a player is editing it.
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for (const id of await caches.keys()) if (id.startsWith(prefix)&&id!==name) await caches.delete(id);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if (request.method!=='GET' || !request.url.startsWith(scope)) return;
  const key=request.url===scope?entry:request.url;
  if (!files.has(key)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(name);
    return (await cache.match(key)) || fetch(request);
  })());
});
