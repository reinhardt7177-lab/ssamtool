// 품의 빨간펜: 빈칸, 예산, 계약 한도, 납품 기한만 본다
import { markDay, pen, type Mark } from '../../lib/pen'
import { amountOf, won, type Item, type Meta } from './items'

// 지방계약법 시행령 제30조: 추정가격 2천만 원 이하는 1인 견적 수의계약
export const ONE_QUOTE_LIMIT = 20_000_000
const NO_SPEC = /배송|운임|택배|설치비|수수료/

export function checkItems(items: Item[]): Mark[] {
  const { out, add } = pen()
  items.forEach((it, i) => {
    const name = it.name.trim() || `${i + 1}번 품목`, p = `rows.${i}.`
    if (!it.name.trim()) add(`${p}name`, `${i + 1}번 품명이 비었어요`)
    if (!it.qty) add(`${p}qty`, `${name}: 수량을 써 주세요`)
    if (!it.price) add(`${p}price`, `${name}: 단가를 써 주세요`)
    if (it.name.trim() && !it.spec.trim() && !NO_SPEC.test(it.name)) add(`${p}spec`, `${name}: 규격이 비었어요`, { soft: true })
  })
  return out
}

export function check(items: Item[], meta: Meta, budget: number, today = new Date()): Mark[] {
  const { out, add } = pen(), total = items.reduce((s, i) => s + amountOf(i), 0)
  if (!items.length) add('rows.0.name', '품목을 써 주세요')
  out.push(...checkItems(items))
  if (budget && total > budget) add('budget', `예산 잔액보다 ${won(total - budget)}원 많아요`)
  if (total > ONE_QUOTE_LIMIT) add('limit', '2천만 원을 넘으면 1인 견적 수의계약을 할 수 없어요. 행정실과 계약 방법을 먼저 확인하세요', { soft: true })
  markDay(add, 'due', meta.due, '납품 기한', today)
  return out
}
