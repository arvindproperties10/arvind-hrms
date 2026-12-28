// Plot Register: open instantly from the copy saved on the phone, then check for a newer version in the background.
// If the page changed, the open page is told and reloads itself at a safe moment (on the start screen).
const CACHE = "sp-plots-v6";
const SHELL = ["./", "./manifest.webmanifest", "./icons/pr-icon-192.png", "./icons/brand-logo.webp", "../fb.js?v=20261228"];
const SDK = "https://www.gstatic.com/firebasejs/";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("sp-plots-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// the page that is opening isn't listed as a window until it has started loading, so keep trying for a few seconds
async function tell(type, id){ for(let i = 0; i < 16; i++){ const cs = await self.clients.matchAll({type:"window"}); cs.forEach(c => c.postMessage({type, id})); if(i >= 3 && cs.length) return; await new Promise(r => setTimeout(r, 500)); } }
async function fresh(req, key){
  const u = new URL(req.url); const res = u.pathname.endsWith("/fb.js") ? await fetch(u.origin + u.pathname + "?fresh=" + Date.now(), {cache: "no-store"}) : await fetch(req, {cache: "no-cache"});
  if(res.ok){ const c = await caches.open(CACHE); await c.put(key || req, res.clone()); }
  return res;
}
self.addEventListener("fetch", e => {
  const r = e.request; if(r.method !== "GET") return;
  const u = new URL(r.url);
  // Firebase code: versioned and never changes, keep it
  if(r.url.startsWith(SDK)){ e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if(res.ok){ const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }))); return; }
  if(u.origin !== location.origin) return;
  // files with a version in their name (app.js?v=…): the saved copy is always right
  if(u.searchParams.has("v")){ e.respondWith(caches.match(r).then(m => m || fresh(r))); return; }
  // the page itself: saved copy now, newer copy for next time
  if(r.mode === "navigate"){
    const key = new Request(new URL("./", self.registration.scope).href);
    e.respondWith(caches.match(key).then(m => { const mc = m ? m.clone() : null;
      const net = fetch(u.origin + u.pathname + "?fresh=" + Date.now(), {cache: "no-store", credentials: "same-origin"}).then(async res => {   // past GitHub's 10-minute edge cache
        if(res.ok){ const c = await caches.open(CACHE); const old = mc ? await mc.text() : null; const txt = await res.clone().text();
          await c.put(key, res.clone()); if(old !== null && old !== txt) await tell("pr-updated", txt.length + ":" + txt.slice(-200)); }
        return res; });
      if(m){ e.waitUntil(net.catch(() => {})); return m; }
      return net.catch(() => caches.match(key));
    }));
    return;
  }
  // everything else (fb.js, icons, manifest): saved copy now, refreshed in the background
  e.respondWith(caches.match(r).then(m => { const net = fresh(r).catch(() => m); if(m){ e.waitUntil(net); return m; } return net; }));
});
