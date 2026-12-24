import assert from 'node:assert'
import { check } from './check'
import { itemsFromQuote, SAMPLE_ITEMS, type Meta } from './items'

const meta: Meta = { title: '', purpose: '', account: '', method: '', due: '', related: '' }, on = new Date(2026, 11, 1)
const see = (items = SAMPLE_ITEMS, m: Partial<Meta> = {}, budget = 0) => check(items, { ...meta, ...m }, budget, on).map(x => x.p)
assert.deepEqual(see(), []) // 배송비는 규격이 없어도 된다
assert.deepEqual(see([{ name: '풀', spec: '', unit: '개', qty: 0, price: 0 }]), ['rows.0.qty', 'rows.0.price', 'rows.0.spec'])
assert.deepEqual(see(SAMPLE_ITEMS, {}, 100000), ['budget'])
assert.deepEqual(see([{ name: '전자칠판', spec: '86인치', unit: '대', qty: 7, price: 3000000 }]), ['limit'])
for (const due of ['2026. 12. 25.', '2026. 12. 26.', '2026. 11. 20.', '2027. 2. 30.']) assert.deepEqual(see(SAMPLE_ITEMS, { due }), ['due'], due)
assert.deepEqual(see(SAMPLE_ITEMS, { due: '2026. 12. 30.' }), [])
assert.deepEqual(see([]), ['rows.0.name'])

// 쌤툴이 만든 내역처럼 '금액(원)'이라고 쓰고 규격 칸이 빈 줄이 있는 견적서
const quote = ['품명', '규격', '단위', '수량', '단가(원)', '금액(원)', '복사용지', 'A4', '박스', '3', '24,500', '73,500', '배송비', '', '건', '1', '3,000', '3,000', '풀', '21g', '개', '30', '900', '27,000', '합계', '103,500'].join('\r\n')
assert.deepEqual(itemsFromQuote(quote).items.map(i => [i.name, i.qty, i.price]), [['복사용지', 3, 24500], ['배송비', 1, 3000], ['풀', 30, 900]])
