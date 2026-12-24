// 빨간펜: 가정통신문을 내보내기 전에 틀리기 쉬운 곳만 본다
import { DAY_KO, HOLIDAYS, iso } from '../fieldTrip/days'
import type { School } from '../../lib/school'
import type { Letter } from './templates'

export interface Mark {
  p: string                                 // 고칠 자리 (rows.0.value 꼴)
  text: string
  fix?: { label: string; value: string }    // 한 번에 고칠 수 있을 때
  soft?: boolean                            // 일부러 그럴 수도 있는 것: 그대로 두기를 고를 수 있다
}

const RE = /(?:(\d{4})\.\s*)?(\d{1,2})\.\s*(\d{1,2})\.\s*\(([일월화수목금토])\)/g
interface Found { m: RegExpMatchArray; d: Date; real: boolean; day: string }

// 연도를 안 쓴 날짜는 앞 날짜나 발행일의 해로 보되, 해를 넘긴 것(12월에 쓴 1월)은 다음 해로 본다
export function findDates(s: string, issue: Date): Found[] {
  let last: Date | null = null
  return [...s.matchAll(RE)].map(m => {
    const mo = +m[2] - 1, dd = +m[3]
    let y = m[1] ? +m[1] : (last ?? issue).getFullYear()
    if (!m[1] && (last ? mo < last.getMonth() : new Date(y, mo, dd).getTime() < issue.getTime() - 60 * 864e5)) y++
    const d = new Date(y, mo, dd)
    last = d
    return { m, d, real: d.getMonth() === mo && d.getDate() === dd, day: DAY_KO[d.getDay()] }
  })
}

export function issueDate(s: string): Date {
  const m = s.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/)
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(new Date().setHours(0, 0, 0, 0))
}

export function check(l: Letter, school: School, date: string, tall = false): Mark[] {
  const out: Mark[] = [], issue = issueDate(date)
  const add = (p: string, text: string, more?: Partial<Mark>) => { if (!out.some(x => x.p === p)) out.push({ p, text, ...more }) } // 한 자리에 하나씩

  if (!school.name.trim() || school.name.includes('○')) add('school.name', '학교 이름을 써 주세요')
  if (!l.title.trim()) add('title', '제목이 비었어요')
  if (/○|000-0000/.test(school.contact)) add('school.contact', '담당과 전화번호를 써 주세요')
  if (!l.body.trim()) add('body', '알리는 글이 비었어요')
  else if (tall) add('body', '한 장을 넘었어요. 글이나 줄을 줄여 주세요', { soft: true })

  let first = null as Date | null
  const look = (p: string, v: string) => {
    const ds = findDates(v, issue)
    const ghost = ds.find(x => !x.real)
    if (ghost) { add(p, `${+ghost.m[2]}월 ${+ghost.m[3]}일은 없는 날짜예요`); return ds }
    const bad = ds.find(x => x.m[4] !== x.day)
    if (bad) {
      const at = bad.m.index!, len = bad.m[0].length
      add(p, `${+bad.m[2]}월 ${+bad.m[3]}일은 ${bad.day}요일이에요`, { fix: { label: `(${bad.day})로 고치기`, value: v.slice(0, at) + bad.m[0].replace(/\(.\)$/, `(${bad.day})`) + v.slice(at + len) } })
    }
    const off = p === 'date' ? undefined : ds.find(x => HOLIDAYS[iso(x.d)] || x.d.getDay() % 6 === 0)
    if (off) { const name = HOLIDAYS[iso(off.d)]; add(p, name ? `${+off.m[2]}월 ${+off.m[3]}일은 쉬는 날이에요 (${name})` : `${+off.m[2]}월 ${+off.m[3]}일은 주말이에요`, { soft: true }) }
    return ds
  }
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
  if (l.reply.enabled) {
    if (!l.reply.due.trim()) add('reply.due', '회신 기한이 비었어요')
    const due = look('reply.due', l.reply.due)[0]
    if (due?.real && due.d < issue) add('reply.due', '회신 기한이 발행일보다 앞이에요')
    if (due?.real && first && due.d >= first) add('reply.due', '회신 기한이 행사 날보다 늦어요')
  }
  if (!/○/.test(school.name) && /○/.test(school.principal)) add('school.principal', '발행 명의를 써 주세요')
  return out
}
