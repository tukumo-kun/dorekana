// オフラインでも遊べるように、ゲームのファイルを端末に保存する。
// ネットにつながるときは新しい版を取りにいき、つながらないときは保存した版を使う。
const APP = "dorekana-app", FONTS = "dorekana-fonts", VOICE = "dorekana-voice";
const FILES = ["./", "animals.js", "voice.js", "manifest.webmanifest", "icon-180.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

async function appFile(req) {
  const box = await caches.open(APP), key = req.mode === "navigate" ? "./" : req;
  const saved = await box.match(key, { ignoreSearch: true });
  const net = fetch(req, { cache: "no-cache" }).then(async res => {
    if (res.ok) await box.put(key, res.clone());
    return res;
  });
  if (!saved) return net;
  // 電波が弱いときに待たされないよう、3秒で保存した版に切りかえる
  net.catch(() => {});
  return Promise.race([net, new Promise(r => setTimeout(r, 3000, saved))]).catch(() => saved);
}
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // 音声は中身が変わるとファイル名も変わるので、保存した版があればそれを使う
  if (url.origin === location.origin && url.pathname.includes("/voice/"))
    e.respondWith(caches.open(VOICE).then(async c => {
      const saved = await c.match(url.href);
      if (saved) return saved;
      const res = await fetch(e.request);
      if (res.status === 200) await c.put(url.href, res.clone());
      return res;
    }));
  else if (url.origin === location.origin) e.respondWith(appFile(e.request));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname))
    e.respondWith(caches.open(FONTS).then(c => c.match(e.request.url, { ignoreVary: true })).then(r => r || fetch(e.request)));
});
