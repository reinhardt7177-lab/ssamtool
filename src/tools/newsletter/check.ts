// 빨간펜: 가정통신문에서 볼 것
import { items } from '../../lib/paper'
import { dateIn, markDates, pen, type Mark } from '../../lib/pen'
import type { School } from '../../lib/school'
import type { Letter } from './templates'

export function check(l: Letter, school: School, date: string, tall = false): Mark[] {
  const { out, add } = pen(), issue = dateIn(date)

  if (!school.name.trim() || school.name.includes('○')) add('school.name', '학교 이름을 써 주세요')
  if (!l.title.trim()) add('title', '제목이 비었어요')
  if (/○|000-0000/.test(school.contact)) add('school.contact', '담당과 전화번호를 써 주세요')
  if (!l.body.trim()) add('body.0', '알리는 글이 비었어요')
  items(l.body).forEach((v, i) => { if (!v && l.body.trim()) add(`body.${i}`, '빈 문단이 있어요') })
  if (tall && l.body.trim()) add('body.0', '한 장을 넘었어요. 글이나 줄을 줄여 주세요', { soft: true })

  let first = null as Date | null
  const look = (p: string, v: string) => markDates(add, p, v, issue, p !== 'date')
  look('date', date)
  l.rows.forEach((r, i) => {
    if (!r.label.trim() && !r.value.trim()) return // 빈 줄은 내보낼 때 빠진다
    if (!r.label.trim()) add(`rows.${i}.label`, '항목 이름이 비었어요')
    if (!r.value.trim()) { add(`rows.${i}.value`, `‘${r.label}’ 칸이 비었어요`); return }
    const ds = look(`rows.${i}.value`, r.value)
    if (ds[0]?.real && !first) {
      first = ds[0].d
      if (first < issue) add(`rows.${i}.value`, '발행일보다 앞선 날짜예요', { soft: true })
    }
  })
  l.plan?.forEach((r, i) => {
    if (![r.time, r.what, r.where].some(v => v.trim())) return
    if (!r.time.trim()) add(`plan.${i}.time`, '일정표에 시간이 비었어요')
    if (!r.what.trim()) add(`plan.${i}.what`, '일정표에 활동이 비었어요')
  })
  items(l.tips ?? '').forEach((v, i) => { if (v) look(`tips.${i}`, v) })
  if (l.reply.enabled) {
    if (!l.reply.due.trim()) add('reply.due', '회신 기한이 비었어요')
    const due = look('reply.due', l.reply.due)[0]
    if (due?.real && due.d < issue) add('reply.due', '회신 기한이 발행일보다 앞이에요')
    if (due?.real && first && due.d >= first) add('reply.due', '회신 기한이 행사 날보다 늦어요')
  }
  if (!/○/.test(school.name) && /○/.test(school.principal)) add('school.principal', '발행 명의를 써 주세요')
  return out
}
