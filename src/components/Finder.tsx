import { useEffect, useRef, useState } from 'react'
import { AREAS } from '../registry'

const ALL = AREAS.flatMap(a => a.tools.filter(t => t.status === 'ready').map(t => ({ a, t, key: `${t.name} ${t.summary} ${a.name} ${(t.formats ?? []).join(' ')}`.toLowerCase().replace(/\s/g, '') })))

// 도구 이름·설명·파일 형식으로 찾기. 어느 화면에서든 / 키로 연다
export function Finder() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const hits = ALL.filter(x => words.every(w => x.key.includes(w)))
    .sort((x, y) => Number(y.t.name.toLowerCase().includes(words[0] ?? '')) - Number(x.t.name.toLowerCase().includes(words[0] ?? '')))

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
      e.preventDefault()
      input.current?.focus()
    }
    const shut = () => { setQ(''); setOpen(false) } // 뒤로 가기로 화면이 바뀌어도 닫는다
    addEventListener('keydown', on)
    addEventListener('hashchange', shut)
    return () => { removeEventListener('keydown', on); removeEventListener('hashchange', shut) }
  }, [])
  useEffect(() => { document.getElementById(`find-${at}`)?.scrollIntoView({ block: 'nearest' }) }, [at])

  const go = (id: string) => { setQ(''); setOpen(false); input.current?.blur(); location.hash = `/${id}` }
  const keys = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return // 한글을 조합하는 중의 Enter는 글자를 끝내는 키다
    if (e.key === 'Escape') { setQ(''); setOpen(false); input.current?.blur() }
    else if (e.key === 'Enter' && hits[at]) go(hits[at].t.id)
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) { e.preventDefault(); setAt(i => (i + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length) }
  }
  return (
    <div className={`finder${open ? ' open' : ''}`} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.75" /><path d="m10.6 10.6 3.4 3.4" /></svg>
      <input ref={input} value={q} placeholder="도구 찾기" aria-label="도구 찾기" role="combobox" aria-expanded={open} aria-controls="find-list" aria-activedescendant={open && hits[at] ? `find-${at}` : undefined} autoComplete="off" spellCheck={false}
        onFocus={() => { setOpen(true); setAt(0) }} onChange={e => { setQ(e.target.value); setAt(0); setOpen(true) }} onKeyDown={keys} />
      <kbd aria-hidden="true">/</kbd>
      {open && (
        <ul id="find-list" role="listbox" aria-label="도구" className="scroll-x" onMouseDown={e => e.preventDefault()}>
          {hits.map(({ a, t }, i) => (
            <li key={t.id} id={`find-${i}`} role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={() => go(t.id)}>
              <i style={{ background: a.color, color: a.ink }}>{a.short}</i><b>{t.name}</b>
            </li>
          ))}
          {!hits.length && <li className="none">맞는 도구가 없어요. 다른 낱말로 찾아보세요.</li>}
        </ul>
      )}
    </div>
  )
}
