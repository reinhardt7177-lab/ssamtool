import { useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { S } from '../../components/docStyle'
import { CopyChip, PickFiles, SayLine, useDrop, useExport, type Say } from '../../components/Rail'
import { readTable, TABLES, Tip, usePaste } from '../../components/Read'
import { josa } from '../../job/model'
import { downloadBlob } from '../../lib/files'
import { parsePasted, withHead } from '../../lib/table'
import { count, HEAD, KINDS, label, lineOf, REASONS, students, sum, tally, toRecords, unit, when, type Rec, type Student } from './stats'
import '../../ledger.css'
import '../../read.css'

const SAMPLE = '번호\t이름\t일자\t출결구분\t사유\t일수\n' + [
  '1 김하늘 2026-03-04 결석 질병 2', '1 김하늘 2026-04-15 결석 인정 1', '1 김하늘 2026-09-08 조퇴 질병 1', '2 이도윤 2026-04-02 지각 미인정 1', '2 이도윤 2026-05-20 지각 미인정 1',
  '2 이도윤 2026-09-15 지각 미인정 1', '2 이도윤 2026-11-17 결석 질병 1', '4 최지호 2026-05-11 조퇴 질병 1', '4 최지호 2026-10-06 결과 인정 1', '5 정하은 2026-06-04 결석 질병 2', '5 정하은 2026-06-23 결석 질병 1',
  '7 윤시우 2026-04-20 결석 인정 5', '9 한지민 2026-06-17 지각 질병 1', '9 한지민 2026-10-14 조퇴 기타 1'].map(l => l.replace(/ /g, '\t')).join('\n')
const MONTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2]
const read = (text: string) => { const t = withHead(parsePasted(text, true), HEAD); return toRecords(t.headers, t.rows) }
const letter = (k: string) => (k === '결과' ? '과' : k[0])
const mark = (r: Rec, dim = false) => <span className={`rd-mk rd-r${REASONS.indexOf(r.reason as (typeof REASONS)[number])}${dim ? ' rd-dim' : ''}`} data-tip={`${label(r)}|${when(r)}`}>{letter(r.kind)}{r.days > 1 ? r.days : ''}</span>

