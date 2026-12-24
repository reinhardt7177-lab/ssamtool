import { items } from '../../lib/paper'
import { dateIn, markDates, pen, type Mark } from '../../lib/pen'

export interface ReportForm { title: string; period: string; target: string; did: string; good: string; next: string; survey: string }

export function check(f: ReportForm, school: string, tall = false): Mark[] {
  const { out, add } = pen()
  if (!f.title.trim()) add('title', '제목이 비었어요')
  if (!f.period.trim()) add('period', '기간이 비었어요')
  markDates(add, 'period', f.period, new Date())
  if (!f.target.trim()) add('target', '대상이 비었어요')
  const day = dateIn(f.period)
  for (const k of ['did', 'good', 'next'] as const) items(f[k]).forEach((v, i) => { if (v) markDates(add, `${k}.${i}`, v, day); else add(`${k}.${i}`, '빈 줄이 있어요') })
  if (!school.trim() || school.includes('○')) add('school.name', '학교 이름을 써 주세요')
  if (tall) add('title', '한 장을 넘었어요. 두 장으로 내도 되면 그대로 두세요', { soft: true })
  return out
}
