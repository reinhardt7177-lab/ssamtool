import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { dropFile, dropPage, edit, moveFile, placePage, ratio, rename, shiftPage, side, used, type Desk } from '../lib/desk'
import { still } from '../lib/paper'
import type { Page } from '../lib/pdf'
import { Edit } from '../job/Edit'
import type { Say } from './Rail'

const ICON = { l: <path d="M10 3 5 8l5 5" />, r: <path d="m6 3 5 5-5 5" />, t: <path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3" />, x: <path d="m4 4 8 8M12 4l-8 8" /> }
export const GRID: Record<number, [number, number]> = { 1: [1, 1], 2: [2, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2] }
const px = (o: Record<string, string | number>) => o as CSSProperties
interface Drag { file: boolean; key: number; x: number; y: number; on: boolean; ghost?: HTMLElement; dx: number; dy: number; t: number; wait?: number; was: Desk<Page> }

// 쪽을 펼쳐 놓은 책상. 끌거나 화살표로 차례를 바꾸고, 돌리고, 뺀다. up이 2 이상이면 종이 한 장에 모인 모습을 보여 준다
export function PageDesk({ desk, setDesk, setSay, up = 1, marks, label = '붙임', add }: {
  desk: Desk<Page>; setDesk: (d: Desk<Page>) => void; setSay: (s: Say) => void
  up?: number; marks?: Map<number, number>; label?: string; add: ReactNode
}) {
  const board = useRef<HTMLDivElement>(null)
  const now = useRef(desk)
  const drag = useRef<Drag | null>(null)
  const [held, setHeld] = useState(0) // 지금 끌고 있는 쪽이나 파일
  const [sel, setSel] = useState(0)   // 손가락으로 누른 쪽: 단추가 나온다
  const [wide, setWide] = useState(0)
  const files = used(desk)
  const go = (d: Desk<Page>) => { now.current = d; setDesk(d) }
  const act = (d: Desk<Page>, text: string) => { const was = desk; go(d); setSay({ text, undo: () => go(was) }) }
  useLayoutEffect(() => { now.current = desk })
  useLayoutEffect(() => { const el = board.current!, ro = new ResizeObserver(() => setWide(el.clientWidth)); ro.observe(el); return () => ro.disconnect() }, [])

  // 옮긴 쪽이 제자리로 미끄러져 간다
  const spots = useRef(new Map<string, { x: number; y: number; h: number }>())
  useLayoutEffect(() => {
    const el = board.current!, base = el.getBoundingClientRect(), next = new Map<string, { x: number; y: number; h: number }>()
    for (const n of el.querySelectorAll<HTMLElement>('.pg')) {
      n.getAnimations().forEach(a => a.cancel())
      const r = n.getBoundingClientRect(), b = { x: r.x - base.x, y: r.y - base.y, h: r.height }, a = spots.current.get(n.dataset.id!)
      next.set(n.dataset.id!, b)
      if (still()) continue
      if (!a) n.animate([{ transform: 'translateY(-26px) rotate(-2deg)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.2,.4,1)' })
      else if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.h - b.h) > 2) n.animate([{ transformOrigin: '0 0', transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${a.h / b.h})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.33,1,.68,1)' })
    }
    spots.current = next
  }, [desk, up, wide])

  // 끌기: 쪽은 아무 데나, 파일은 '붙임 1' 딱지로. 손가락으로 쪽을 밀면 화면이 움직여야 하므로 쪽 끌기는 마우스와 펜만 된다
  const aim = (x: number, y: number, last = false) => {
    const g = drag.current!
    const tooSoon = (ms: number) => {
      const left = last ? 0 : ms - (Date.now() - g.t)
      if (left > 0) { clearTimeout(g.wait); g.wait = window.setTimeout(() => drag.current === g && aim(x, y), left + 10) }
      return left > 0
    }
    const hit = document.elementsFromPoint(x, y), d = now.current
    if (g.file) {
      const to = hit.map(n => n.closest<HTMLElement>('.grp')).find(n => n && +n.dataset.fid! !== g.key), me = board.current?.querySelector(`.grp[data-fid="${g.key}"]`)
      if (!to || !me) return
      const r = to.getBoundingClientRect(), fs = used(d), j = fs.findIndex(f => f.id === +to.dataset.fid!), back = j < fs.findIndex(f => f.id === g.key), half = r.x + r.width / 2
      if ((Math.abs(me.getBoundingClientRect().y - r.y) > 40 || (back ? x < half : x > half)) && !tooSoon(300)) { g.t = Date.now(); go(moveFile(d, g.key, j)) }
    } else {
      const to = hit.map(n => n.closest<HTMLElement>('.pg')).find(n => n && +n.dataset.id! !== g.key)
      if (!to) return
      const r = to.getBoundingClientRect(), after = x > r.x + r.width / 2, i = d.pages.findIndex(p => p.id === +to.dataset.id!), j = d.pages.findIndex(p => p.id === g.key)
      if (i < 0 || j < 0 || (d.pages[i].fid === d.pages[j].fid && j === (after ? i + 1 : i - 1))) return
      if (!tooSoon(120)) { g.t = Date.now(); go(placePage(d, g.key, d.pages[i].id, after)) }
    }
  }
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  const grab = (e: PointerEvent, el: HTMLElement, file: boolean, key: number) => {
    if (e.button || (e.pointerType === 'touch' && !file) || (e.target as HTMLElement).closest('.ops')) return
    const g: Drag = { file, key, x: e.clientX, y: e.clientY, on: false, dx: 0, dy: 0, t: 0, was: now.current }
    drag.current = g
    const move = (ev: globalThis.PointerEvent) => {
      if (!g.on) {
        if (Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < 6) return
        g.on = true
        const r = el.getBoundingClientRect(), gh = el.cloneNode(true) as HTMLElement
        g.dx = g.x - r.x; g.dy = g.y - r.y; g.ghost = gh
        gh.classList.add('ghost'); gh.style.width = `${r.width}px`
        const cs = getComputedStyle(el); gh.style.color = cs.color; gh.style.setProperty('--h', cs.getPropertyValue('--h')); gh.style.setProperty('--c', cs.getPropertyValue('--c'))
        if (!file) gh.style.height = `${r.height}px`
        document.body.append(gh); document.body.style.cursor = 'grabbing'
        setSel(0); setHeld(key)
      }
      g.ghost!.style.left = `${ev.clientX - g.dx}px`; g.ghost!.style.top = `${ev.clientY - g.dy}px`
      if (ev.clientY > innerHeight - 70) scrollBy(0, 14); else if (ev.clientY < 90) scrollBy(0, -14)
      aim(ev.clientX, ev.clientY)
    }
    const off = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up2); removeEventListener('pointercancel', off)
      clearTimeout(g.wait); g.ghost?.remove(); document.body.style.cursor = ''; drag.current = null; stop.current = null; setHeld(0)
    }
    const up2 = (ev: globalThis.PointerEvent) => {
      if (g.on && g.wait && Date.now() - g.t < 300) aim(ev.clientX, ev.clientY, true)
      const moved = g.on && now.current !== g.was
      off()
      if (g.on) { // 끌기가 끝난 자리를 누른 것으로 보지 않는다
        const eat = (x: Event) => x.stopPropagation()
        addEventListener('click', eat, true); setTimeout(() => removeEventListener('click', eat, true))
      }
      if (moved) setSay({ text: '순서를 바꿨어요.', undo: () => go(g.was) })
    }
    stop.current = off
    addEventListener('pointermove', move); addEventListener('pointerup', up2); addEventListener('pointercancel', off)
  }

  const focus = (id?: number) => requestAnimationFrame(() => board.current?.querySelector<HTMLElement>(`.pg[data-id="${id}"]`)?.focus({ preventScroll: true }))
  const drop = (id: number) => { const i = desk.pages.findIndex(p => p.id === id); act(dropPage(desk, id), `${i + 1}쪽을 뺐어요.`); setSel(0) }
  const pageKeys = (e: KeyboardEvent, p: Page) => {
    if (e.target !== e.currentTarget) return
    const i = desk.pages.indexOf(p), d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    if (d) { e.preventDefault(); if (e.shiftKey) { go(shiftPage(desk, p.id, d, up > 1)); focus(p.id) } else focus(desk.pages[i + d]?.id) }
    else if (e.key === 'Delete') { drop(p.id); focus((desk.pages[i + 1] ?? desk.pages[i - 1])?.id) }
    else if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) go(edit(desk, p.id, { rot: (p.rot + 90) % 360 }))
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(s => (s === p.id ? 0 : p.id)) }
  }
  const sheet = (p: Page, h?: number) => {
    const i = desk.pages.indexOf(p), n = marks?.get(p.id), name = desk.files.find(f => f.id === p.fid)?.name
    const op = (k: keyof typeof ICON, title: string, run: () => void, cls = '') => <button key={k} className={cls} title={title} aria-label={`${i + 1}쪽 ${title}`} tabIndex={sel === p.id ? 0 : -1} onClick={e => { e.stopPropagation(); run() }}><svg viewBox="0 0 16 16" aria-hidden="true">{ICON[k]}</svg></button>
    return (
      <div key={p.id} className={`pg${side(p) ? ' side' : ''}${sel === p.id ? ' sel' : ''}${held === p.id ? ' hole' : ''}`} data-id={p.id} tabIndex={0} role="group"
        aria-label={`${i + 1}쪽, ${name}. 화살표로 옮겨 다니고 Shift와 화살표로 차례를 바꿔요`} style={px({ '--r': ratio(p), '--rot': `${p.rot}deg`, ...(h ? { '--ph': `${h}px` } : {}) })}
        onPointerDown={e => grab(e, e.currentTarget, false, p.id)} onKeyDown={e => pageKeys(e, p)} onClick={() => setSel(s => (s === p.id ? 0 : p.id))}>
        <img src={p.img} alt="" draggable={false} />
        {n && <span className="pen">{n}</span>}
        <span className="n">{i + 1}</span>
        <span className="ops">
          {op('l', '앞으로', () => go(shiftPage(desk, p.id, -1, up > 1)), 'mv')}
          {op('t', '돌리기', () => go(edit(desk, p.id, { rot: (p.rot + 90) % 360 })))}
          {op('x', '빼기', () => drop(p.id))}
          {op('r', '뒤로', () => go(shiftPage(desk, p.id, 1, up > 1)), 'mv')}
        </span>
      </div>
    )
  }

  const [c, r] = GRID[up], land = up !== 4, W = Math.min(wide, land ? 424 : 300), H = land ? W * .707 : W / .707
  return (
    <div className={`board${up > 1 ? ' up' : ''}`} ref={board}>
      {up === 1 ? files.map((f, i) => (
        <section key={f.id} className={`grp${held === f.id ? ' hole' : ''}`} data-fid={f.id}>
          <div className="grp-h">
            <button className="no" title="끌어서 순서를 바꿔요 (화살표 키도 돼요)" onPointerDown={e => grab(e, e.currentTarget.closest('.grp')!, true, f.id)}
              onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d && files[i + d]) { e.preventDefault(); go(moveFile(desk, f.id, i + d)) } }}>{label} {i + 1}</button>
            <button className="rm" aria-label={`${f.name} 파일 빼기`} onClick={() => act(dropFile(desk, f.id), `‘${f.name}’ 파일을 뺐어요.`)}>×</button>
            <Edit className="nm" value={f.name} ask="이름" label={`${label} ${i + 1} 이름`} onChange={v => go(rename(now.current, f.id, v))} />
          </div>
          <div className="pgs">{desk.pages.filter(p => p.fid === f.id).map(p => sheet(p))}</div>
        </section>
      )) : wide > 0 && Array.from({ length: Math.ceil(desk.pages.length / up) }, (_, k) => (
        <div className="shw" key={k}><span>종이 {k + 1}</span>
          <div className="sh" style={{ width: W, height: H, gridTemplate: `repeat(${r}, 1fr) / repeat(${c}, 1fr)` }}>
            {desk.pages.slice(k * up, k * up + up).map(p => sheet(p, Math.min((H - 12) / r - 8, ((W - 12) / c - 8) / ratio(p))))}
          </div>
        </div>
      ))}
      {add}
    </div>
  )
}
