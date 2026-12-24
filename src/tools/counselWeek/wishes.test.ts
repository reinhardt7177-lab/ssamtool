import assert from 'node:assert'
import { dropWish, readWishes, setWish } from './wishes'

const dates = ['2027-01-11', '2027-01-12', '2027-01-13']
const text = '이름\t희망\n김하늘\t월, 화\t15시 이후\t대면\n\n김하늘\t수\t\t전화\n이도윤 어머니 | 아무 때나 | 전화'
const w = readWishes(text, dates)
assert.deepEqual(w.map(x => [x.name, x.wish, x.line]), [['김하늘', '월, 화 15시 이후 대면', 1], ['김하늘(2)', '수 전화', 3], ['이도윤', '아무 때나 전화', 4]])
const t = setWish(text, w[1], '화 16시 이후')
assert.equal(readWishes(t, dates)[1].req.from, 960)
assert.equal(readWishes(t, dates)[0].wish, '월, 화 15시 이후 대면') // 다른 가정은 그대로
assert.deepEqual(readWishes(dropWish(text, w[0]), dates).map(x => x.name), ['김하늘', '이도윤'])
