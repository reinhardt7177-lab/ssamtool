import { useMemo, useRef, useState, type CSSProperties } from 'react'
import * as XLSX from 'xlsx'
import { S } from '../../components/docStyle'
import { PenNote, penToDock, PickFiles, SayLine, seeNote, Tape, useDrop, useExport, type Pen, type Say } from '../../components/Rail'
import { readTable, TABLES, Tip, usePaste } from '../../components/Read'
import { josa } from '../../job/model'
import { downloadBlob } from '../../lib/files'
import { goTo } from '../../lib/paper'
import { useSaved } from '../../lib/saved'
import { won } from '../pumui/items'
import { isLate, rate, readBudget, yearPace, type Row } from './pace'
import '../../desk.css'
import '../../ledger.css'
import '../../read.css'

const SAMPLE = '세부사업\t예산액\t집행액\n학년 교육과정 운영\t3,000,000\t2,450,000\n현장체험학습\t5,600,000\t5,600,000\n도서 구입\t1,200,000\t310,000\n학급 운영비\t2,400,000\t1,980,000\n방과후 학교\t4,000,000\t3,120,000'
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
const digits = (s: string) => Number(s.replace(/\D/g, '')) || 0
const short = (n: number) => (n >= 1e4 ? `${won(Math.round(n / 1e4))}만 원` : `${won(Math.round(n))}원`)
const SORTS = [['late', '늦은 순'], ['left', '잔액 많은 순'], ['file', '원래 순']] as const

