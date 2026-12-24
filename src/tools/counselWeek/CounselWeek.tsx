import { useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { S } from '../../components/docStyle'
import { safe, SayLine, useDrop, type Say } from '../../components/Rail'
import { isTable, readTable, usePasteAll } from '../../components/Read'
import { Edit } from '../../job/Edit'
import { bd } from '../../lib/bd'
import { downloadBlob } from '../../lib/files'
import { loadRoster } from '../../lib/roster'
import { useSaved } from '../../lib/saved'
import { fmt, fromIso, iso } from '../fieldTrip/days'
import { assign, hm, makeSlots, options } from './schedule'
import { dropWish, readWishes, setWish } from './wishes'
import '../../ledger.css'
import '../../read.css'
import '../../board.css'

const nextMonday = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7) + 14); return iso(d) }
const addDays = (s: string, n: number) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d) }
const short = (s: string) => fmt(s).replace(/^\d{4}\. /, '')

const SAMPLE_REQ = `김하늘\t월, 화\t15시 이후\t대면
이도윤\t아무 때나\t\t전화
박서연\t수\t14:30~15:30\t대면
최지호\t수\t14:30~15:30\t대면
정하은\t목, 금\t16시 이후\t대면
강민준\t월\t\t전화
조서아\t화\t15:00~16:00\t대면
윤시우\t금\t16시 이전\t대면
장예린\t수, 목\t\t대면
임도현\t수\t14:30~15:10\t대면`

