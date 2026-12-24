// 빨간펜: 서류를 내보내기 전에 틀리기 쉬운 곳만 본다. 날짜·요일은 여기서, 서류마다 다른 것은 각 도구의 check.ts에서 본다
import { DAY_KO, HOLIDAYS, iso } from '../tools/fieldTrip/days'

export interface Mark {
  p: string                                 // 고칠 자리 (title, items.0, rows.0.value 꼴)
  text: string
  fix?: { label: string; value: string }    // 한 번에 고칠 수 있을 때
  soft?: boolean                            // 일부러 그럴 수도 있는 것: 그대로 두기를 고를 수 있다
}

// 한 자리에 하나씩만 모은다
export function pen() {
  const out: Mark[] = []
  return { out, add: (p: string, text: string, more?: Partial<Mark>) => { if (!out.some(x => x.p === p)) out.push({ p, text, ...more }) } }
}
export type Add = ReturnType<typeof pen>['add']

const RE = /(?:(\d{4})\.\s*)?(\d{1,2})\.\s*(\d{1,2})\.\s*\(([일월화수목금토])\)/g
interface Found { m: RegExpMatchArray; d: Date; real: boolean; day: string }

// 연도를 안 쓴 날짜는 앞 날짜나 기준일의 해로 보되, 해를 넘긴 것(12월에 쓴 1월)은 다음 해로 본다
export function findDates(s: string, base: Date): Found[] {
  let last: Date | null = null
  return [...s.matchAll(RE)].map(m => {
    const mo = +m[2] - 1, dd = +m[3]
    let y = m[1] ? +m[1] : (last ?? base).getFullYear()
    if (!m[1] && (last ? mo < last.getMonth() : new Date(y, mo, dd).getTime() < base.getTime() - 60 * 864e5)) y++
    const d = new Date(y, mo, dd)
    last = d
    return { m, d, real: d.getMonth() === mo && d.getDate() === dd, day: DAY_KO[d.getDay()] }
  })
}

// 글에서 첫 날짜. 없으면 오늘
export function dateIn(s: string): Date {
  const m = s.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/)
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(new Date().setHours(0, 0, 0, 0))
}

// 없는 날짜, 틀린 요일, 쉬는 날(off)을 표시하고 찾은 날짜를 돌려준다
export function markDates(add: Add, p: string, v: string, base: Date, off = true): Found[] {
  const ds = findDates(v, base)
  const ghost = ds.find(x => !x.real)
  if (ghost) { add(p, `${+ghost.m[2]}월 ${+ghost.m[3]}일은 없는 날짜예요`); return ds }
  const bad = ds.find(x => x.m[4] !== x.day)
  if (bad) {
    const at = bad.m.index!, len = bad.m[0].length
    add(p, `${+bad.m[2]}월 ${+bad.m[3]}일은 ${bad.day}요일이에요`, { fix: { label: `(${bad.day})로 고치기`, value: v.slice(0, at) + bad.m[0].replace(/\(.\)$/, `(${bad.day})`) + v.slice(at + len) } })
  }
  const free = off ? ds.find(x => HOLIDAYS[iso(x.d)] || x.d.getDay() % 6 === 0) : undefined
  if (free) { const name = HOLIDAYS[iso(free.d)]; add(p, name ? `${+free.m[2]}월 ${+free.m[3]}일은 쉬는 날이에요 (${name})` : `${+free.m[2]}월 ${+free.m[3]}일은 주말이에요`, { soft: true }) }
  return ds
}

// 'YYYY. M. D.' 하루짜리 칸: 없는 날짜, 지난 날, 쉬는 날. 찾은 날짜를 돌려준다
export function markDay(add: Add, p: string, v: string, name: string, notBefore?: Date): Date | null {
  const m = v.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/)
  if (!m) return null
  const d = new Date(+m[1], +m[2] - 1, +m[3]), at = `${name} ${+m[2]}월 ${+m[3]}일`, off = HOLIDAYS[iso(d)]
  if (d.getMonth() !== +m[2] - 1) { add(p, `${at}은 없는 날짜예요`); return null }
  if (notBefore && d.getTime() < new Date(notBefore).setHours(0, 0, 0, 0)) add(p, `${at}이 지났어요`)
  else if (off) add(p, `${at}은 쉬는 날이에요 (${off})`, { soft: true })
  else if (d.getDay() % 6 === 0) add(p, `${at}은 ${DAY_KO[d.getDay()]}요일이에요`, { soft: true })
  return d
}
