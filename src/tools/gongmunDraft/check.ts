import { apply, check as rules } from '../gongmunCheck/rules'
import { items } from '../../lib/paper'
import { dateIn, markDates, pen, type Mark } from '../../lib/pen'

export interface Gongmun { to: string; title: string; related: string; purpose: string; items: string; more: string; attach: string }

// 날짜·시간·금액·쌍점 표기는 쓰는 대로 규칙에 맞춰 보여 준다 (항목 기호와 '끝.'은 서류가 붙인다)
const AUTO = ['날짜', '시간', '금액', '쌍점']
export const tidy = (s: string) => apply(s, rules(s).filter(i => i.level === 'fix' && AUTO.includes(i.rule)))
// 붙임 이름 뒤의 "1부."는 서류가 붙인다
export const attachName = (s: string) => s.replace(/\s*1부\.?(\s*끝\.?)?\s*$/, '')

export function check(f: Gongmun, today: Date, tall = false): Mark[] {
  const { out, add } = pen()
  const look = (p: string, raw: string) => {
    const v = tidy(raw)
    if (v.includes('○')) add(p, p.startsWith('related') ? '관련 문서의 학교 이름과 번호를 써 주세요' : '○ 표시를 채워 주세요')
    markDates(add, p, v, dateIn(today.getFullYear() + `. ${today.getMonth() + 1}. ${today.getDate()}.`), !p.startsWith('related'))
    const s = rules(v).find(i => i.level === 'suggest' && i.after !== null && (AUTO.includes(i.rule) || i.rule === '쉬운 말'))
    if (s) add(p, s.message, { soft: true, fix: { label: s.rule === '금액' ? '한글 금액 넣기' : `‘${s.after}’로 고치기`, value: apply(v, [s]) } })
  }
  if (!f.to.trim()) add('to', '수신이 비었어요')
  if (!f.title.trim()) add('title', '제목이 비었어요'); else look('title', f.title)
  const list = (k: 'related' | 'items' | 'more' | 'attach', empty: string) => items(f[k]).forEach((v, i) => (v ? look(`${k}.${i}`, v) : add(`${k}.${i}`, empty)))
  list('related', '관련 문서가 비었어요')
  if (!f.purpose.trim()) add('purpose', '목적 문장이 비었어요')
  else { look('purpose', f.purpose); if (!/[다오요]\.$/.test(f.purpose.trim())) add('purpose', '‘~합니다.’처럼 문장으로 끝내 주세요', { soft: true }) }
  list('items', '빈 항목이 있어요'); list('more', '빈 문장이 있어요'); list('attach', '붙임 이름이 비었어요')
  if (tall) add('purpose', '한 장을 넘었어요. 항목을 붙임으로 옮겨 보세요', { soft: true })
  return out
}
