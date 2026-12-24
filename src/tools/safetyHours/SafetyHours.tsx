import { useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { S } from '../../components/docStyle'
import { PickFiles, safe, SayLine, seeNote, useDrop, useExport, type Say } from '../../components/Rail'
import { readTable, TABLES, Tip, usePaste } from '../../components/Read'
import { Edit } from '../../job/Edit'
import { downloadBlob } from '../../lib/files'
import { still } from '../../lib/paper'
import { AREAS, nextId, SAMPLE, VIA, type Record as Rec } from './areas'
import { readRecords } from './read'
import '../../ledger.css'
import '../../read.css'

const STORE = 'ssamtool.safety.v1'
interface Saved { records: Rec[]; targets: { [id: string]: number }; className: string }
type Draft = Omit<Rec, 'id'> & { id: number } // id가 0이면 새 기록

const IDEAS: { [id: string]: string[] } = {
  life: ['학교 시설물 바르게 쓰기', '놀이 안전', '식품 안전'], traffic: ['안전한 등하굣길', '자전거 안전', '대중교통 안전'], violence: ['학교폭력 예방', '아동학대·유괴 예방', '내 몸 지키기'],
  drug: ['스마트폰 바르게 쓰기', '흡연·음주 예방', '약 바르게 먹기'], disaster: ['화재 대피 훈련', '지진 대피 훈련', '태풍과 미세먼지'], job: ['일터의 안전', '안전 표지 알아보기'], firstaid: ['심폐소생술 실습', '상처 돌보기'],
}

function load(): { s: Saved; sample: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (v) return { s: v, sample: false }
  } catch { /* 처음이면 예시로 시작 */ }
  return { s: { records: SAMPLE, targets: Object.fromEntries(AREAS.map(a => [a.id, a.target])), className: '4학년 2반' }, sample: true }
}
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
const md = (s: string) => s.slice(5).split('-').map(Number).join('. ') + '.'
const byDate = (a: Rec, b: Rec) => a.date.localeCompare(b.date)
const nice = (n: number) => Math.round(n * 10) / 10

