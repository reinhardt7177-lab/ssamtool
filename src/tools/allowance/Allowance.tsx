import { useRef, useState, type CSSProperties } from 'react'
import { S } from '../../components/docStyle'
import { Ledger, type Col } from '../../components/Ledger'
import { CopyChip, PenNote, penToDock, SayLine, seeNote, Tape, useExport, type Pen, type Say } from '../../components/Rail'
import { Edit } from '../../job/Edit'
import { goTo } from '../../lib/paper'
import { useSaved } from '../../lib/saved'
import { moneyText, won } from '../pumui/items'
import { calcAll, check, TAX_NAME, type Row, type Tax } from './calc'
import '../../ledger.css'

const PRESETS: Record<string, Row> = {
  lecture: { kind: '강사 수당', who: '', qty: 2, unit: '시간', price: 100_000, tax: 'other' },
  extra: { kind: '강사 수당(초과)', who: '', qty: 1, unit: '시간', price: 50_000, tax: 'other' },
  meeting: { kind: '협의회비', who: '', qty: 10, unit: '명', price: 8_000, tax: 'none' },
}
const SAMPLE: Row[] = [{ ...PRESETS.lecture, who: '홍길동' }, { ...PRESETS.meeting, who: '학년 협의회' }]
const COLS: Col<Row>[] = [
  { k: 'kind', name: '구분', cls: 'f-name', w: 150 },
  { k: 'who', name: '대상', cls: 'f-spec', ask: '대상' },
  { k: 'qty', name: '수량', cls: 'f-qty r', w: 62, num: true },
  { k: 'unit', name: '단위', cls: 'f-unit c', w: 62 },
  { k: 'price', name: '단가(원)', cls: 'f-price r', w: 100, num: true },
  { k: 'tax', name: '세금', cls: 'f-tax', w: 132, pick: Object.entries(TAX_NAME) },
]

export function Allowance() {
  const [rows, setRows] = useSaved<Row[]>('allowance/rows', SAMPLE)
  const [title, setTitle] = useSaved('allowance/title', '교원 연수 강사 수당 및 협의회비')
  const [say, setSay] = useState<Say>('')
  const out = useRef<HTMLDivElement>(null)
  const { saveHwpx, copy } = useExport(out, `${title} 지급 내역`, setSay)
  const done = calcAll(rows).map((c, i) => ({ r: rows[i], ...c }))
  const sum = (k: 'amount' | 'income' | 'local' | 'pay') => done.reduce((s, d) => s + d[k], 0)
  const basis = done.map(d => `${d.r.kind}(${d.r.who || '-'}) ${won(d.r.price)}원 × ${d.r.qty}${d.r.unit} = ${won(d.amount)}원`).join('\n') + `\n합계: ${won(sum('amount'))}원`

  const marks = check(rows, title), nums = new Map(marks.map((m, i) => [m.p, i + 1])), n = nums.get('title')
  const pens: Pen[] = marks.map(m => ({ key: m.p, text: m.text, go: () => goTo(m.p) }))
  const more = (k: string, name: string) => <button className="cp" onClick={() => { setRows([...rows, { ...PRESETS[k] }]); requestAnimationFrame(() => goTo(`rows.${rows.length}.who`)) }}>+ {name}</button>

  return (
    <>
      <div className="bench solo no-print">
        <section className="book">
          <div className="bk-top"><div className="bk-title"><Edit value={title} ask="건명" label="건명" dataKey="title" onChange={setTitle} className={`bx-e${n ? ' pen' : ''}`} style={n ? { '--n': `"${n}"` } as CSSProperties : undefined} /></div></div>
          <div className="bk-bar"><h2>지급 내역</h2>{more('lecture', '강사 수당')}{more('extra', '초과 시간')}{more('meeting', '협의회비')}</div>
          <Ledger className="pay" cols={COLS} rows={rows} onRows={setRows} blank={{ kind: '', who: '', qty: 1, unit: '시간', price: 0, tax: 'none' as Tax }} marks={nums} parse={() => ({ items: [], skipped: 0 })} setSay={setSay}
            outs={[{ name: '실지급액', w: 110, cls: 'f-amt', get: i => won(done[i].pay) }]} foot={[won(sum('pay'))]} />
          <div className="bk-body">
            <div className="bk-bar"><h2>산출 기초</h2><CopyChip name="산출 기초" text={basis} setSay={setSay} /></div>
            <div className="doc-t">{basis.split('\n').map((l, i) => <p key={i}><span className="auto">{l}</span></p>)}</div>
            <p className="legend">단가는 예시예요. 학교나 교육청 기준표에 맞게 고치세요. 기타소득은 12만 5천 원까지 세금이 없고, 대상 이름이 같은 줄은 합친 금액으로 세금을 매겨요. 소득세와 지방소득세는 10원 미만을 버려요. 강사가 사업자라면 사업소득 3.3%를 고르세요.</p>
          </div>
        </section>

        <aside className="bx-rail">
          <PenNote list={pens} clear="빈칸, 수량, 단가를 봤어요. 이제 내보내도 돼요." />
          <Tape title="계산" total={`${sum('amount')}|${sum('pay')}`} lines={done.map(d => ({ name: `${d.r.kind || '(구분 없음)'}${d.r.who ? `, ${d.r.who}` : ''}`, how: `${d.r.qty}${d.r.unit} × ${won(d.r.price)}`, val: won(d.amount) }))}>
            <dt>필요한 예산</dt><dd className="tot">{won(sum('amount'))}</dd><dd className="ko">{moneyText(sum('amount')).replace(/^.*\((.*)\)$/, '$1')}</dd>
            <dt className="rule" />
            <dt>소득세</dt><dd>−{won(sum('income'))}</dd><dt>지방소득세</dt><dd>−{won(sum('local'))}</dd>
            <dt>실지급액</dt><dd className="left">{won(sum('pay'))}</dd>
          </Tape>
          <div className="bx-out"><button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button><button onClick={saveHwpx}>한글로 저장</button><button onClick={copy}>한글에 붙일 복사</button></div>
          <SayLine say={say} setSay={setSay} />
        </aside>
        <div className="bx-dock"><button {...penToDock(marks.length)} onClick={seeNote} /><button onClick={saveHwpx}>한글로 저장</button><button className="main" onClick={() => print()}>인쇄 · PDF</button></div>
      </div>

      <div className="bx-print" ref={out} aria-hidden="true"><div style={S.doc}>
        <div style={S.title}>{title || '수당'} 지급 내역</div>
        <table style={S.table}><tbody>
          <tr>{['구분', '대상', '산출 내역', '지급액', '소득세', '지방소득세', '실지급액'].map(h => <th key={h} style={S.head}>{h}</th>)}</tr>
          {done.map(({ r, amount, income, local, pay }, i) => (
            <tr key={i}>
              <td style={S.cell}>{r.kind}</td><td style={S.cell}>{r.who}</td><td style={S.cell}>{won(r.price)}원 × {r.qty}{r.unit}</td>
              {[amount, income, local, pay].map((v, k) => <td key={k} style={{ ...S.cell, ...S.right }}>{won(v)}</td>)}
            </tr>
          ))}
          <tr><th style={S.head} colSpan={3}>합계</th>{(['amount', 'income', 'local', 'pay'] as const).map(k => <td key={k} style={{ ...S.cell, ...S.right, fontWeight: 700 }}>{won(sum(k))}</td>)}</tr>
        </tbody></table>
        <p>소요 예산: {moneyText(sum('amount'))}</p>
      </div></div>
    </>
  )
}
