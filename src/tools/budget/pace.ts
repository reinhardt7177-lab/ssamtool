import { parsePasted, withHead } from '../../lib/table'

export interface Row { name: string; budget: number; spent: number }
const num = (s = '') => Number(s.replace(/[^\d.-]/g, '')) || 0

// 에듀파인 표에는 "예산과목", "예산잔액", "집행률"처럼 비슷한 열이 섞여 있어, 금액 열을 먼저 찾고 헷갈리는 열은 거른다
const pick = (h: string[], best: RegExp, ok: RegExp, not: RegExp) => {
  const s = h.map(x => x.replace(/\s/g, '')), i = s.findIndex(x => best.test(x))
  return i >= 0 ? i : s.findIndex(x => ok.test(x) && !not.test(x))
}
const cols = (h: string[]) => ({
  name: pick(h, /세부사업|사업명|세부항목/, /사업|과목|항목|명/, /액|률|율/),
  budget: pick(h, /^(예산현?액|배정액|예산배정액)/, /예산|배정/, /과목|항목|사업|명|잔액|률|율|구분/),
  spent: pick(h, /^(집행액|지출액|사용액)/, /집행|지출|사용/, /잔액|률|율|가능|예정|일/),
})

export function readBudget(text: string): Row[] {
  // 제목 한 칸("예산 집행 현황")이 두 열에 다 걸리지 않게, 서로 다른 열일 때만 열 이름 줄로 본다
  const ok = (h: string[]) => { const c = cols(h); return c.budget >= 0 && c.spent >= 0 && c.budget !== c.spent }
  const t = withHead(parsePasted(text, true), ok)
  const c = cols(t.headers), at = Math.max(0, c.name)
  if (!ok(t.headers)) return []
  const seen = new Map<string, number>()
  return t.rows.filter(r => r[at] && !/^(합계|총계|총합계|소계|계)$/.test(r[at].replace(/\s/g, ''))).map(r => {
    const n = (seen.get(r[at]) ?? 0) + 1
    seen.set(r[at], n)
    return { name: n > 1 ? `${r[at]} (${n})` : r[at], budget: num(r[c.budget]), spent: num(r[c.spent]) }
  })
}

// 학교회계는 3월 1일부터 다음 해 2월 말일까지. 그날까지 지난 비율(%)과 남은 날
export function yearPace(day: string) {
  const [y0, m, d] = day.split('-').map(Number), year = m < 3 ? y0 - 1 : y0
  const from = Date.UTC(year, 2, 1), to = Date.UTC(year + 1, 2, 1), now = Date.UTC(y0, m - 1, d)
  return { year, at: ((now - from) / (to - from)) * 100, left: Math.round((to - now) / 864e5) }
}

export const rate = (r: Row) => (r.budget ? (r.spent / r.budget) * 100 : 0)
// 앞으로 쓸 돈까지 더해도 오늘 선보다 gap%p 넘게 모자라면 늦은 사업이다
export const isLate = (r: Row, plan: number, at: number, gap: number) => r.budget > 0 && ((r.spent + plan) / r.budget) * 100 < at - gap
