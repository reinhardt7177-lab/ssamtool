import { parsePasted } from '../../lib/table'

export interface Stat { q: string; total: number; answers: [string, number][] }
// 설문 표: 답이 몇 가지로만 나뉘는 열(8가지 이하)을 문항으로 보고 답별 수와 비율을 센다
export function surveyStats(text: string): Stat[] {
  const t = parsePasted(text, true)
  return t.headers.map((q, i) => {
    const counts = new Map<string, number>()
    t.rows.forEach(r => { const a = (r[i] ?? '').trim(); if (a) counts.set(a, (counts.get(a) ?? 0) + 1) })
    const total = [...counts.values()].reduce((a, b) => a + b, 0)
    return { q, total, answers: [...counts].sort((a, b) => b[1] - a[1]) }
  }).filter(s => s.total && s.answers.length > 1 && s.answers.length <= 8 && !/타임스탬프|시간|이름|성명|번호/.test(s.q))
}
