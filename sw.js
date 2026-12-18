// Service worker: lets the HRMS install as an app and open instantly.
// The app opens from the copy saved on the phone while a fresh copy is fetched from GitHub in the background
// (bypassing GitHub's edge cache). If the fresh copy is different, the open app is told and updates itself
// straight away when nothing is open, or shows "New version ready".
const CACHE = "ap-hrms-v14";
const SHELL = ["./", "./fb.js", "./manifest.webmanifest", "./icons/sp26-icon-192.png", "./icons/sp26-icon-512.png", "./icons/sp26-icon-maskable-512.png", "./icons/sp26-apple-touch-icon.png"];
const SDK = "https://www.gstatic.com/firebasejs/";
const ROOT = new URL("./", self.registration.scope).href;
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("ap-hrms-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// the page that is opening isn't listed as a window until it has started loading, so keep trying for a few seconds
async function tell(id){ for(let i = 0; i < 16; i++){ const cs = (await self.clients.matchAll({type: "window"})).filter(c => !c.url.includes("/plots/")); cs.forEach(c => c.postMessage({type: "hrms-updated", id})); if(i >= 3 && cs.length) return; await new Promise(r => setTimeout(r, 500)); } }
// fetch the newest copy from GitHub, save it, and say so if it changed
async function refresh(path, key, compare){
  const res = await fetch(new Request(path + "?v=" + Date.now(), {cache: "no-store", credentials: "same-origin"}));
  if(!res.ok) return res;
  const c = await caches.open(CACHE);
  if(compare){ const old = await c.match(key); const a = old ? await old.text() : null, b = await res.clone().text(); await c.put(key, res.clone()); if(a !== null && a !== b) await tell(b.length + ":" + b.slice(-200)); }
  else await c.put(key, res.clone());
  return res;
}
self.addEventListener("fetch", e => {
  const r = e.request; if(r.method !== "GET") return;
  const u = new URL(r.url);
  // Firebase code is versioned and never changes: keep it
  if(r.url.startsWith(SDK)){ e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if(res.ok){ const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }))); return; }
  if(u.origin !== location.origin) return;                                     // Firebase itself goes straight to the network
  if(u.pathname.includes("/plots/")) return;                                   // the Plot Register has its own worker
  if(u.pathname.includes("/face/")) return;                                    // face registration page and face recognition models load straight from the network
  if(u.pathname.endsWith("version.json")) return;                              // version check always goes to the network
  const isPage = r.mode === "navigate" || /\/(index\.html)?$/.test(u.pathname), isFb = u.pathname.endsWith("/fb.js");
  if(isPage || isFb){
    const path = isPage ? u.origin + u.pathname.replace(/index\.html$/, "") : u.origin + u.pathname, key = isPage ? ROOT : path;
    e.respondWith(caches.match(key).then(m => { const net = refresh(path, key, true);
      if(m){ e.waitUntil(net.catch(() => {})); return m; }
      return net.catch(() => caches.match(key)); }));
    return;
  }
  // icons and the rest: saved copy, refreshed in the background
  e.respondWith(caches.match(r).then(m => { const net = fetch(r, {cache: "no-cache"}).then(res => { if(res.ok){ const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; });
    if(m){ e.waitUntil(net.catch(() => {})); return m; } return net.catch(() => caches.match(ROOT)); }));
});

// ---- notifications sent by the scheduled job (data-only messages, shown here) ----
self.addEventListener("push", e => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch (_) { p = {}; }
  const d = p.data || p, n = p.notification || {};
  const title = d.title || n.title || "Srigandha Properties HRMS";
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || n.body || "", icon: "icons/sp26-icon-192.png", badge: "icons/sp26-icon-192.png",
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || "./" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.focus(); return w.navigate(url).catch(() => {}); }
    return clients.openWindow(url);
  }));
});