// 학생 출결은 이 브라우저에도 저장하지 않는다 (lib/saved.ts의 설명 참고)
export function Attendance() {
  const [text, setText] = useState(SAMPLE)
  const [kind, setKind] = useState('')
  const [reason, setReason] = useState('')
  const [month, setMonth] = useState(-1)
  const [who, setWho] = useState<string | null>(null)
  const [hide, setHide] = useState(false)
  const [say, setSay] = useState<Say>('')
  const out = useRef<HTMLDivElement>(null)

  const recs = useMemo(() => read(text), [text]), people = useMemo(() => students(recs), [recs])
  const first = recs.find(r => r.year), title = `${first ? `${first.month < 3 ? first.year - 1 : first.year}학년도 ` : ''}출결 기록`
  const { saveHwpx } = useExport(out, title, setSay)
  const nameOf = (p: Student) => (hide ? (p.no ? `${p.no}번` : `학생 ${people.indexOf(p) + 1}`) : p.name)
  const months = recs.some(r => !r.month) ? [...MONTHS, 0] : MONTHS

  const load = (t: string) => {
    const got = read(t)
    if (!got.length) return setSay('출결 기록을 찾지 못했어요. 이름, 일자, 구분, 사유가 든 표를 열 이름까지 함께 넣어 주세요.')
    const was = text
    setText(t); setKind(''); setReason(''); setMonth(-1); setWho(null)
    setSay({ text: `${got.length}건을 읽었어요.`, undo: () => { setText(was); setWho(null) } })
  }
  const files = (fs: File[]) => readTable(fs, load, setSay)
  usePaste(load); useDrop(files)

  const type = (r: Rec) => (!kind || r.kind === kind) && (!reason || r.reason === reason)
  const hit = (r: Rec) => type(r) && (month < 0 || r.month === month)
  const filtered = !!(kind || reason || month >= 0), shown = kind || '결석'
  const tot = (a: Rec[]) => sum(a.filter(r => r.kind === shown && (!reason || r.reason === reason)))
  const bad = people.map(p => ({ p, n: sum(p.recs.filter(r => r.reason === '미인정')) })).filter(x => x.n > 1).sort((a, b) => b.n - a.n)[0]
  const one = people.find(p => p.key === (who ?? bad?.p.key))

  const sentence = () => {
    if (!filtered) return <>{tally(recs)}이에요.<br />{bad ? <><mark>{nameOf(bad.p)}</mark>{josa(nameOf(bad.p), '은', '는')} 미인정 기록이 {tally(bad.p.recs.filter(r => r.reason === '미인정'))} 있어요.</> : '되풀이된 미인정 기록은 없어요.'}</>
    const head = [month > 0 ? `${month}월` : month === 0 ? '날짜 없는' : '', reason, kind].filter(Boolean).join(' '), got = recs.filter(hit)
    if (!got.length) return `${head} 기록은 없어요.`
    return kind ? `${head}${josa(kind, '은', '는')} ${sum(got)}${unit(kind)}이에요.` : `${head} 기록은 ${tally(got)}이에요.`
  }

  const saveXlsx = () => {
    const kr = count(recs, r => `${r.kind}|${r.reason}`), mk = count(recs, r => `${r.month}|${r.kind}`), n = (m: Map<string, number>, k: string) => m.get(k) ?? 0
    const sheets: [string, (string | number)[][]][] = [
      ['종류·사유', [['구분', ...REASONS, '계'], ...KINDS.map(k => [k, ...REASONS.map(r => n(kr, `${k}|${r}`)), REASONS.reduce((s, r) => s + n(kr, `${k}|${r}`), 0)])]],
      ['월별', [['월', ...KINDS], ...months.filter(m => recs.some(r => r.month === m)).map(m => [m ? `${m}월` : '날짜 없음', ...KINDS.map(k => n(mk, `${m}|${k}`))])]],
      ['학생별', [['번호', '이름', ...KINDS, '기록'], ...people.map(p => [p.no, nameOf(p), ...KINDS.map(k => sum(p.recs.filter(r => r.kind === k))), lineOf(p.recs)])]],
    ]
    const wb = XLSX.utils.book_new()
    sheets.forEach(([name, rows]) => { const ws = XLSX.utils.aoa_to_sheet(rows); if (name === '학생별') ws['!cols'] = [{ wch: 6 }, { wch: 10 }, ...KINDS.map(() => ({ wch: 6 })), { wch: 60 }]; XLSX.utils.book_append_sheet(wb, ws, name) })
    downloadBlob(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer]), '출결_통계.xlsx')
    setSay('엑셀로 저장했어요.')
  }
  const hideBtn = <button className="cp" onClick={() => setHide(h => !h)}>{hide ? '이름 보이기' : '이름 가리기'}</button>
  const flip = (now: string, v: string, set: (s: string) => void) => set(now === v ? '' : v)

  return (
    <>
      <div className="bench solo rd black no-print">
        <section className="book">
          <div className="rd-top"><div className="bk-title">{title}</div>{hideBtn}<PickFiles className="cp dash" accept={TABLES} multiple={false} onFiles={files}>나이스 엑셀 넣기</PickFiles></div>
          <p className="rd-say" aria-live="polite">{sentence()}</p>
          <div className="rd-key">
            {KINDS.map(k => <button key={k} aria-pressed={kind === k} onClick={() => flip(kind, k, setKind)}><span className="rd-mk">{letter(k)}</span>{k}</button>)}
            <span className="rd-sep" />
            {REASONS.map((r, i) => <button key={r} aria-pressed={reason === r} onClick={() => flip(reason, r, setReason)}><span className={`rd-mk rd-r${i}`}>&nbsp;</span>{r}</button>)}
          </div>
          <div className="rd-at-w">
            <table className="rd-at">
              <colgroup><col style={{ width: 112 }} />{months.map(m => <col key={m} />)}<col style={{ width: 56 }} /></colgroup>
              <thead><tr><th aria-label="학생" />{months.map(m => <th key={m}><button aria-pressed={month === m} onClick={() => setMonth(month === m ? -1 : m)}>{m ? `${m}월` : '없음'}</button></th>)}<th className="rd-tot">{shown}</th></tr></thead>
              <tbody>
                {people.map(p => (
                  <tr key={p.key} className={one === p ? 'rd-on' : undefined}>
                    <td className="rd-nm"><button aria-pressed={one === p} onClick={() => setWho(one === p ? '' : p.key)}><small>{p.no}</small>{hide ? '○○○' : p.name}</button></td>
                    {months.map(m => <td key={m} className={month === m ? 'rd-on' : undefined}><div className="rd-mks">{p.recs.filter(r => r.month === m).map((r, i) => <span key={i} style={{ display: 'contents' }}>{mark(r, !hit(r))}</span>)}</div></td>)}
                    <td className="rd-tot">{tot(p.recs) || ''}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td>{reason} {shown} {shown === '결석' ? '일수' : '횟수'}</td>{months.map(m => <td key={m}>{tot(recs.filter(r => r.month === m)) || ''}</td>)}<td className="rd-tot">{tot(recs)}</td></tr></tfoot>
            </table>
          </div>
          <p className="rd-foot">{text === SAMPLE && <span className="rd-sample">예시 기록이에요. 나이스 표를 붙여넣거나 엑셀을 넣으면 바뀌어요. </span>}표시 속 숫자는 이어진 날수예요. 기록이 있는 학생만 나와요. 기록은 저장되지 않고, 화면을 닫으면 사라져요.
            {filtered && <button className="cp" onClick={() => { setKind(''); setReason(''); setMonth(-1) }}>모두 보기</button>}</p>
        </section>

        <aside className="bx-rail">
          <div className="rd-who">
            {one ? <><h2>{nameOf(one)}<CopyChip key={one.key + hide} name="글로" text={`${nameOf(one)}: ${lineOf(one.recs)}`} setSay={setSay} /></h2><ol>{one.recs.map((r, i) => <li key={i}>{mark(r)}{label(r)}<time>{when(r)}</time></li>)}</ol></>
              : <><h2>학생 한 명</h2><p>이름을 누르면 날짜까지 나와요.</p></>}
          </div>
          <div className="rd-who"><h2>종류와 사유</h2>
            <table className="rd-xt"><tbody><tr><th aria-label="종류" />{REASONS.map(r => <th key={r}>{r}</th>)}<th>계</th></tr>
              {KINDS.map(k => { const a = REASONS.map(r => sum(recs.filter(x => x.kind === k && x.reason === r))); return <tr key={k}><th>{k}</th>{a.map((n, i) => <td key={i} className={n ? undefined : 'rd-z'}>{n}</td>)}<td><b>{a.reduce((x, y) => x + y, 0)}</b></td></tr> })}</tbody></table>
          </div>
          <div className="bx-out"><button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button><button onClick={saveHwpx}>한글로 저장</button><button onClick={saveXlsx}>엑셀로 저장</button></div>
          <SayLine say={say} setSay={setSay} />
        </aside>
        <div className="bx-dock"><button onClick={() => setHide(h => !h)}>{hide ? '이름 보이기' : '이름 가리기'}</button><button onClick={saveXlsx}>엑셀</button><button className="main" onClick={() => print()}>인쇄 · PDF</button></div>
        <Tip />
      </div>

      <div className="bx-print" ref={out} aria-hidden="true"><div style={S.doc}>
        <div style={S.title}>{title}</div>
        <table style={S.table}><tbody>
          <tr>{['구분', ...REASONS, '계'].map(h => <th key={h} style={S.head}>{h}</th>)}</tr>
          {KINDS.map(k => { const a = REASONS.map(r => sum(recs.filter(x => x.kind === k && x.reason === r))); return <tr key={k}><th style={S.head}>{k}({unit(k)})</th>{[...a, a.reduce((x, y) => x + y, 0)].map((n, i) => <td key={i} style={{ ...S.cell, ...S.right }}>{n}</td>)}</tr> })}
        </tbody></table>
        <table style={S.table}><tbody>
          <tr>{['번호', '이름', ...KINDS].map(h => <th key={h} style={{ ...S.head, whiteSpace: 'nowrap' }}>{h}</th>)}<th style={{ ...S.head, width: '50%' }}>기록</th></tr>
          {people.map(p => <tr key={p.key}><td style={{ ...S.cell, ...S.center }}>{p.no}</td><td style={{ ...S.cell, ...S.center, whiteSpace: 'nowrap' }}>{nameOf(p)}</td>{KINDS.map(k => <td key={k} style={{ ...S.cell, ...S.center }}>{sum(p.recs.filter(r => r.kind === k)) || ''}</td>)}<td style={S.cell}>{lineOf(p.recs)}</td></tr>)}
        </tbody></table>
      </div></div>
    </>
  )
}
