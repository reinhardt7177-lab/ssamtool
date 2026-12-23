// 오프라인 사용: 화면은 인터넷을 먼저 보고 끊기면 저장본, 이름에 해시가 붙은 파일(assets)은 저장본을 먼저 쓴다
// 예전 배포의 assets를 지우고 새것을 미리 저장하는 일은 src/lib/offline.ts가 한다
const CACHE = 'ssamtool-v1'

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add('./')).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ssamtool-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  const save = res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) } return res }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(save).catch(() => caches.match(req, { ignoreVary: true }).then(r => r || caches.match('./'))))
  } else if (req.url.includes('/assets/')) {
    // 스크립트 요청은 Origin 머리글이 붙어, 서버가 Vary를 주면 저장본과 다르다고 보므로 무시한다
    e.respondWith(caches.match(req, { ignoreVary: true }).then(r => r || fetch(req).then(save)))
  } else {
    e.respondWith(fetch(req).then(save).catch(() => caches.match(req, { ignoreVary: true })))
  }
})
