import { flushSync } from 'react-dom'

// 여러 줄 칸은 줄바꿈으로 이은 글자 하나로 저장한다. 막 만든 빈 줄은 한 칸(' ')으로 적어 두고, 아주 빈 줄은 버린다
export const items = (s: string) => s.split('\n').filter(x => x !== '').map(x => (x.trim() ? x : ''))
export const join = (a: string[]) => a.map(x => x || ' ').join('\n')

export interface Lists { get: (k: string) => string[]; edit: (k: string, fn: (a: string[]) => void) => void }
// 글자 칸으로만 된 서류(f)의 여러 줄 칸을 다룬다
export function listsOf<T extends object>(f: T, setF: (fn: (p: T) => T) => void): Lists {
  const get = (o: T, k: string) => items(String((o as Record<string, string>)[k] ?? ''))
  return { get: k => get(f, k), edit: (k, fn) => setF(p => { const a = get(p, k); fn(a); return { ...p, [k]: join(a) } }) }
}

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// 종이의 그 자리로 가서 커서를 둔다 (at이 없으면 끝에)
export function goTo(p: string, at?: number) {
  const el = document.querySelector<HTMLElement>(`:is(.bench, .big) [data-k="${p}"]`)
  if (!el) return
  const r = el.getBoundingClientRect()
  if (r.top < 90 || r.bottom > innerHeight - 90) el.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' })
  el.focus({ preventScroll: true })
  if (el instanceof HTMLInputElement) return el.select()
  const s = getSelection(), t = el.firstChild
  if (at !== undefined && t) s?.collapse(t, Math.min(at, t.textContent?.length ?? 0))
  else { s?.selectAllChildren(el); s?.collapseToEnd() }
}

function caret(el: HTMLElement) {
  const s = getSelection()
  if (!s?.rangeCount || !s.isCollapsed) return null
  const r = s.getRangeAt(0), before = r.cloneRange()
  before.selectNodeContents(el); before.setEnd(r.endContainer, r.endOffset)
  const box = r.getBoundingClientRect(), all = el.getBoundingClientRect(), line = box.height || all.height
  return { at: before.toString().length, top: !box.height || box.top - all.top < line * .7, bottom: !box.height || all.bottom - box.bottom < line * .7 }
}

// 붙여넣은 줄 앞의 번호(가. 1. - 등)는 뺀다: 서류가 번호를 붙인다. "4. 17.(토)" 같은 날짜는 그대로 둔다
export const bare = (s: string) => s.replace(/\t/g, ' ').trim().replace(/^(?:[가-하]\.|\d{1,2}[.)](?!\s*\d)|[①-⑳]|[-•·○])\s+/, '')

// 여러 줄 칸에서: Enter는 줄 나누기, 줄 처음에서 Backspace는 앞줄에 붙이기, 위아래 화살표는 옆 칸으로
export function paperKeys(e: React.KeyboardEvent, lists?: Lists) {
  const el = e.target as HTMLElement
  if (e.defaultPrevented || e.nativeEvent.isComposing || !el.isContentEditable) return
  const stop = () => { e.preventDefault(); e.stopPropagation() }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey) {
    const c = caret(el), up = e.key === 'ArrowUp'
    if (!c || !(up ? c.top : c.bottom)) return
    const all = [...document.querySelectorAll<HTMLElement>('.bx-sheet [data-k]')], next = all[all.indexOf(el) + (up ? -1 : 1)]
    if (next) { stop(); goTo(next.dataset.k!, up ? undefined : 0) }
    return
  }
  const m = el.dataset.k?.match(/^(\w+)\.(\d+)$/)
  if (!m || !lists) return
  const [, k] = m, i = +m[2], text = el.textContent ?? '', c = caret(el)
  const change = (fn: (a: string[]) => void, p: string, at?: number) => { stop(); el.blur(); flushSync(() => lists.edit(k, fn)); goTo(p, at) }
  if (e.key === 'Enter') {
    const at = c?.at ?? text.length
    change(a => { a.splice(i, 1, text.slice(0, at).trimEnd(), text.slice(at).trimStart()) }, `${k}.${i + 1}`, 0)
  } else if (e.key === 'Backspace' && c?.at === 0) {
    const all = lists.get(k)
    if (i > 0) { const gap = all[i - 1] && text ? ' ' : ''; change(a => { a.splice(i - 1, 2, a[i - 1] + gap + text) }, `${k}.${i - 1}`, (all[i - 1] + gap).length) }
    else if (!text && all.length > 1) change(a => { a.splice(0, 1) }, `${k}.0`, 0)
  }
}
