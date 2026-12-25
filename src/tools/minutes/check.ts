import { items } from '../../lib/paper'
import { dateIn, markDates, pen, type Mark } from '../../lib/pen'

export interface MinutesForm { title: string; date: string; place: string; people: string; agenda: string; talk: string; decide: string; writer: string; appr: string; names: string }

export function check(f: MinutesForm, school: string, tall = false): Mark[] {
  const { out, add } = pen()
  const day = dateIn(f.date)
  const need = (p: 'title' | 'date' | 'place' | 'people', text: string) => { if (!f[p].trim()) add(p, text) }
  need('title', '회의 이름이 비었어요'); need('date', '일시가 비었어요')
  markDates(add, 'date', f.date, new Date())
  need('place', '장소가 비었어요'); need('people', '참석자가 비었어요')
  const list = (k: 'agenda' | 'talk' | 'decide', name: string) => {
    const a = items(f[k])
    if (!a.length) add(`${k}.0`, `${name} 비었어요`)
    a.forEach((v, i) => {
      if (!v) return add(`${k}.${i}`, '빈 줄이 있어요')
      const ds = markDates(add, `${k}.${i}`, v, day)
      if (k === 'decide' && ds.some(x => x.real && x.d < day)) add(`${k}.${i}`, '회의 날보다 앞선 날짜예요', { soft: true })
    })
  }
  list('agenda', '안건이'); list('talk', '협의 내용이'); list('decide', '결정 사항이')
  items(f.appr).forEach((v, i) => { if (!v) add(`appr.${i}`, '결재란 직책이 비었어요') })
  items(f.names).forEach((v, i) => { if (!v) add(`names.${i}`, '참석자 이름이 비었어요') })
  if (!school.trim() || school.includes('○')) add('school.name', '학교 이름을 써 주세요')
  if (tall) add('talk.0', '한 장을 넘었어요. 내용을 줄이거나 두 장으로 내세요', { soft: true })
  return out
}
