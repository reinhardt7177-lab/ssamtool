import { useEffect, useRef, useState } from 'react'
import { S } from '../../components/docStyle'
import { SayLine, seeNote, useExport, type Say } from '../../components/Rail'
import { Edit } from '../../job/Edit'
import { bd } from '../../lib/bd'
import { still } from '../../lib/paper'
import { fmt, fromIso, iso } from '../fieldTrip/days'
import { fromOld, legsOf, workday, type Book, type Person } from './plan'
import '../../ledger.css'
import '../../read.css'
import '../../board.css'

const STORE = 'ssamtool.transfer.v2', OLD = 'ssamtool.transfer.v1'
const today = () => iso(new Date())
const md = (s: string) => fmt(s).replace(/^\d{4}\. /, '')
const gap = (d: string) => Math.round((fromIso(d).getTime() - fromIso(today()).getTime()) / 864e5)
const when = (d: string) => { const g = gap(d); return g === 0 ? '오늘' : g > 0 ? `${g}일 남음` : `${-g}일 지남` }
const nameOf = (p: Person) => p.name.trim() || '새 학생'

function load(): Book {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Book | null
    return v?.people?.length ? v : fromOld(JSON.parse(localStorage.getItem(OLD) ?? 'null'), today())
  } catch { return fromOld(null, today()) }
}

