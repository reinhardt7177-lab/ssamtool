import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { SayLine, seeNote, type Say } from '../../components/Rail'
import { Tip, usePasteAll } from '../../components/Read'
import { bd } from '../../lib/bd'
import { useSaved } from '../../lib/saved'
import { apply, check, type Issue } from './rules'
import '../../ledger.css'
import '../../read.css'
import '../../board.css'

const SAMPLE = `1.관련: 교육과정부-1234(2026.10.28.)
2. 2026학년도 학교 안전교육 연수를 다음과 같이 실시하고자 합니다.
  가. 일시 : 2026년 11월 12일 오후 3시 30분
  나. 장소: 본교 시청각실
  라. 대상: 전 교직원 45명
  마. 강사 수당: 300,000원
3. 참석자는 익일까지 명단을 송부하여 주시기 바랍니다.

첨부 1. 연수 계획서 1부.
     2. 참석자 명단 1부. 끝`

const shown = (i: Issue) => (i.after === '' ? '빼기' : i.after!.trim() || '띄우기')
// 위에 쓰는 고침 글자가 옆 글자와 겹치지 않게, 원래 글자보다 길면 그만큼 자리를 벌린다
const wide = (s: string) => [...s].reduce((n, c) => n + (/[가-힣]/.test(c) ? 13.2 : ' .,'.includes(c) ? 3.9 : 8.6), 2)
const before = (p: HTMLElement, node: Node, at: number) => { const r = document.createRange(); r.selectNodeContents(p); r.setEnd(node, at); return r.toString().length }

// 한 줄 고치기. 쓰는 동안 화면 글자를 다시 그리지 않아 한글 조합이 깨지지 않는다
function Line({ value, at, onChange, onKey, onDone }: { value: string; at: number; onChange: (s: string) => void; onKey: (e: KeyboardEvent<HTMLElement>, at: number, len: number) => void; onDone: () => void }) {
  const el = useRef<HTMLParagraphElement>(null), init = useRef({ value, at })
  useLayoutEffect(() => {
    const p = el.current!
    p.textContent = init.current.value; p.focus()
    if (p.firstChild) getSelection()?.collapse(p.firstChild, Math.min(init.current.at, init.current.value.length))
  }, [])
  return <p ref={el} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} role="textbox" aria-label="공문 한 줄"
    onInput={e => onChange((e.currentTarget.textContent ?? '').replace(/\n/g, ''))} onBlur={onDone}
    onKeyDown={e => { const s = getSelection(), t = e.currentTarget; onKey(e, s?.isCollapsed && s.anchorNode ? before(t, s.anchorNode, s.anchorOffset) : -1, t.textContent?.length ?? 0) }} />
}

