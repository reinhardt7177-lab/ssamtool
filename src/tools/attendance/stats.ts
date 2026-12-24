// 나이스 출결 엑셀(또는 손으로 쓴 표)을 종류·사유·월·학생별로 센다
export const KINDS = ['결석', '지각', '조퇴', '결과'] as const
export const REASONS = ['질병', '미인정', '인정', '기타'] as const
export interface Rec { no: string; name: string; year: number; month: number; day: number; kind: string; reason: string; days: number }

const col = (headers: string[], re: RegExp) => headers.findIndex(h => re.test(h))

export function toRecords(headers: string[], rows: string[][]): Rec[] {
  const iNo = col(headers, /번호|^번$/), iName = col(headers, /이름|성명/), iDate = col(headers, /날짜|일자|일시|기간|시작/)
  const iKind = col(headers, /구분|출결|종류|유형/), iReason = col(headers, /사유|구분2/), iDays = col(headers, /일수|횟수|^수$/)
  const out: Rec[] = []
  for (const r of rows) {
    const all = r.join(' ')
    const kind = KINDS.find(k => (iKind >= 0 ? r[iKind] : all).includes(k))
    if (!kind) continue
    // "미인정"이 "인정"을 품고 있어서 긴 것부터 찾는다
    const reason = REASONS.find(k => (iReason >= 0 ? r[iReason] + ' ' + (r[iKind] ?? '') : all).includes(k)) ?? '기타'
    const d = (iDate >= 0 ? r[iDate] : all).match(/(?:(\d{4}|\d{2})\s*[.\-/년]\s*)?(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/)
    const month = d && +d[2] >= 1 && +d[2] <= 12 ? +d[2] : 0
    out.push({ no: iNo >= 0 ? r[iNo] : '', name: iName >= 0 ? r[iName] : (all.match(/[가-힣]{2,4}/)?.[0] ?? ''), year: month && d![1] ? Number(d![1]) % 100 + 2000 : 0, month, day: month ? Number(d![3]) : 0, kind, reason, days: iDays >= 0 ? Number(r[iDays]) || 1 : 1 })
  }
  return out
}

export function count(recs: Rec[], key: (r: Rec) => string): Map<string, number> {
  const m = new Map<string, number>()
  for (const r of recs) m.set(key(r), (m.get(key(r)) ?? 0) + r.days)
  return m
}

export const HEAD = (h: string[]) => h.some(x => /이름|성명/.test(x)) && h.some(x => /구분|출결|종류|유형|사유|일자|날짜/.test(x))
export const unit = (kind: string) => (kind === '결석' ? '일' : '번')
export const sum = (a: Rec[]) => a.reduce((n, r) => n + r.days, 0)
export const label = (r: Rec) => r.reason + r.kind + (r.days > 1 ? ` ${r.days}${unit(r.kind)}` : '')
export const when = (r: Rec) => (r.month ? `${r.month}. ${r.day}.${r.kind === '결석' && r.days > 1 ? '부터' : ''}` : '날짜 없음')
// 결석은 날수, 지각·조퇴·결과는 번수라 서로 더하지 않는다
export const tally = (a: Rec[]) => KINDS.map(k => [k, sum(a.filter(r => r.kind === k))] as const).filter(x => x[1]).map(([k, n]) => `${k} ${n}${unit(k)}`).join(', ')
// "질병결석 3일(6. 4.부터 2일, 6. 23.)" 꼴로 한 학생의 기록을 한 줄로 쓴다
export function lineOf(a: Rec[]) {
  const by = new Map<string, Rec[]>()
  for (const r of a) by.set(r.reason + r.kind, [...(by.get(r.reason + r.kind) ?? []), r])
  return [...by].map(([k, v]) => `${k} ${sum(v)}${unit(v[0].kind)}(${v.map(r => when(r) + (r.days > 1 ? ` ${r.days}${unit(r.kind)}` : '')).join(', ')})`).join(', ')
}

export interface Student { key: string; no: string; name: string; recs: Rec[] }
export function students(recs: Rec[]): Student[] {
  const m = new Map<string, Student>()
  for (const r of recs) {
    const key = `${r.no}|${r.name}`
    if (!m.has(key)) m.set(key, { key, no: r.no, name: r.name, recs: [] })
    m.get(key)!.recs.push(r)
  }
  const order = (r: Rec) => (r.month ? ((r.month + 9) % 12) * 40 + r.day : 999)
  const all = [...m.values()].sort((a, b) => (Number(a.no) || 999) - (Number(b.no) || 999))
  all.forEach(s => s.recs.sort((a, b) => order(a) - order(b)))
  return all
}
