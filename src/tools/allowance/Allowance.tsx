import { DocTool, S } from '../../components/DocTool'
import { won, moneyText } from '../pumui/items'
import { calcAll, TAX_NAME, type Row, type Tax } from './calc'
import { useSaved } from '../../lib/saved'

const PRESETS: Record<string, Row> = {
  lecture: { kind: '강사 수당', who: '', qty: 2, unit: '시간', price: 100_000, tax: 'other' },
  extra: { kind: '강사 수당(초과)', who: '', qty: 1, unit: '시간', price: 50_000, tax: 'other' },
  meeting: { kind: '협의회비', who: '', qty: 10, unit: '명', price: 8_000, tax: 'none' },
}
const SAMPLE: Row[] = [{ ...PRESETS.lecture, who: '홍길동' }, { ...PRESETS.meeting, who: '학년 협의회' }]

export function Allowance() {
  const [rows, setRows] = useSaved<Row[]>('allowance/rows', SAMPLE)
  const [title, setTitle] = useSaved('allowance/title', '교원 연수 강사 수당 및 협의회비')
  const set = (i: number, p: Partial<Row>) => setRows(rs => rs.map((r, k) => (k === i ? { ...r, ...p } : r)))
  const done = calcAll(rows).map((c, i) => ({ r: rows[i], ...c }))
  const sum = (k: 'amount' | 'income' | 'local' | 'pay') => done.reduce((s, d) => s + d[k], 0)
  const basis = done.map(d => `${d.r.kind}(${d.r.who || '-'}) ${won(d.r.price)}원 × ${d.r.qty}${d.r.unit} = ${won(d.amount)}원`).join('\n') + `\n합계: ${won(sum('amount'))}원`
  const num = (v: string) => Number(v.replace(/[^\d.]/g, '')) || 0

  const form = (
    <section className="panel">
      <div className="panel-head"><h2>지급 내역</h2><span className="meta">단가는 학교·교육청 기준표에 맞게 고치세요</span></div>
      <label className="field grow">건명<input value={title} onChange={e => setTitle(e.target.value)} /></label>
      <div className="scroll-x">
        <table className="list pm-table tight">
          <thead><tr><th>구분</th><th>대상</th><th className="num">수량</th><th>단위</th><th className="num">단가</th><th>세금</th><th></th></tr></thead>
          <tbody>
            {done.map(({ r }, i) => (
              <tr key={i}>
                <td data-l="구분"><input aria-label={`${i + 1}번 구분`} value={r.kind} onChange={e => set(i, { kind: e.target.value })} /></td>
                <td className="wide" data-l="대상"><input aria-label={`${i + 1}번 대상`} value={r.who} onChange={e => set(i, { who: e.target.value })} /></td>
                <td className="num" data-l="수량"><input aria-label={`${i + 1}번 수량`} className="w-num w-qty" type="number" min="0" step="any" value={r.qty} onChange={e => set(i, { qty: Number(e.target.value) || 0 })} /></td>
                <td data-l="단위"><input aria-label={`${i + 1}번 단위`} className="w-unit" value={r.unit} onChange={e => set(i, { unit: e.target.value })} /></td>
                <td className="num wide" data-l="단가"><input aria-label={`${i + 1}번 단가`} className="w-num" inputMode="numeric" value={won(r.price)} onChange={e => set(i, { price: num(e.target.value) })} /></td>
                <td data-l="세금"><select aria-label={`${i + 1}번 세금`} value={r.tax} onChange={e => set(i, { tax: e.target.value as Tax })}>{(Object.keys(TAX_NAME) as Tax[]).map(t => <option key={t} value={t}>{TAX_NAME[t]}</option>)}</select></td>
                <td><button className="btn text small" onClick={() => setRows(rs => rs.filter((_, k) => k !== i))}>빼기</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row">
        <button className="btn small" onClick={() => setRows(rs => [...rs, { ...PRESETS.lecture }])}>강사 수당 더하기</button>
        <button className="btn small" onClick={() => setRows(rs => [...rs, { ...PRESETS.extra }])}>초과 시간 더하기</button>
        <button className="btn small" onClick={() => setRows(rs => [...rs, { ...PRESETS.meeting }])}>협의회비 더하기</button>
      </div>
      <pre className="pm-body">{basis}</pre>
      <p className="note">기타소득은 지급액이 12만 5천 원 이하면 세금이 없어요(과세 최저한). 대상 이름이 같은 줄은 한 사람에게 주는 것으로 보고 합친 금액으로 세금을 매겨요. 소득세·지방소득세는 10원 미만을 버려요. 강사가 사업자라면 사업소득 3.3%를 고르세요.</p>
    </section>
  )

  return (
    <DocTool form={form} fileName={`${title} 지급 내역`} text={basis}>
      <div style={S.title}>{title || '수당'} 지급 내역</div>
      <table style={S.table}><tbody>
        <tr>{['구분', '대상', '산출 내역', '지급액', '소득세', '지방소득세', '실지급액'].map(h => <th key={h} style={S.head}>{h}</th>)}</tr>
        {done.map(({ r, amount, income, local, pay }, i) => (
          <tr key={i}>
            <td style={S.cell}>{r.kind}</td><td style={S.cell}>{r.who}</td>
            <td style={S.cell}>{won(r.price)}원 × {r.qty}{r.unit}</td>
            <td style={{ ...S.cell, ...S.right }}>{won(amount)}</td><td style={{ ...S.cell, ...S.right }}>{won(income)}</td>
            <td style={{ ...S.cell, ...S.right }}>{won(local)}</td><td style={{ ...S.cell, ...S.right }}>{won(pay)}</td>
          </tr>
        ))}
        <tr>
          <th style={S.head} colSpan={3}>합계</th>
          {(['amount', 'income', 'local', 'pay'] as const).map(k => <td key={k} style={{ ...S.cell, ...S.right, fontWeight: 700 }}>{won(sum(k))}</td>)}
        </tr>
      </tbody></table>
      <p>소요 예산: {moneyText(sum('amount'))}</p>
    </DocTool>
  )
}
