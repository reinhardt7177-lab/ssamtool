import { lazy, type ComponentType } from 'react'

const AT = 'ssamtool.reloaded'

// 화면 조각을 필요할 때 받는다. 창을 열어 둔 사이 새 버전이 배포되면 옛 조각이 없어 실패하므로 한 번만 새로고침해 본다
export const lazyTool = (load: () => Promise<ComponentType>) => lazy(async () => {
  try { return { default: await load() } } catch (e) {
    let last = Date.now()
    try { last = Number(sessionStorage.getItem(AT)); sessionStorage.setItem(AT, String(Date.now())) } catch { /* 기록을 못 하면 새로고침하지 않는다: 끝없이 반복될 수 있다 */ }
    if (navigator.onLine && Date.now() - last > 30_000) { location.reload(); return new Promise<never>(() => {}) }
    throw e
  }
})