export function GongmunCheck() {
  const [text, setText] = useSaved('gongmun-check/text', SAMPLE)
  const [isSample, setIsSample] = useSaved('gongmun-check/isSample', true)
  const [hot, setHot] = useState<[number, number][]>([]) // 방금 고친 자리
  const [ed, setEd] = useState<{ n: number; at: number } | null>(null)
  const [copied, setCopied] = useState<string>()
  const [say, setSay] = useState<Say>('')
  const issues = useMemo(() => check(text), [text])
  const fixes = issues.filter(i => i.level === 'fix'), hints = issues.filter(i => i.level === 'suggest'), blue = hints.filter(i => i.after !== null)
  const lines = text.split('\n')

  const write = (t: string) => { setText(t); setHot([]); setIsSample(false) }
  const change = (next: string, msg: string, spots: [number, number][] = []) => {
    const was = { text, isSample }
    write(next); setHot(spots); setEd(null)
    setSay({ text: msg, undo: () => { setText(was.text); setIsSample(was.isSample); setHot([]); setEd(null) } })
  }
  const fix = (all: Issue[]) => {
    const list = all.filter(i => i.after !== null).sort((a, b) => a.start - b.start)
    if (!list.length) return setSay(all[0]?.message ?? '')
    let d = 0
    const spots = list.map((i): [number, number] => { const a = i.start + d; d += i.after!.length - i.before.length; return [a, a + i.after!.length] })
    change(apply(text, list), list.length > 1 ? `${list.length}군데를 고쳤어요.` : '고쳤어요.', spots)
  }
  const replace = (t: string) => { if (t.trim()) change(t.replace(/\r/g, '').trimEnd(), '본문을 바꿨어요.') }
  usePasteAll(t => {
    if (!ed) return replace(t)
    if (!/\n/.test(t.trim())) return false // 줄 안에 붙이는 짧은 글은 그대로 붙는다
    change([...lines.slice(0, ed.n + 1), ...t.replace(/\r/g, '').trimEnd().split('\n'), ...lines.slice(ed.n + 1)].join('\n'), '아래에 붙였어요.')
  })
  const pasteChip = async () => { try { replace(await navigator.clipboard.readText()) } catch { setSay('Ctrl+V를 누르면 붙여넣을 수 있어요.') } }
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(text) } catch { setSay('복사하지 못했어요. 글을 직접 골라 복사해 주세요.') } }

  const key = (n: number) => (e: KeyboardEvent<HTMLElement>, at: number, len: number) => {
    if (e.nativeEvent.isComposing) return
    const go = (m: number, c: number) => { e.preventDefault(); setEd({ n: m, at: c }) }
    const l = lines[n]
    if (e.key === 'Enter') { const c = at < 0 ? len : at; write([...lines.slice(0, n), l.slice(0, c), l.slice(c), ...lines.slice(n + 1)].join('\n')); go(n + 1, 0) }
    else if (e.key === 'Backspace' && at === 0 && n > 0) { write([...lines.slice(0, n - 1), lines[n - 1] + l, ...lines.slice(n + 1)].join('\n')); go(n - 1, lines[n - 1].length) }
    else if (e.key === 'ArrowUp' && n > 0) go(n - 1, Math.max(0, at)); else if (e.key === 'ArrowDown' && n < lines.length - 1) go(n + 1, Math.max(0, at))
    else if (e.key === 'Escape') setEd(null)
  }

  const plain = (a: number, b: number): ReactNode => {
    const h = hot.find(x => x[0] < b && x[1] > a)
    if (!h) return text.slice(a, b)
    const p = Math.max(a, h[0]), q = Math.min(b, h[1])
    return <>{text.slice(a, p)}<span className={bd('hitx')}>{text.slice(p, q)}</span>{q < b && plain(q, b)}</>
  }
  const starts = lines.map((_, n) => lines.slice(0, n).reduce((s, l) => s + l.length + 1, 0))
  const row = (n: number) => {
    const a = starts[n], b = a + lines[n].length, out: ReactNode[] = []
    let at = a
    issues.filter(i => i.start >= a && i.end <= b).forEach(i => {
      if (i.start < at) return
      out.push(<span key={at}>{plain(at, i.start)}</span>)
      const s = i.after === null ? null : shown(i)
      out.push(<span key={i.id} className={bd(`pr${i.level === 'fix' ? '' : ' s'}${s === null ? ' q' : ''}${i.before ? '' : ' ins'}${s && s.length > i.before.trim().length + 1 ? ' w' : ''}`)} style={{ '--w': `${wide(s ?? '')}px` } as React.CSSProperties}
        role="button" tabIndex={0} data-a={s ?? undefined} data-tip={`${i.rule}|${i.message}`} aria-label={`${i.before} ${i.message}${s === null ? '' : ' 고치기'}`}
        onClick={e => { e.stopPropagation(); fix([i]) }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); fix([i]) } }}>{i.before}</span>)
      at = i.end
    })
    return <>{out}{plain(at, b)}</>
  }
  const open = (n: number, p: HTMLElement) => {
    const s = getSelection()
    if (s && !s.isCollapsed) return // 글을 긁어 고르는 중
    setEd({ n, at: s?.anchorNode && p.contains(s.anchorNode) ? before(p, s.anchorNode, s.anchorOffset) : lines[n].length })
  }

  const groups = Object.values(issues.reduce<Record<string, Issue[]>>((g, i) => { (g[i.level + i.rule] ??= []).push(i); return g }, {}))
  const copyName = copied === undefined ? '본문 복사' : copied === text ? '복사했어요' : '바뀌었어요, 다시 복사'
  return (
    <div className="bench solo rd bd no-print">
      <section className="book">
        <div className="rd-top"><div className="bk-title">교정지</div>
          {text && <button className="cp" onClick={() => change('', '본문을 비웠어요.')}>비우기</button>}
          <button className="cp dash" onClick={pasteChip}>본문 붙여넣기</button></div>
        <p className="rd-say" aria-live="polite">{!text.trim() ? '공문 본문을 붙여넣어 주세요.' : fixes.length ? <>규칙에 어긋난 곳이 <mark>{fixes.length}군데</mark> 있어요.</> : hints.length ? `규칙은 다 맞아요. 바꾸면 좋은 말이 ${hints.length}개 있어요.` : '고칠 곳이 없어요. 이대로 올려도 돼요.'}</p>
        <div className={bd('gm-t')}>
          {lines.map((l, n) => ed?.n === n
            ? <Line key={`e${n}`} value={l} at={ed.at} onChange={s => write([...lines.slice(0, n), s, ...lines.slice(n + 1)].join('\n'))} onKey={key(n)} onDone={() => setEd(x => (x?.n === n ? null : x))} />
            : <p key={n} tabIndex={0} aria-label={`${n + 1}번째 줄 고치기`} onClick={e => open(n, e.currentTarget)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setEd({ n, at: l.length }) } }}>{row(n)}</p>)}
        </div>
        <p className="rd-foot">{isSample && <span className="rd-sample">예시 공문이에요. Ctrl+V로 실제 본문을 붙여넣으세요. </span>}빨간 펜은 규칙에 어긋난 곳, 파란 펜은 바꾸면 좋은 곳이에요. 줄을 누르면 글을 직접 고칠 수 있어요.</p>
      </section>

      <aside className="bx-rail">
        <div className="bx-note">
          {!text.trim() ? <><h2>본문을 기다려요</h2><p>날짜, 시간, 금액, 항목 기호, 붙임, "끝."을 살펴봐요.</p></>
            : !issues.length ? <><h2>고칠 곳 없음</h2><p>날짜, 시간, 금액, 항목 기호, 붙임, "끝."을 모두 살펴봤어요.</p></>
              : <>
                <h2>{fixes.length ? <>빨간 펜 <em>{fixes.length}</em></> : `파란 펜 ${hints.length}`}</h2>
                {fixes.length ? <button className={`fix ${bd('all')}`} onClick={() => fix(fixes)}>모두 고치기</button> : <p>빨간 펜은 모두 고쳤어요.</p>}
                <ol>{groups.map(g => <li key={g[0].level + g[0].rule}><i className={g[0].level === 'fix' ? '' : 'bd-b'}>{g.length}</i><button className="go" onClick={() => fix(g)}>{g[0].rule}<small>{g[0].message}</small></button></li>)}</ol>
              </>}
        </div>
        <div className="bx-out"><button className="main" disabled={!text.trim()} onClick={copy}>{copyName}</button>
          <button className={bd('wide')} onClick={() => (blue.length ? fix(blue) : setSay('파란 펜으로 고칠 곳이 없어요.'))}>파란 펜도 모두 고치기</button></div>
        <SayLine say={say} setSay={setSay} />
      </aside>
      <div className="bx-dock"><button className={`n${fixes.length ? '' : ' ok'}`} onClick={() => (fixes.length ? fix(fixes) : seeNote())}>{fixes.length ? `빨간 펜 ${fixes.length}개 고치기` : '모두 고침'}</button><button className="main" onClick={copy}>{copyName}</button></div>
      <Tip />
    </div>
  )
}
