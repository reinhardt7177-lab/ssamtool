import assert from 'node:assert'
import { itemsFromQuote, moneyText, parseItems } from './items'

const short = (t: string) => itemsFromQuote(t).items.map(i => `${i.name}:${i.qty}x${i.price}`).join(' ')
const want = '복사용지:3x24500 보드마커:10x5800'
// 칸마다 한 줄로 나오는 견적서: 비고가 비었을 때 빈 줄이 있든 없든, 비고 칸이 아예 없든 같은 결과
assert.equal(short('품명\n규격\n수량\n단가\n금액\n비고\n복사용지\nA4 80g\n3\n24,500\n73,500\n\n보드마커\n4색\n10\n5,800\n58,000\n\n합계'), want)
assert.equal(short('품명\n규격\n수량\n단가\n금액\n비고\n복사용지\nA4 80g\n3\n24,500\n73,500\n보드마커\n4색\n10\n5,800\n58,000\n합계\n131,500'), want)
assert.equal(short('품명\n규격\n수량\n단가\n금액\n복사용지\nA4 80g\n3\n24,500\n73,500\n보드마커\n4색\n10\n5,800\n58,000\n합계\n131,500'), want)
// 단가가 수량보다 먼저 와도 금액을 보고 바로잡는다
const [swap] = parseItems('보드마커\t4색\t5800\t10\t58000').items
assert.deepEqual([swap.qty, swap.price], [10, 5800])
// 금액이 맞지 않는 줄은 넣지 않는다
assert.equal(parseItems('품명\t규격\t수량\t단가\t금액\n밀린줄\t4색\t10\t5,800\t99').items.length, 0)
assert.equal(moneyText(160300), '금160,300원(금일십육만삼백원)')
// 짧은 규격이 앞에 있어도 단위 말을 단위로 읽는다
const [bag] = parseItems('비닐봉투\t대형\t묶음\t2\t3000').items
assert.deepEqual([bag.spec, bag.unit], ['대형', '묶음'])

// 맨 앞 칸이 빈 줄: 탭을 지우면 열이 한 칸씩 밀린다
assert.equal(parseItems('번호\t품명\t수량\t단가\n\t복사용지\t3\t24500').items[0]?.price, 24500)
