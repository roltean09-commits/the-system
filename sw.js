// Only the public release belongs in Cache Storage. Never store player data,
// camera frames, arguments, POST requests, or replies from other applications.
const release = {"version":"b1ade2c4cab269ad0256","assets":{"index.html":"DS3N0xYlCN2QgJfLZYUDd8JL+/EAybTOYXOy50uDyY8=","app-df4dd3a303b8002f.js":"303TowO4AC+p1B+9JxnBYYIusvnxGj/EfEj3ri1ICWE=","look-44d3d1ecd0fc124b.css":"RNPR7ND8EktHC5NLuE23kiqTC5p8V/poycBDBr+0XTA=","manifest.webmanifest":"YfwEe2POAF8HwVycttU1xzUJwvRNeOvHyMgszF2ukqg=","icon-180.png":"Tszk6MC4Z24WFS2VTYhafFInRNpMtKVel3Lteu+TB28=","icon-192.png":"NGlOlx+BbmOKRP4TB2vi7EHH6ZsNBUjHuuUJb/wxuYk=","icon-512.png":"eoZTUEjyac0Hg/27LuOSXkotbGRRYOnrLkCsKq5w/ms="}};
const scope = self.registration.scope;
const prefix = 'the-system-app:'+scope+':';
const name = prefix+release.version;
const files = new Map(Object.entries(release.assets).map(([path,hash])=>[new URL(path,scope).href,hash]));
const entry = new URL('index.html',scope).href;

async function matches(response,key) {
  if (!response || response.type!=='basic' || response.status!==200 ||
      response.url!==key || response.redirected) return false;
  const bytes=await response.clone().arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))===files.get(key);
}
async function asset(cache,key) {
  const saved=await cache.match(key);
  if (await matches(saved,key)) return saved;
  // A missing or damaged file may only be filled from this exact build.
  // Never mix a new entry page with an older controller during a deployment.
  const response=await fetch(key,{cache:'no-store',redirect:'error',credentials:'omit'});
  if (!await matches(response,key)) throw Error('This release is incomplete.');
  await cache.put(key,response.clone());
  return response;
}
async function verify() {
  const cache=await caches.open(name);
  for (const key of files.keys()) await asset(cache,key);
}
self.addEventListener('install',event=>{
  // Keep a previous version running until its last window closes. No forced
  // activation or reload while a player has an unsaved draft.
  event.waitUntil(verify().catch(async error=>{await caches.delete(name);throw error;}));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for (const id of await caches.keys()) if (id.startsWith(prefix)&&id!==name) await caches.delete(id);
    await self.clients.claim();
  })());
});

let audit;
self.addEventListener('message',event=>{
  const port=event.ports[0];
  if (!port || event.data!=='check-offline' || event.source?.type!=='window') return;
  const client=new URL(event.source.url);
  client.hash=client.search='';
  if (client.href!==scope && client.href!==entry) return;
  audit??=verify().then(()=>true,()=>false).finally(()=>{audit=null;});
  event.waitUntil(audit.then(ready=>{
    port.postMessage({ready,version:release.version,script:Object.keys(release.assets).find(f=>f.endsWith('.js'))});
    port.close();
  }));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if (request.method!=='GET' || !request.url.startsWith(scope)) return;
  const key=request.url===scope?entry:request.url;
  if (!files.has(key)) return;
  event.respondWith((async()=>{
    try { return await asset(await caches.open(name),key); }
    catch {
      return new Response('This copy of The System is incomplete. Close all its windows and reopen online. Keep your website data to protect your save.',{
        status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
      });
    }
  })());
});
