const CACHE_NAME = "adalex-digital-v17.1";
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
  /* v14.2 (Edson): a notificação aparece mesmo com o celular bloqueado, com o nome de quem enviou e do grupo; só o conteúdo fica oculto */
  const nm = (n) => { const p = String(n || "").trim().split(/\s+/).filter(Boolean); return p.length > 1 ? p[0] + " " + p[p.length - 1] : (p[0] || "Alguém"); };
  const vid = (x) => /^📹/.test(String(x && x.t || ""));
  const opts = (g, body, n) => ({ body, tag: "wa-" + g, renotify: true, silent: false, requireInteraction: false, icon, badge: icon, vibrate: [200, 100, 200], timestamp: Date.now(), data: { wa: g } });
  const itens = (info && info.itens) || [];
  if (!itens.length) {
    const u = info && info.ultimo;
    if (u) return self.registration.showNotification(u.dm ? "👤 " + nm(u.n) : "💬 " + u.gn, opts(u.g, (u.dm ? "" : nm(u.n) + " ") + (vid(u) ? "iniciou uma reunião por vídeo 📹" : "enviou uma mensagem 🔒") + " — entre no app para ver."));
    return self.registration.showNotification("💬 WhatsAdalex", { body: "Você tem mensagem nova 🔒 — entre no app para ver.", tag: "wa", renotify: true, icon, badge: icon, vibrate: [200, 100, 200], data: {} });
  }
  /* v17.0 — chamada de voz: aviso de "está ligando" separado, que fica na tela até a pessoa tocar */
  const toques = itens.filter((x) => x.c && Date.now() - (x.at || 0) < 60000);
  const pT = toques.map((x) => self.registration.showNotification("📞 " + nm(x.n) + " está ligando…", { body: "Chamada de voz do WhatsAdalex — toque para atender.", tag: "call-" + x.c, renotify: true, silent: false, requireInteraction: true, icon, badge: icon, vibrate: [120, 60, 120, 60, 120, 60, 320, 200, 420, 900, 120, 60, 120, 60, 120, 60, 320, 200, 420], timestamp: Date.now(), data: { wa: x.g, call: x.c } }));
  const perd = (x) => String(x && x.t || "") === "📞 perdida";
  const resto = itens.filter((x) => !x.c);
  if (!resto.length) { let mx = 0; itens.forEach((x) => { if (x.at > mx) mx = x.at; }); await waSet("lastAt", mx); return Promise.all(pT); }
  let max = 0;
  const por = {};
  itens.forEach((x) => { if (x.at > max) max = x.at; });
  resto.forEach((x) => { (por[x.g] = por[x.g] || []).push(x); });
  await waSet("lastAt", max);
  const ps = Object.keys(por).map((g) => {
    const L = por[g], u = L[L.length - 1];
    const titulo = u.dm ? "👤 " + nm(u.n) : "💬 " + (u.gn || "WhatsAdalex");
    const quem = L.map((x) => nm(x.n)).filter((n, i, A) => n && A.indexOf(n) === i).slice(0, 3).join(", ");
    let body;
    if (L.some(perd) && L.length === 1) body = (u.dm ? "" : nm(u.n) + " ") + "Chamada de voz perdida 📞";
    else if (L.some(vid)) body = (u.dm ? "" : nm(L.filter(vid).pop().n) + " ") + "iniciou uma reunião por vídeo 📹";
    else if (u.dm) body = L.length > 1 ? L.length + " mensagens novas 🔒" : "Enviou uma mensagem 🔒";
    else body = L.length > 1 ? L.length + " mensagens novas de " + quem + " 🔒" : quem + " enviou uma mensagem 🔒";
    return self.registration.showNotification(titulo, opts(g, body + " — entre no app para ver."));
  });
  return Promise.all(ps.concat(pT));
}
self.addEventListener("push", (event) => { event.waitUntil(waPushShow()); });
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const g = (event.notification.data && event.notification.data.wa) || "";
  const call = (event.notification.data && event.notification.data.call) || "";
  const url = new URL("./?wa=" + encodeURIComponent(g || "1") + (call ? "&call=" + encodeURIComponent(call) : ""), self.registration.scope).href;
  event.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of cs) { try { c.postMessage({ wa: g || "1", call: call }); await c.focus(); return; } catch (e) {} }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});
