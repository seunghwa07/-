// 설치(앱으로 추가)를 위한 최소 서비스 워커예요. 게임은 서버와 실시간으로 통신하니 아무것도 캐시하지 않고 그대로 네트워크로 보내요.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