export function Budget() {
  const [text, setText] = useSaved('budget/text', SAMPLE)
  const [isSample, setIsSample] = useSaved('budget/isSample', true)
  const [plans, setPlans] = useSaved<Record<string, number>>('budget/plans', {})
  const [gap, setGap] = useSaved('budget/gap', 10)
  const [day, setDay] = useState(today)
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>('late')
  const [asNum, setAsNum] = useState(false)
  const [open, setOpen] = useState('')
  const [okay, setOkay] = useState<string[]>([])
  const [say, setSay] = useState<Say>('')
  const out = useRef<HTMLDivElement>(null)

  const rows = useMemo(() => readBudget(text), [text])
  const pace = yearPace(day), title = `${pace.year}학년도 예산 집행 현황`
  const { saveHwpx } = useExport(out, title, setSay)
  const plan = (r: Row) => plans[r.name] ?? 0
  const B = rows.reduce((s, r) => s + r.budget, 0), U = rows.reduce((s, r) => s + r.spent, 0), P = rows.reduce((s, r) => s + plan(r), 0)
  const all = B ? (U / B) * 100 : 0
  const list = sort === 'file' ? rows : [...rows].sort((a, b) => (sort === 'late' ? rate(a) - rate(b) : b.budget - b.spent - a.budget + a.spent))
  const over = rows.filter(r => r.spent > r.budget)
  const late = rows.filter(r => isLate(r, plan(r), pace.at, gap) && !okay.includes(r.name)).sort((a, b) => rate(a) - rate(b))

  const load = (t: string) => {
    const got = readBudget(t)
    if (!got.length) return setSay('예산액과 집행액 열을 찾지 못했어요. 열 이름 줄까지 함께 넣어 주세요.')
    const was = { text, isSample, plans }
    setText(t); setIsSample(false); setPlans({}); setOkay([]); setOpen('')
    setSay({ text: `${got.length}개 사업을 읽었어요.`, undo: () => { setText(was.text); setIsSample(was.isSample); setPlans(was.plans) } })
  }
  const files = (fs: File[]) => readTable(fs, load, setSay)
  usePaste(load); useDrop(files)

  const go = (r: Row) => { setAsNum(false); setOpen(r.name); setTimeout(() => goTo('plan')) }
  const pens: Pen[] = [
    ...over.map(r => ({ key: `o${r.name}`, text: `${r.name}, 예산보다 ${won(r.spent - r.budget)}원 더 썼어요`, go: () => go(r) })),
    ...late.map(r => ({ key: r.name, text: `${r.name}, ${short(r.budget - r.spent)} 남음`, go: () => go(r), keep: { run: () => { setOkay(o => [...o, r.name]); setSay({ text: `${r.name} 표시를 지웠어요.`, undo: () => setOkay(o => o.filter(x => x !== r.name)) }) } } })),
  ]
  const names = late.slice(0, 2).map(r => r.name).join(', ') + (late.length > 2 ? ` 외 ${late.length - 2}개` : '')
  const lead = `한 해의 ${Math.round(pace.at)}%가 지났고, 예산은 ${Math.round(all)}%를 썼어요.`

  const saveXlsx = () => {
    const aoa = [['사업', '예산액', '집행액', '잔액', '집행률(%)', ...(P ? ['앞으로 쓸 돈', '쓰고 나면'] : [])],
      ...rows.map(r => [r.name, r.budget, r.spent, r.budget - r.spent, Math.round(rate(r) * 10) / 10, ...(P ? [plan(r), r.budget - r.spent - plan(r)] : [])]),
      ['합계', B, U, B - U, Math.round(all * 10) / 10, ...(P ? [P, B - U - P] : [])]]
    const ws = XLSX.utils.aoa_to_sheet(aoa), wb = XLSX.utils.book_new()
    ws['!cols'] = [{ wch: 28 }, ...Array(6).fill({ wch: 13 })]
    XLSX.utils.book_append_sheet(wb, ws, '집행 현황')
    downloadBlob(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer]), '예산_집행_현황.xlsx')
    setSay('엑셀로 저장했어요.')
  }

  const hint = (r: Row) => {
    const rest = r.budget - r.spent, p = plan(r)
    if (rest < 0) return `예산보다 ${won(-rest)}원 더 썼어요.`
    if (p > rest) return `잔액보다 ${won(p - rest)}원 많아요.`
    if (p) return `쓰고 나면 ${won(rest - p)}원이 남아요.`
    return rest ? `2월 말까지 ${pace.left}일 남았어요. 한 달에 약 ${short(rest / Math.max(1, pace.left / 30.4))}씩 쓰면 돼요.` : '모두 썼어요.'
  }

  return (
    <>
      <div className="bench solo rd no-print">
        <section className="book">
          <div className="rd-top"><div className="bk-title">{title}</div>
            <label className="rd-asof">기준일 <input type="date" value={day} onChange={e => { if (/^20\d\d-/.test(e.target.value)) setDay(e.target.value) }} /></label>
            <PickFiles className="cp dash" accept={TABLES} multiple={false} onFiles={files}>엑셀 넣기</PickFiles></div>
          <p className="rd-say" aria-live="polite">{lead}<br />{late.length ? <><mark>{names}</mark>{josa(names, '은', '는')} 늦어요.</> : '늦은 사업은 없어요.'}</p>
          <div className="rd-segs">
            {SORTS.map(([k, n]) => <button key={k} aria-pressed={sort === k} onClick={() => setSort(k)}>{n}</button>)}
            <button className="rd-r" onClick={() => setAsNum(v => !v)}>{asNum ? '막대로 보기' : '숫자로 보기'}</button>
          </div>
          {asNum ? (
            <table className="rd-nums">
              <thead><tr><th>사업</th><th>예산액</th><th>집행액</th><th>잔액</th><th>집행률</th></tr></thead>
              <tbody>{list.map(r => <tr key={r.name}><td>{r.name}</td><td>{won(r.budget)}</td><td>{won(r.spent)}</td><td>{won(r.budget - r.spent)}</td><td>{rate(r).toFixed(1)}%</td></tr>)}
                <tr><td>합계</td><td>{won(B)}</td><td>{won(U)}</td><td>{won(B - U)}</td><td>{all.toFixed(1)}%</td></tr></tbody>
            </table>
          ) : (
            <div className="rd-ru" style={{ '--at': `${pace.at}%` } as CSSProperties}>
              <div className="rd-now"><span>{day === today() ? '오늘' : '기준일'} {Math.round(pace.at)}%</span></div>
              <div className="rd-ru-head"><span>사업</span><div className="rd-ticks">{[0, 25, 50, 75, 100].map(x => <i key={x} style={{ left: `${x}%` }}>{x}</i>)}</div><span className="rd-r">집행률</span><span className="rd-r">잔액(원)</span></div>
              {list.map(r => {
                const p = Math.min(100, rate(r)), w = r.budget ? Math.min(100 - p, (plan(r) / r.budget) * 100) : 0, on = open === r.name
                return (
                  <div key={r.name}>
                    <button className={`rd-ru-row${late.includes(r) || r.spent > r.budget ? ' rd-late' : ''}`} aria-expanded={on} data-tip={`${r.name}|${won(r.budget)}원 가운데 ${won(r.spent)}원 씀`} onClick={() => setOpen(on ? '' : r.name)}>
                      <b>{r.name}</b><span className="rd-trk"><i style={{ width: `${p}%` }} /><u style={{ left: `${p}%`, width: `${w}%` }} /></span>
                      <span className="rd-rate rd-r">{Math.round(rate(r))}%</span><span className="rd-r">{won(r.budget - r.spent)}</span>
                    </button>
                    {on && (
                      <div className="rd-more">
                        <dl><dt>예산액</dt><dd>{won(r.budget)}</dd></dl><dl><dt>집행액</dt><dd>{won(r.spent)}</dd></dl><dl><dt>잔액</dt><dd>{won(r.budget - r.spent)}</dd></dl>
                        <div className="rd-plan"><label htmlFor="rd-plan">앞으로 쓸 돈</label>
                          <input id="rd-plan" data-k="plan" inputMode="numeric" placeholder="0" value={plan(r) ? won(plan(r)) : ''} onChange={e => setPlans(o => ({ ...o, [r.name]: digits(e.target.value) }))} /><p>{hint(r)}</p></div>
                      </div>
                    )}
                  </div>
                )
              })}
              <div className="rd-ru-sum"><span>합계</span><span /><span className="rd-r">{Math.round(all)}%</span><span className="rd-r">{won(B - U)}</span></div>
            </div>
          )}
          <p className="rd-foot">{isSample && <span className="rd-sample">예시 자료예요. 에듀파인 표를 넣으면 바뀌어요. </span>}{!asNum && '파란 선은 회계연도(3월 1일부터 2월 말까지)가 지난 만큼이에요. 막대가 선에 못 미치면 돈이 늦게 쓰이는 거예요.'}</p>
        </section>

        <aside className="bx-rail">
          <div>
            <PenNote list={pens} lead={late.length ? `오늘 선보다 ${gap}%p 넘게 늦은 사업이에요.` : '예산을 넘긴 사업이에요.'} clear="모든 사업이 제때 쓰이고 있어요." />
            <label className="rd-set">오늘 선보다 <input inputMode="numeric" aria-label="늦음 기준" value={gap} onChange={e => setGap(Math.min(100, digits(e.target.value)))} /> %p 넘게 늦으면 표시</label>
          </div>
          <Tape title="남을 돈" total={won(B - U - P)} lines={rows.filter(plan).map(r => ({ name: r.name, how: '앞으로 쓸 돈', val: won(plan(r)) }))}>
            <dt>쓰고 나면</dt><dd className="tot">{won(B - U - P)}</dd><dd className="ko">{P ? `잔액 ${won(B - U)}원에서 ${won(P)}원을 뺀 돈` : '사업을 눌러 앞으로 쓸 돈을 적어 보세요'}</dd>
          </Tape>
          <div className="bx-out"><button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button><button onClick={saveHwpx}>한글로 저장</button><button onClick={saveXlsx}>엑셀로 저장</button></div>
          <SayLine say={say} setSay={setSay} />
        </aside>
        <div className="bx-dock"><button {...penToDock(pens.length)} onClick={seeNote} /><button onClick={saveXlsx}>엑셀</button><button className="main" onClick={() => print()}>인쇄 · PDF</button></div>
        <Tip />
      </div>

      <div className="bx-print" ref={out} aria-hidden="true"><div style={S.doc}>
        <div style={S.title}>{title}</div>
        <p style={S.right}>기준일: {day.split('-').map(Number).join('. ')}.</p>
        <p>{lead}</p>
        <table style={S.table}><tbody>
          <tr>{['사업', '예산액(원)', '집행액(원)', '잔액(원)', '집행률', ...(P ? ['앞으로 쓸 돈(원)'] : []), '비고'].map(h => <th key={h} style={S.head}>{h}</th>)}</tr>
          {rows.map(r => (
            <tr key={r.name}><td style={S.cell}>{r.name}</td>{[won(r.budget), won(r.spent), won(r.budget - r.spent), `${rate(r).toFixed(1)}%`, ...(P ? [won(plan(r))] : [])].map((v, i) => <td key={i} style={{ ...S.cell, ...S.right }}>{v}</td>)}
              <td style={{ ...S.cell, ...S.center }}>{r.spent > r.budget ? '예산 초과' : late.includes(r) ? '집행 늦음' : ''}</td></tr>
          ))}
          <tr><th style={S.head}>합계</th>{[won(B), won(U), won(B - U), `${all.toFixed(1)}%`, ...(P ? [won(P)] : [])].map((v, i) => <td key={i} style={{ ...S.cell, ...S.right, fontWeight: 700 }}>{v}</td>)}<td style={S.cell} /></tr>
        </tbody></table>
      </div></div>
    </>
  )
}