export function CounselWeek() {
  const [start, setStart] = useSaved('counsel-week/start', nextMonday)
  const [end, setEnd] = useSaved('counsel-week/end', () => addDays(nextMonday(), 4))
  const [dayFrom, setDayFrom] = useSaved('counsel-week/dayFrom', '14:30')
  const [dayTo, setDayTo] = useSaved('counsel-week/dayTo', '17:00')
  const [len, setLen] = useSaved('counsel-week/len', 20)
  const [gap, setGap] = useSaved('counsel-week/gap', 0)
  const [text, setText] = useSaved('counsel-week/text', SAMPLE_REQ)
  const [isSample, setIsSample] = useSaved('counsel-week/isSample', true)
  const [fixed, setFixed] = useSaved<Record<string, string>>('counsel-week/fixed', {})
  const [block, setBlock] = useSaved<string[]>('counsel-week/block', []) // 상담할 수 없는 시간
  const [className, setClassName] = useSaved('counsel-week/className', '4학년 2반')
  const [sel, setSel] = useState('')
  const [add, setAdd] = useState('')
  const [say, setSay] = useState<Say>('')
  const roster = useMemo(loadRoster, [])

  const slots = useMemo(() => makeSlots(start, end, dayFrom, dayTo, Math.max(0, len), Math.max(0, gap), {}), [start, end, dayFrom, dayTo, len, gap])
  const dates = useMemo(() => [...new Set(slots.map(s => s.date))], [slots])
  const times = useMemo(() => [...new Set(slots.map(s => s.start))].sort((a, b) => a - b), [slots])
  const wishes = useMemo(() => readWishes(text, dates), [text, dates])
  const free = useMemo(() => slots.filter(s => !block.includes(s.id)), [slots, block])
  const plan = useMemo(() => assign(wishes.map(w => w.req), free, len, Object.fromEntries(Object.entries(fixed).filter(([n, id]) => wishes.some(w => w.name === n) && free.some(s => s.id === id)))), [wishes, free, len, fixed])
  const bySlot = useMemo(() => Object.fromEntries(Object.entries(plan).map(([n, id]) => [id, n])), [plan])
  const wishOf = (n: string) => wishes.find(w => w.name === n)!
  const can = (n: string) => options(wishOf(n).req, free, len)
  const outside = (n: string) => !!plan[n] && !can(n).some(s => s.id === plan[n])
  const out = wishes.filter(w => !plan[w.name]), odd = wishes.filter(w => outside(w.name))
  const cur = sel ? wishes.find(w => w.name === sel) : undefined
  const canNow = new Set(cur ? can(cur.name).map(s => s.id) : [])

  const at = (id: string) => { const s = slots.find(x => x.id === id)!; return `${short(s.date)} ${hm(s.start)}` }
  const msg = (n: string) => {
    const s = slots.find(x => x.id === plan[n])!, how = wishOf(n).req.method
    return `${n} 학부모님, 상담 일정은 ${short(s.date)} ${hm(s.start)}~${hm(s.start + len)} ${how} 상담으로 정해졌어요.${how === '전화' ? ' 이 시간에 담임 선생님이 전화드릴게요.' : ' 시간에 맞춰 교실로 와 주세요.'} 사정이 생기면 미리 알려 주세요.`
  }
  const inOrder = slots.map(s => bySlot[s.id]).filter(Boolean)

  // 되돌리기: 희망, 직접 옮긴 것, 막은 칸을 한꺼번에 되돌린다
  const change = (text_: string, next: { text?: string; fixed?: Record<string, string>; block?: string[] }) => {
    const was = { text, fixed, block, isSample }
    if (next.text !== undefined) { setText(next.text); setIsSample(false) }
    if (next.fixed) setFixed(next.fixed)
    if (next.block) setBlock(next.block)
    setSay({ text: text_, undo: () => { setText(was.text); setFixed(was.fixed); setBlock(was.block); setIsSample(was.isSample); setSel('') } })
  }
  const without = (n: string) => { const x = { ...fixed }; delete x[n]; return x }
  const move = (n: string, id: string) => {
    const who = bySlot[id], from = plan[n]
    setSel('')
    if (who === n) return
    const f = { ...fixed, [n]: id }
    if (who) { if (from) f[who] = from; else delete f[who] }
    change(who && from ? `${n} 가정과 ${who} 가정의 시간을 바꿨어요.` : `${n} 가정을 ${at(id)}에 넣었어요.`, { fixed: f, block: block.filter(b => b !== id) })
  }
  const toggle = (id: string) => { const on = !block.includes(id); change(`${at(id)}${on ? '을 막았어요.' : '을 다시 열었어요.'}`, { block: on ? [...block, id] : block.filter(b => b !== id) }) }
  const replaceAll = (t: string) => {
    const n = readWishes(t, dates).length
    if (!n) return setSay('이름을 찾지 못했어요. 한 줄에 한 가정씩 이름과 희망 시간을 넣어 주세요.')
    setSel(''); change(`${n}가정의 희망 시간을 넣었어요.`, { text: t.replace(/\r/g, '').trim(), fixed: {} })
  }
  usePasteAll(t => (isTable(t) ? replaceAll(t) : false))
  useDrop(fs => readTable(fs, replaceAll, setSay))
  const addOne = () => {
    const t = add.trim(), m = t.match(/^(\S+)\s*(.*)$/)
    if (!m || !readWishes(t, dates).length) return setSay('"김하늘 월, 화 15시 이후"처럼 이름부터 쓰세요.')
    change(`${m[1]} 가정을 더했어요.`, { text: `${isSample ? '' : `${text.trimEnd()}\n`}${m[1]}\t${m[2]}`.trim(), fixed: isSample ? {} : fixed }); setAdd('')
  }

  // 이름표 끌기. 6px 넘게 움직여야 끌기로 보고, 아니면 누른 것으로 본다. 손가락은 눌러서 옮긴다
  const dragged = useRef(false)
  const drop = useRef(move)
  useEffect(() => { drop.current = move })
  const grab = (e: React.PointerEvent) => {
    const n = (e.target as Element).closest<HTMLElement>('[data-f]')?.dataset.f
    dragged.current = false
    if (!n || e.button || e.pointerType === 'touch') return
    const x0 = e.clientX, y0 = e.clientY
    let ghost: HTMLElement | null = null, over: Element | null = null
    const mv = (m: PointerEvent) => {
      if (!ghost) {
        if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return
        dragged.current = true; setSel(n)
        ghost = document.createElement('div'); ghost.className = bd('fam ghost'); ghost.textContent = n; document.body.append(ghost)
      }
      ghost.style.left = `${m.clientX - 40}px`; ghost.style.top = `${m.clientY - 26}px`
      const c = document.elementFromPoint(m.clientX, m.clientY)?.closest('[data-c]') ?? null
      if (c !== over) { over?.classList.remove(bd('over')); c?.classList.add(bd('over')); over = c }
    }
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
      over?.classList.remove(bd('over'))
      if (!ghost) return
      ghost.remove()
      if (over) drop.current(n, (over as HTMLElement).dataset.c!); else setSel('')
      setTimeout(() => { dragged.current = false })
    }
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up)
  }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel('') }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])
  const tap = (n: string, inCell: boolean) => { if (dragged.current) return; if (sel && sel !== n && inCell) return move(sel, plan[n]); setSel(sel === n ? '' : n) }
  const fam = (n: string, inCell: boolean) => <button key={n} data-f={n} className={bd(`fam${wishOf(n).req.method === '전화' ? ' tel' : ''}${sel === n ? ' sel' : ''}${fixed[n] ? ' hand' : ''}${outside(n) ? ' out' : ''}`)} aria-pressed={sel === n} onClick={() => tap(n, inCell)}>{n}<small>{wishOf(n).req.method}</small></button>

  const copy = async (t: string, done: string) => { try { await navigator.clipboard.writeText(t); setSay(done) } catch { setSay('복사하지 못했어요.') } }
  const copyAll = () => copy(inOrder.map(msg).join('\n\n'), `${inOrder.length}가정 문구를 복사했어요.`)
  const saveXlsx = () => {
    const rows = [['시간', ...dates.map(short)], ...times.map(t => [`${hm(t)}~${hm(t + len)}`, ...dates.map(d => { const n = bySlot[`${d} ${t}`]; return n ? `${n} (${wishOf(n).req.method})` : block.includes(`${d} ${t}`) ? '상담 안 됨' : '' })])]
    const ws = XLSX.utils.aoa_to_sheet(rows), wb = XLSX.utils.book_new()
    ws['!cols'] = [{ wch: 13 }, ...dates.map(() => ({ wch: 16 }))]
    XLSX.utils.book_append_sheet(wb, ws, '상담 배정표')
    downloadBlob(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer]), `${safe(className)} 상담주간 배정표.xlsx`)
    setSay('엑셀로 저장했어요.')
  }
  const auto = () => { setSel(''); change('처음부터 다시 배정했어요.', { fixed: {} }) }
  const num = (v: string) => Number(v.replace(/\D/g, ''))

  return (
    <>
      <div className={`bench solo rd bd no-print ${bd('counsel')}`} onPointerDown={grab}>
        <section className={`book ${bd('cw')}`}>
          <div className={bd('cw-set')}><Edit className="bx-e" value={className} ask="학급" label="학급" onChange={setClassName} /> 상담은 <input type="date" aria-label="시작하는 날" value={start} onChange={e => e.target.value && setStart(e.target.value)} />부터 <input type="date" aria-label="끝나는 날" min={start} value={end} onChange={e => e.target.value && setEnd(e.target.value)} />까지, 하루 <input type="time" aria-label="하루 시작" value={dayFrom} onChange={e => e.target.value && setDayFrom(e.target.value)} />에서 <input type="time" aria-label="하루 끝" value={dayTo} onChange={e => e.target.value && setDayTo(e.target.value)} />, 한 가정에 <input inputMode="numeric" aria-label="한 가정에 몇 분" className={bd('num')} value={len || ''} onChange={e => setLen(num(e.target.value))} />분, 사이에 <input inputMode="numeric" aria-label="쉬는 시간 몇 분" className={bd('num')} value={gap} onChange={e => setGap(num(e.target.value))} />분 쉬어요.</div>
          <p className="rd-say" aria-live="polite">{!slots.length ? '날짜와 시간을 정하면 시간표가 나와요.' : cur ? `${cur.name} 가정이 고른 시간은 노란 칸이에요. 옮길 칸을 누르세요.` : out.length ? <><mark>{out.length}가정</mark>이 들어갈 시간이 없어요.</> : odd.length ? `${wishes.length}가정을 모두 넣었어요. ${odd.map(w => w.name).join(', ')} 가정은 희망 밖 시간이에요.` : `${wishes.length}가정이 모두 희망한 시간에 들어갔어요.`}</p>
          <div className={bd('cw-off')}>{slots.length > 0 && out.length > 0 && <><b>자리를 못 찾은 가정</b>{out.map(w => fam(w.name, false))}</>}</div>
          {slots.length > 0 && <div className={`${bd('cw-w')} scroll-x`}><table className={bd('cw-t')} style={{ '--cols': dates.length } as React.CSSProperties}>
            <thead><tr><th />{dates.map(d => <th key={d}>{short(d)}</th>)}</tr></thead>
            <tbody>{times.map(t => <tr key={t}><th>{hm(t)}</th>{dates.map(d => {
              const id = `${d} ${t}`, n = bySlot[id], shut = block.includes(id), ok = canNow.has(id)
              return <td key={d} data-c={id}>{n ? fam(n, true) : <button className={bd(`slot${shut ? ' block' : ok ? ' can' : ''}`)} aria-label={`${short(d)} ${hm(t)} ${shut ? '막은 시간' : '빈칸'}`} onClick={() => (cur ? move(cur.name, id) : toggle(id))}>{shut ? '안 됨' : ok ? '가능' : cur ? '희망 밖' : '막기'}</button>}</td>
            })}</tr>)}</tbody></table></div>}
          <p className="rd-foot">{isSample && <span className="rd-sample">예시 가정이에요. 이름과 희망 시간을 엑셀에서 복사해 아무 데나 붙여넣으면 바뀌어요. </span>}빈칸을 누르면 상담할 수 없는 시간으로 막아요. 막은 칸을 다시 누르면 풀려요. 주말과 공휴일은 빼 두었어요.</p>
        </section>

        <aside className="bx-rail">
          <div className={`rd-who ${bd('one')}`}>
            {cur ? <>
              <button className={bd('back')} onClick={() => setSel('')}>← 모든 가정</button>
              <h2 style={{ marginTop: 8 }}>{cur.name}<small>{plan[cur.name] ? at(plan[cur.name]) : '자리 없음'}</small></h2>
              <label>희망 시간<input key={cur.name + cur.wish} defaultValue={cur.wish} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur() }} onBlur={e => { const v = e.target.value.trim(); if (v !== cur.wish) change(`${cur.name} 가정의 희망을 고쳤어요.`, { text: setWish(text, cur, v), fixed: without(cur.name) }) }} /></label>
              <p>고를 수 있는 칸 {canNow.size}개. "수, 목 15시 이후 전화"처럼 쓰세요.</p>
              {plan[cur.name] && <p className={bd('memo')}>{msg(cur.name)}</p>}
              <div className={bd('two')}>{plan[cur.name] && <button onClick={() => copy(msg(cur.name), `${cur.name} 가정 문구를 복사했어요.`)}>문구 복사</button>}
                {fixed[cur.name] && <button onClick={() => { setFixed(without(cur.name)); setSay('자동 배정으로 돌렸어요.') }}>고정 풀기</button>}
                <button onClick={() => { setSel(''); change(`${cur.name} 가정을 뺐어요.`, { text: dropWish(text, cur), fixed: without(cur.name) }) }}>가정 빼기</button></div></>
              : <><h2>희망 시간<small>{wishes.length}가정</small></h2>
                <ul className={bd('wl')}>{wishes.map(w => <li key={w.name}><button data-w={w.name} onClick={() => setSel(w.name)}>{w.name}<span>{w.wish || '아무 때나'}</span></button></li>)}</ul>
                <label>가정 더하기<input value={add} placeholder="김하늘 월, 화 15시 이후" onChange={e => setAdd(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) addOne() }} /></label>
                {roster.length > 0 && <div className={bd('two')} style={{ marginTop: 10, gridTemplateColumns: '1fr' }}><button onClick={() => replaceAll(roster.map(x => `${x.name}\t`).join('\n'))}>우리 반 {roster.length}명으로 채우기</button></div>}</>}
          </div>
          <div className="bx-out"><button className="main" disabled={!inOrder.length} onClick={copyAll}>안내 문구 모두 복사</button><button onClick={() => print()}>배정표 인쇄</button><button onClick={saveXlsx}>엑셀로 저장</button><button className={bd('wide')} disabled={!Object.keys(fixed).length} onClick={auto}>옮긴 것 풀고 다시 배정</button></div>
          <SayLine say={say} setSay={setSay} />
        </aside>
        <div className="bx-dock"><button onClick={saveXlsx}>엑셀</button><button onClick={() => print()}>인쇄</button><button className="main" disabled={!inOrder.length} onClick={copyAll}>안내 문구 복사</button></div>
      </div>

      <div className="bx-print" aria-hidden="true"><div style={S.doc}>
        <div style={S.title}>{className} 상담 배정표</div>
        <table style={S.table}><tbody>
          <tr><th style={{ ...S.head, width: '14%' }}>시간</th>{dates.map(d => <th key={d} style={S.head}>{short(d)}</th>)}</tr>
          {times.map(t => <tr key={t}><th style={S.head}>{hm(t)}</th>{dates.map(d => { const n = bySlot[`${d} ${t}`]; return <td key={d} style={{ ...S.cell, ...S.center }}>{n ? <><b>{n}</b><br />{wishOf(n).req.method}</> : block.includes(`${d} ${t}`) ? '―' : ''}</td> })}</tr>)}
        </tbody></table>
        {out.length > 0 && <div>시간을 정하지 못한 가정: {out.map(w => w.name).join(', ')}</div>}
      </div></div>
    </>
  )
}
