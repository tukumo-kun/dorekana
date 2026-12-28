// オフラインでも遊べるように、入口と2つのゲーム（どうぶつ・たべもの）のファイルを端末に保存する。
// ネットにつながるときは新しい版を取りにいき、つながらないときは保存した版を使う。
const APP = "dorekana-app2", OLD = "dorekana-app", FONTS = "dorekana-fonts";
const FILES = ["./", "doubutsu.html", "animals.js", "voice.js", "tabemono/", "tabemono/foods.js", "tabemono/voice.js", "manifest.webmanifest", "icon-180.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
// 消すのは前の版の画面のファイルだけ。音声（dorekana-voice / tabemono-voice）は各ゲームの画面が管理する
self.addEventListener("activate", e => e.waitUntil(caches.delete(OLD).then(() => self.clients.claim())));

async function appFile(req) {
  // ページごとに別々に保存する（「…/index.html」と「…/」は同じものとしてあつかう）
  const url = new URL(req.url), key = url.origin + url.pathname.replace(/\/index\.html$/, "/");
  const box = await caches.open(APP), saved = await box.match(key);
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
  // 音声は中身が変わるとファイル名も変わるので、保存した版があればそれを使う（保存は各ゲームの画面で行う）
  if (url.origin === location.origin && url.pathname.includes("/voice/"))
    e.respondWith(caches.match(url.href).then(r => r || fetch(e.request)));
  else if (url.origin === location.origin) e.respondWith(appFile(e.request));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname))
    e.respondWith(caches.open(FONTS).then(c => c.match(e.request.url, { ignoreVary: true })).then(r => r || fetch(e.request)));
});