export function SafetyHours() {
  const init = useMemo(load, [])
  const [s, setS] = useState<Saved>(init.s)
  const [isSample, setIsSample] = useState(init.sample)
  const [ed, setEd] = useState<Draft | null>(null)
  const [just, setJust] = useState(0)
  const [say, setSay] = useState<Say>('')
  const out = useRef<HTMLDivElement>(null), form = useRef<HTMLDivElement>(null), topic = useRef<HTMLInputElement>(null)
  const title = `${s.className} 안전교육 시수`
  const { saveHwpx } = useExport(out, title, setSay)

  useEffect(() => { if (!isSample) try { localStorage.setItem(STORE, JSON.stringify(s)) } catch { /* 저장 못 해도 동작에는 문제 없음 */ } }, [s, isSample])
  // 예시를 보다가 목표·학급만 고쳐도 예시 기록은 버린다 (안 그러면 예시가 실제 시수에 섞여 저장된다)
  const upd = (patch: Partial<Saved>) => { setS(p => ({ ...p, records: isSample ? [] : p.records, ...patch })); setIsSample(false) }
  const mine = isSample ? [] : s.records
  const change = (records: Rec[], text: string) => {
    const was = { s, isSample }
    upd({ records: [...records].sort(byDate) }); setEd(null)
    setSay({ text: isSample ? `${text} 예시 기록은 지웠어요.` : text, undo: () => { if (was.isSample) localStorage.removeItem(STORE); setS(was.s); setIsSample(was.isSample); setEd(null) } })
  }

  const target = (id: string) => s.targets[id] ?? 0
  const done = Object.fromEntries(AREAS.map(a => [a.id, nice(s.records.filter(r => r.area === a.id).reduce((n, r) => n + r.hours, 0))]))
  const A = AREAS.reduce((n, a) => n + target(a.id), 0), D = nice(AREAS.reduce((n, a) => n + done[a.id], 0))
  const need = AREAS.map(a => ({ ...a, n: nice(target(a.id) - done[a.id]) })).filter(a => a.n > 0).sort((a, b) => b.n - a.n), left = nice(need.reduce((n, a) => n + a.n, 0))

  const openForm = (d: Draft) => { setEd(d); setSay('') }
  const key = ed ? `${ed.id}|${ed.area}` : ''
  useEffect(() => {
    if (!key) return
    topic.current?.focus({ preventScroll: true })
    const b = form.current!.getBoundingClientRect()
    if (b.bottom > innerHeight - 80 || b.top < 90) form.current!.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' })
  }, [key])
  const add = (area: string) => openForm({ id: 0, area, topic: '', date: today(), hours: 1, via: VIA[2] })
  const commit = () => {
    if (!ed!.topic.trim()) { topic.current?.focus(); return setSay('주제를 써 주세요.') }
    if (!ed!.date) return setSay('날짜를 골라 주세요.')
    const r: Rec = { ...ed!, topic: ed!.topic.trim(), id: ed!.id || nextId() }
    setJust(r.id)
    change([...mine.filter(x => x.id !== r.id), r], ed!.id ? '기록을 고쳤어요.' : `${AREAS.find(a => a.id === r.area)!.name} ${r.hours}차시를 채웠어요.`)
  }

  const read = (t: string) => {
    const { got, skipped } = readRecords(t)
    if (!got.length) return setSay('날짜와 영역(생활·교통·폭력·약물·재난·직업·응급)을 찾지 못했어요. 날짜는 연도까지 있어야 해요.')
    change([...mine, ...got.map(g => ({ ...g, id: nextId() }))], `${got.length}건을 넣었어요.${skipped ? ` 날짜나 영역이 없는 ${skipped}줄은 뺐어요.` : ''}`)
  }
  const files = (fs: File[]) => readTable(fs, read, setSay)
  usePaste(read); useDrop(files)

  const saveXlsx = () => {
    const total = [['영역', '목표 시수', '실시 시수', '차이'], ...AREAS.map(a => [a.name, target(a.id), done[a.id], nice(done[a.id] - target(a.id))]), ['합계', A, D, nice(D - A)]]
    const list = [['날짜', '영역', '주제', '시수', '운영 방법'], ...s.records.map(r => [r.date, AREAS.find(a => a.id === r.area)?.name ?? '', r.topic, r.hours, r.via])]
    const wb = XLSX.utils.book_new(), w1 = XLSX.utils.aoa_to_sheet(total), w2 = XLSX.utils.aoa_to_sheet(list)
    w1['!cols'] = [{ wch: 22 }, { wch: 10 }, { wch: 10 }, { wch: 8 }]; w2['!cols'] = [{ wch: 12 }, { wch: 22 }, { wch: 30 }, { wch: 6 }, { wch: 18 }]
    XLSX.utils.book_append_sheet(wb, w1, '영역별 시수'); XLSX.utils.book_append_sheet(wb, w2, '실시 기록')
    downloadBlob(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer]), `${safe(title)}.xlsx`)
    setSay('엑셀로 저장했어요.')
  }

  const formBox = ed && (
    <div className="rd-fm" ref={form} onKeyDown={e => { if (e.key === 'Escape') setEd(null) }}>
      <div className="rd-ln"><label className="rd-g">주제<input ref={topic} value={ed.topic} placeholder="무엇을 가르쳤나요" onChange={e => setEd({ ...ed, topic: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) commit() }} /></label>
        <label>날짜<input type="date" value={ed.date} onChange={e => setEd({ ...ed, date: e.target.value })} /></label></div>
      <div className="rd-ideas">{IDEAS[ed.area].map(x => <button key={x} onClick={() => { setEd({ ...ed, topic: x }); topic.current?.focus({ preventScroll: true }) }}>{x}</button>)}</div>
      <div className="rd-ln"><div className="rd-lb">차시<span className="rd-hours">{[...new Set([1, 2, 3, 4, ed.hours])].map(h => <button key={h} aria-pressed={ed.hours === h} onClick={() => setEd({ ...ed, hours: h })}>{h}</button>)}</span></div>
        <label className="rd-g">운영 방법<select value={ed.via} onChange={e => setEd({ ...ed, via: e.target.value })}>{VIA.map(v => <option key={v}>{v}</option>)}</select></label></div>
      <div className="rd-ln"><button className="rd-go" onClick={commit}>{ed.id ? '고치기' : '채우기'}</button>
        {ed.id > 0 && !isSample && <button className="rd-no" onClick={() => change(mine.filter(r => r.id !== ed.id), '기록을 뺐어요.')}>기록 빼기</button>}
        <button className="rd-no" onClick={() => setEd(null)}>닫기</button></div>
    </div>
  )

  return (
    <>
      <div className="bench solo rd no-print">
        <section className="book">
          <div className="rd-top"><div className="bk-title"><Edit className="bx-e" value={s.className} ask="학급" label="학급" onChange={v => upd({ className: v })} /> 안전교육 시수</div><PickFiles className="cp dash" accept={TABLES} multiple={false} onFiles={files}>엑셀 넣기</PickFiles></div>
          <div className="rd-sf-top"><strong>{D}</strong><span>/ {A}차시</span><p>{left ? `빈칸 ${left}차시를 채우면 끝나요.` : '모든 영역을 채웠어요.'}</p></div>
          <div className="rd-sf">
            {AREAS.map(a => (
              <div key={a.id} className={`rd-sf-row${!done[a.id] && target(a.id) ? ' rd-zero' : ''}`}>
                <b>{a.name}</b>
                <div className="rd-sq">
                  {s.records.filter(r => r.area === a.id).map(r => {
                    const w = Math.min(6, Math.max(1, Math.ceil(r.hours)))
                    return <button key={r.id} className={`rd-dn${ed?.id === r.id ? ' rd-sel' : ''}${just === r.id ? ' rd-just' : ''}${w === 1 ? ' rd-one' : ''}`} style={{ gridColumn: `span ${w}` }} data-tip={`${r.topic}|${md(r.date)} ${r.hours}차시, ${r.via}`}
                      aria-label={`${md(r.date)} ${r.topic} ${r.hours}차시 고치기`} onClick={() => openForm({ ...r })}><span>{md(r.date)}</span><small>{r.topic}</small></button>
                  })}
                  {Array.from({ length: Math.max(0, Math.ceil(target(a.id) - done[a.id])) }, (_, i) => <button key={`e${i}`} className={`rd-em${ed && !ed.id && ed.area === a.id && i < ed.hours ? ' rd-sel' : ''}`} aria-label={`${a.name} 빈칸에 기록 넣기`} onClick={() => add(a.id)}>+</button>)}
                </div>
                <span className="rd-ct">{done[a.id]} <small>/ <Edit className="bx-e" value={String(target(a.id))} ask="0" label={`${a.name} 목표 차시`} onChange={v => upd({ targets: { ...s.targets, [a.id]: Math.min(99, Number(v.replace(/\D/g, '')) || 0) } })} /></small></span>
                {ed?.area === a.id && formBox}
              </div>
            ))}
          </div>
          <p className="rd-foot">{isSample && <span className="rd-sample">예시 기록이에요. 첫 기록을 넣으면 지워져요. </span>}한 칸이 1차시예요. 목표 차시는 학교 안전교육 계획에 맞게 숫자를 눌러 고치세요. 엑셀에서 복사한 기록은 아무 데나 붙여넣으면 들어가요.</p>
        </section>

        <aside className="bx-rail">
          <div className="bx-note" aria-live="polite">
            {need.length ? <><h2>남은 칸 <em>{left}차시</em></h2><p>누르면 그 영역의 빈칸이 열려요.</p><ol>{need.map((a, i) => <li key={a.id}><i>{i + 1}</i><button className="go" onClick={() => add(a.id)}>{a.name} {a.n}차시{done[a.id] ? '' : ' (기록 없음)'}</button></li>)}</ol></>
              : <><h2>모두 채웠어요</h2><p>이제 저장해서 제출하세요.</p></>}
          </div>
          <div className="bx-out"><button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button><button onClick={saveHwpx}>한글로 저장</button><button onClick={saveXlsx}>엑셀로 저장</button></div>
          <SayLine say={say} setSay={setSay} />
        </aside>
        <div className="bx-dock"><button className={`n${left ? '' : ' ok'}`} onClick={seeNote}>{left ? `남은 칸 ${left}` : '모두 채움'}</button><button onClick={saveXlsx}>엑셀</button><button className="main" onClick={() => print()}>인쇄 · PDF</button></div>
        <Tip />
      </div>

      <div className="bx-print" ref={out} aria-hidden="true"><div style={S.doc}>
        <div style={S.title}>{title}</div>
        <table style={S.table}><tbody>
          <tr>{['영역', '목표 차시', '실시 차시', '남은 차시'].map(h => <th key={h} style={S.head}>{h}</th>)}</tr>
          {AREAS.map(a => <tr key={a.id}><td style={S.cell}>{a.name}</td>{[target(a.id), done[a.id], Math.max(0, nice(target(a.id) - done[a.id]))].map((n, i) => <td key={i} style={{ ...S.cell, ...S.center }}>{n}</td>)}</tr>)}
          <tr><th style={S.head}>합계</th>{[A, D, left].map((n, i) => <td key={i} style={{ ...S.cell, ...S.center, fontWeight: 700 }}>{n}</td>)}</tr>
        </tbody></table>
        <table style={S.table}><tbody>
          <tr>{['날짜', '영역', '주제', '차시', '운영 방법'].map(h => <th key={h} style={S.head}>{h}</th>)}</tr>
          {s.records.map(r => <tr key={r.id}><td style={{ ...S.cell, whiteSpace: 'nowrap' }}>{r.date.split('-').map(Number).join('. ')}.</td><td style={S.cell}>{AREAS.find(a => a.id === r.area)?.name}</td><td style={S.cell}>{r.topic}</td><td style={{ ...S.cell, ...S.center }}>{r.hours}</td><td style={S.cell}>{r.via}</td></tr>)}
        </tbody></table>
      </div></div>
    </>
  )
}
