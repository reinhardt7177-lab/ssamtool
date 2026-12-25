import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Edit } from '../job/Edit'
import { bare, goTo, paperKeys, type Lists } from '../lib/paper'
import type { Mark } from '../lib/pen'
import { PenNote, SayLine, useExport, type Say } from './Rail'

export type { Say }
// 쓰는 종이에만 있는 것. 서류를 그릴 때 이것이 없으면 글만 그린다 (인쇄·저장·작은 종이)
export interface Paper {
  slot: (p: string, value: string, ask: string, onPasteLines?: (s: string) => void) => ReactNode
  add: (k: string) => void                 // 여러 줄 칸에 새 줄
  drop: (k: string, i: number) => void
}

export const Chip = ({ onClick, className = '', children }: { onClick: () => void; className?: string; children: ReactNode }) =>
  <button className={`bx-chip ${className}`} onClick={onClick}>{children}</button>
export const X = ({ what, onClick }: { what: string; onClick: () => void }) =>
  <button className="bx-x" aria-label={`${what || '빈칸'} 빼기`} title="빼기" onClick={onClick}>×</button>

// 종이 작업대: (틀) | 고쳐 쓰는 종이 | 빨간펜·내보내기. draw(paper)는 쓰는 종이, draw()는 내보내는 글이다
export function Bench({ name, fileName, draw, check, put, lists, say, setSay, page = '', deal, forms, tray, onKey, copyText, exact }: {
  name: string; fileName: string; draw: (on?: Paper) => ReactNode
  check: (tall: boolean) => Mark[]         // useCallback으로 감싸서 준다: 바뀔 때마다 다시 본다
  put: (p: string, v: string) => void; lists?: Lists
  say: Say; setSay: (s: Say) => void
  page?: string; deal?: boolean; forms?: ReactNode; tray?: ReactNode
  onKey?: (e: KeyboardEvent) => void
  exact?: boolean | 'official'             // 한글 파일을 화면 모양 그대로 만든다 (useExport). official은 공문서 여백과 쪽 번호까지
  copyText?: string                        // 있으면 모양 없이 글만 복사한다
}) {
  const [marks, setMarks] = useState<Mark[]>(() => check(false))
  const [okay, setOkay] = useState<string[]>([]) // 그대로 두기로 한 빨간펜
  const [wide, high] = exact === 'official' ? [170, 247] : [174, 267] // A4에서 여백을 뺀 크기(mm)
  const off = exact === 'official' ? ' official' : ''
  const mid = useRef<HTMLDivElement>(null)
  const out = useRef<HTMLDivElement>(null) // 내보내는 글: 화면 밖에 그려 두고 인쇄·저장·복사에 쓴다

  // 쓰는 도중에는 빨간펜이 깜박이지 않게 잠깐 기다렸다가 본다
  const lastPage = useRef(page)
  useEffect(() => {
    const run = () => {
      const el = out.current
      setMarks(check(!!el && el.offsetHeight > el.offsetWidth / wide * high))
    }
    const wait = window.setTimeout(run, lastPage.current === page ? 300 : 0)
    lastPage.current = page
    return () => clearTimeout(wait)
  }, [check, page, wide, high])
  const list = marks.filter(m => !okay.includes(m.p + m.text))

  // 종이를 가운데 칸 너비에 맞춘다 (폰에서는 줄이지 않고 글을 다시 흘린다: bench.css)
  useLayoutEffect(() => {
    const el = mid.current!
    const fit = () => el.style.setProperty('--zs', String(Math.min(1.24, el.clientWidth / 794)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const listKey = (p: string) => { const m = lists && p.match(/^(\w+)\.(\d+)$/); return m ? { k: m[1], i: +m[2] } : null }
  const write = (p: string, v: string) => { const l = listKey(p); if (l) lists!.edit(l.k, a => { a[l.i] = v }); else put(p, v) }
  const pasteList = (k: string, i: number, text: string) => {
    const got = text.split(/\r?\n/).map(bare).filter(Boolean)
    ;(document.activeElement as HTMLElement | null)?.blur()
    lists!.edit(k, a => { a.splice(a[i] ? i + 1 : i, a[i] ? 0 : 1, ...got) })
    setSay(`붙여넣은 ${got.length}줄을 넣었어요.`)
  }
  const paper: Paper = {
    slot: (p, v, ask, onPasteLines) => {
      const n = list.findIndex(m => m.p === p) + 1, l = listKey(p)
      return <Edit value={v} onChange={s => write(p, s)} ask={ask} label={n ? `${ask} (빨간펜: ${list[n - 1].text})` : ask} dataKey={p}
        className={`bx-e${n ? ' pen' : ''}`} style={n ? { '--n': `"${n}"` } as CSSProperties : undefined}
        onPasteLines={onPasteLines ?? (l ? s => pasteList(l.k, l.i, s) : undefined)} />
    },
    add: k => { const n = lists!.get(k).length; flushSync(() => lists!.edit(k, a => { a.push('') })); goTo(`${k}.${n}`) },
    drop: (k, i) => {
      const was = lists!.get(k)[i] ?? ''
      lists!.edit(k, a => { a.splice(i, 1) })
      setSay(was ? { text: `‘${was.length > 14 ? `${was.slice(0, 14)}…` : was}’ 줄을 뺐어요.`, undo: () => lists!.edit(k, a => { a.splice(i, 0, was) }) } : '빈 줄을 뺐어요.')
    },
  }

  const { saveHwpx, copy } = useExport(out, fileName, setSay, copyText, exact)
  const notes = list.map(m => ({
    key: m.p, text: m.text, go: () => goTo(m.p),
    fix: m.fix && { label: m.fix.label, run: () => { write(m.p, m.fix!.value); setSay('고쳤어요.') } },
    keep: m.soft ? { run: () => setOkay(o => [...o, m.p + m.text]) } : undefined,
  }))

  return (
    <>
      <div className={`bench no-print${forms ? '' : ' solo'}`}>
        {forms}
        <section className="bx-mid" ref={mid}>
          <article key={page} className={`bx-sheet${off}${deal ? ' deal' : ''}`} aria-label={`${name} 종이`} onKeyDownCapture={e => { onKey?.(e); paperKeys(e, lists) }}>{draw(paper)}</article>
        </section>

        <aside className="bx-rail">
          <PenNote list={notes} clear="날짜와 요일, 빈칸, 쪽수를 봤어요. 이제 내보내도 돼요." />
          <div className="bx-out">
            <button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button>
            <button onClick={saveHwpx}>한글로 저장</button>
            <button onClick={copy}>{copyText === undefined ? '한글에 붙일 복사' : '글 복사'}</button>
          </div>
          <SayLine say={say} setSay={setSay} />
          {tray}
        </aside>

        <div className="bx-dock">
          <button className={`n${list.length ? '' : ' ok'}`} onClick={() => (list[0] ? goTo(list[0].p) : setSay('고칠 곳이 없어요.'))}>{list.length ? `빨간펜 ${list.length}곳` : '빨간펜 없음'}</button>
          <button onClick={saveHwpx}>한글로 저장</button>
          <button className="main" onClick={() => print()}>인쇄 · PDF</button>
        </div>
      </div>
      <div className={`bx-print${off}`} ref={out} aria-hidden="true">{draw()}</div>
    </>
  )
}