export function Transfer() {
  const [b, setB] = useState<Book>(load)
  const [cur, setCur] = useState(() => b.people[0].id)
  const [just, setJust] = useState('')
  const [say, setSay] = useState<Say>('')
  const out = useRef<HTMLDivElement>(null), page = useRef<HTMLElement>(null)
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(b)) } catch { /* 저장 못 해도 동작에는 문제 없음 */ } }, [b])

  const p = b.people.find(x => x.id === cur) ?? b.people[0]
  const upd = (id: number, patch: Partial<Person>) => setB(x => ({ ...x, people: x.people.map(q => (q.id === id ? { ...q, ...patch } : q)) }))
  const change = (next: Book, text: string, go = cur) => { const was = b, at = cur; setB(next); setCur(go); setSay({ text, undo: () => { setB(was); setCur(at) } }) }
  const legs = legsOf(p, b.who), now = legs.findIndex(l => l.tasks.some(t => !t.ok))
  const title = `${nameOf(p)} ${p.kind === 'in' ? '전입' : '전출'} 체크리스트`
  const { saveHwpx } = useExport(out, title, setSay)

  const add = () => {
    const id = Math.max(...b.people.map(x => x.id)) + 1
    change({ ...b, people: [...b.people, { id, name: '', kind: 'in', date: workday(today(), 5), done: {} }] }, '학생을 더했어요. 이름을 쓰세요.', id)
    setTimeout(() => page.current?.querySelector<HTMLElement>('[data-k=name]')?.focus(), 30)
  }
  const drop = () => {
    const rest = b.people.filter(x => x.id !== p.id)
    change({ ...b, people: rest.length ? rest : fromOld(null, today()).people }, `${nameOf(p)} 목록을 뺐어요.`, rest[0]?.id ?? 1)
  }
  const tick = (id: string) => { const ok = !p.done[id]; setJust(ok ? id : ''); upd(p.id, { done: { ...p.done, [id]: ok } }) }

  const todo = b.people.flatMap(x => legsOf(x, b.who).flatMap(l => l.tasks.filter(t => !t.ok).map(t => ({ ...t, p: x, date: l.date })))).sort((a, c) => a.date.localeCompare(c.date))
  const due = todo.filter(t => gap(t.date) <= 0), list = (due.length ? due : todo).slice(0, due.length ? 8 : 4)

  return (
    <>
      <div className="bench solo rd bd no-print">
        <section className={`book ${bd('tr')}`} ref={page} data-paper>
          <div className={bd('tr-k')}>{b.people.map(x => {
            const n = legsOf(x, b.who).flatMap(l => l.tasks).filter(t => !t.ok).length
            return <button key={x.id} aria-pressed={x.id === p.id} onClick={() => setCur(x.id)}>{nameOf(x)}<small>{x.kind === 'in' ? '전입' : '전출'} {n || '끝'}</small></button>
          })}<button onClick={add}>+ 학생</button></div>
          <p className={`rd-say ${bd('tr-s')}`}><Edit key={p.id} className="bx-e" dataKey="name" value={p.name} ask="이름" label="학생 이름" onChange={v => upd(p.id, { name: v })} /> 학생이 <input type="date" value={p.date} aria-label={p.kind === 'in' ? '오는 날' : '떠나는 날'} onChange={e => { if (e.target.value) { upd(p.id, { date: e.target.value }); setSay('할 일 날짜를 다시 놓았어요.') } }} />에 우리 반{p.kind === 'in' ? '으로' : '에서'}{' '}
            <button className={bd('kd')} title="누르면 전입과 전출이 바뀌어요" onClick={() => change({ ...b, people: b.people.map(x => (x.id === p.id ? { ...x, kind: x.kind === 'in' ? 'out' : 'in', done: {} } : x)) }, `${p.kind === 'in' ? '전출' : '전입'} 할 일로 바꿨어요.`)}>{p.kind === 'in' ? '와요 (전입)' : '떠나요 (전출)'}</button></p>
          {legs.map((l, i) => {
            const fin = l.tasks.every(t => t.ok)
            return <section key={i} className={bd(`leg${i === now ? ' cur' : ''}${fin ? ' fin' : ''}`)}>
              <div className={bd('when')}>{md(l.date)}<small>{l.label}{fin ? '' : `, ${when(l.date)}`}</small></div>
              <ul>{l.tasks.map(t => <li key={t.id} className={t.ok ? bd('ok') : ''}>
                <button className={bd(`ck${just === t.id ? ' just' : ''}`)} role="checkbox" aria-checked={t.ok} aria-label={t.text} onClick={() => tick(t.id)}>✓</button>
                <p onClick={() => tick(t.id)}>{t.text}</p>
                <Edit className="bx-e" value={t.by} ask="담당 쓰기" label={`${t.text} 담당`} onChange={v => setB(x => ({ ...x, who: { ...x.who, [t.text]: v } }))} /></li>)}</ul>
            </section>
          })}
          <p className="rd-foot">날짜는 수업일로 셌어요. 순서와 담당은 학교마다 달라요. 오른쪽 담당을 눌러 우리 학교에 맞게 고치면 다음 학생에도 그대로 나와요.</p>
          <button className="cp" onClick={drop}>{nameOf(p)} 목록 빼기</button>
        </section>

        <aside className="bx-rail">
          <div className="bx-note" aria-live="polite">
            {todo.length ? <><h2>{due.length ? <>오늘까지 <em>{due.length}</em></> : '다음 할 일'}</h2><p>{md(today())} 기준, 모든 학생의 일이에요.</p>
              <ol>{list.map((t, i) => <li key={`${t.p.id}${t.id}`}><i>{i + 1}</i><button className="go" onClick={() => { setCur(t.p.id); setTimeout(() => page.current?.querySelector(`.${bd('cur')}`)?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }), 30) }}>{t.text}<small>{nameOf(t.p)}, {md(t.date)}</small></button></li>)}</ol></>
              : <><h2>모두 끝났어요</h2><p>챙길 일이 남아 있지 않아요.</p></>}
          </div>
          <div className={`rd-who ${bd('school')}`}><h2>우리 학교 메모</h2><div className={bd('rule')}><textarea rows={4} aria-label="우리 학교 메모" value={b.memo} placeholder={'학적 담당: 교무실 ○○○ 선생님\n전입 서류는 행정실에서 먼저 받음'} onChange={e => setB(x => ({ ...x, memo: e.target.value }))} /></div></div>
          <div className="bx-out"><button className="main" onClick={() => print()}>체크리스트 인쇄</button><button onClick={saveHwpx}>한글로 저장</button><button onClick={add}>학생 더하기</button></div>
          <SayLine say={say} setSay={setSay} />
        </aside>
        <div className="bx-dock"><button className={`n${due.length ? '' : ' ok'}`} onClick={seeNote}>{due.length ? `오늘까지 ${due.length}개` : '급한 일 없음'}</button><button className="main" onClick={() => print()}>인쇄</button></div>
      </div>

      <div className="bx-print" ref={out} aria-hidden="true"><div style={S.doc}>
        <div style={S.title}>{title}</div>
        <div style={{ marginBottom: '6pt' }}>{p.kind === 'in' ? '전입일' : '전출일'}: {fmt(p.date)}</div>
        <table style={S.table}><tbody>
          <tr>{['확인', '날짜', '할 일', '담당'].map((h, i) => <th key={h} style={{ ...S.head, width: ['9%', '18%', '49%', '24%'][i] }}>{h}</th>)}</tr>
          {legs.flatMap(l => l.tasks.map(t => <tr key={t.id}><td style={{ ...S.cell, ...S.center }}>{t.ok ? '☑' : '☐'}</td><td style={{ ...S.cell, whiteSpace: 'nowrap' }}>{md(l.date)}</td><td style={S.cell}>{t.text}</td><td style={S.cell}>{t.by}</td></tr>))}
        </tbody></table>
        {b.memo.trim() && b.memo.split('\n').map((m, i) => <div key={i}>{m || '　'}</div>)}
      </div></div>
    </>
  )
}
