// 검수조서 빨간펜: 빈칸과 날짜 순서
import { markDay, pen, type Mark } from '../../lib/pen'
import { checkItems } from '../pumui/check'
import type { Item } from '../pumui/items'

export interface Facts { title: string; vendor: string; delivered: string; checked: string; inspector: string; witness: string }
const NAME: Record<keyof Facts, string> = { title: '건명을', vendor: '납품 업체를', delivered: '납품일을', checked: '검수일을', inspector: '검수자를', witness: '입회자를' }

export function check(f: Facts, items: Item[]): Mark[] {
  const { out, add } = pen()
  for (const k of Object.keys(NAME) as (keyof Facts)[]) {
    if (!f[k].trim()) add(k, `${NAME[k]} 써 주세요`)
    else if (/[○◯]{2}/.test(f[k])) add(k, `${NAME[k]} 실제 이름으로 바꿔 주세요`)
  }
  const a = markDay(add, 'delivered', f.delivered, '납품일'), b = markDay(add, 'checked', f.checked, '검수일')
  if (a && b && b < a) add('checked', '검수일이 납품일보다 앞서요')
  if (!items.length) add('rows.0.name', '품목을 써 주세요')
  out.push(...checkItems(items))
  return out
}
