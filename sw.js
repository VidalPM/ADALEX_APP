const CACHE_NAME = "adalex-digital-v14.1";
const ASSETS = ["./", "./index.html", "./logo.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const req = event.request;
  const isNav = req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html") || req.url.endsWith("index.html");
  if (isNav) {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match("./index.html")))
    );
    return;
  }
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
/* ===== v11.0 — WhatsAdalex: notificações com o app fechado (Web Push sem texto; o resumo vem do servidor) ===== */
function waIdb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("adalex-wa", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function waGet(k) { const db = await waIdb(); return new Promise((res) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); }
async function waSet(k, v) { const db = await waIdb(); return new Promise((res) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => res(); t.onerror = () => res(); }); }
async function waPushShow() {
  let info = null, cfg = null;
  try {
    cfg = await waGet("cfg");
    if (cfg && cfg.tok && cfg.url) {
      const desde = (await waGet("lastAt")) || 0;
      const r = await fetch(cfg.url, { method: "POST", body: JSON.stringify({ fn: "chatPushInfo", args: [cfg.tok, desde] }), redirect: "follow" });
      const j = await r.json();
      info = j && j.out;
    }
  } catch (e) {}
  const icon = "./logo.png";
  const itens = (info && info.itens) || [];
  if (!itens.length) {
    const u = info && info.ultimo;
    if (u) return self.registration.showNotification("💬 WhatsAdalex" + (u.dm ? "" : " — " + u.gn), { body: (u.dm ? "Mensagem de " : "Nova mensagem de ") + String(u.n || "").split(" ")[0] + ". Entre no app para ver.", tag: "wa-" + u.g, icon, badge: icon, data: { wa: u.g } });
    return self.registration.showNotification("💬 WhatsAdalex", { body: "Você tem mensagem nova.", tag: "wa", icon, badge: icon, data: {} });
  }
  let max = 0;
  const por = {};
  itens.forEach((x) => { (por[x.g] = por[x.g] || []).push(x); if (x.at > max) max = x.at; });
  await waSet("lastAt", max);
  const ps = Object.keys(por).map((g) => {
    const L = por[g], u = L[L.length - 1];
    /* v12.1: a notificação não mostra o texto; para ler é preciso entrar no app (biometria, PIN ou senha) */
    const titulo = "💬 WhatsAdalex" + (u.dm ? "" : " — " + u.gn);
    const quem = L.map((x) => String(x.n || "").split(" ")[0]).filter((n, i, A) => n && A.indexOf(n) === i).slice(0, 3).join(", ");
    const body = (L.length > 1 ? L.length + " mensagens novas de " : (u.dm ? "Mensagem de " : "Nova mensagem de ")) + quem + ". Entre no app para ver.";
    return self.registration.showNotification(titulo, { body, tag: "wa-" + g, renotify: true, icon, badge: icon, vibrate: [120, 60, 120], data: { wa: g } });
  });
  return Promise.all(ps);
}
self.addEventListener("push", (event) => { event.waitUntil(waPushShow()); });
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const g = (event.notification.data && event.notification.data.wa) || "";
  const url = new URL("./?wa=" + encodeURIComponent(g || "1"), self.registration.scope).href;
  event.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of cs) { try { c.postMessage({ wa: g || "1" }); await c.focus(); return; } catch (e) {} }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});
