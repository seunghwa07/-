// 설치(앱으로 추가)와 빠른 재접속을 위한 서비스 워커예요. 게임은 서버와 실시간으로 통신하니 '항상 네트워크가 먼저'예요.
// 인터넷이 잠깐 끊겼거나 느릴 때만, 마지막에 받아 둔 화면·스크립트·스타일을 대신 보여 줘요 (새로 배포하면 온라인일 때 바로 새 버전이 와요).
const CACHE = 'fortress-static-v1';
const FILES = ['/', '/game.js', '/style.css', '/maps.js', '/augments.js', '/fusionskins.js', '/relicicons.js', '/augicons.js', '/ebicons.js', '/emojibadge.js', '/manifest.webmanifest', '/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !FILES.includes(u.pathname)) return;   // 웹소켓 · 글꼴 · 다른 요청은 그대로 둬요
  e.respondWith(fetch(e.request).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); } return res; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
