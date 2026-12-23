// 설치·오프라인 준비. 홈을 한 번만 열어도 도구 21개가 모두 인터넷 없이 열리게, 한가할 때 화면 조각을 저장해 둔다.
// 한글 엔진(27MB)은 미리 받지 않는다: 한글 파일을 처음 열 때 저장된다.
const CACHE = 'ssamtool-v1' // public/sw.js와 같은 이름

export async function keepOffline() {
  if (!('serviceWorker' in navigator)) return
  await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  await navigator.serviceWorker.ready
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
  const list = (await (await fetch('/assets.json', { cache: 'no-store' })).json()) as string[]
  const cache = await caches.open(CACHE)
  // 예전 배포의 조각은 지운다 (안 지우면 엔진이 바뀔 때마다 27MB씩 쌓인다)
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname
    if (path.startsWith('/assets/') && !list.includes(path)) await cache.delete(req)
  }
  for (const path of list) if (!path.endsWith('.wasm') && !(await cache.match(path))) await cache.add(path)
}
