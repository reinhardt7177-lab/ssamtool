import assert from 'node:assert'
import { assign, parseRequest, type Request, type Slot } from './schedule'

const dates = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'] // 월~금
const read = (l: string) => { const r = parseRequest(l, dates)!; return [r.name, r.days === 'any' ? 'any' : r.days.map(d => d.slice(8)).join(','), r.from, r.to] }
assert.deepEqual(read('김하늘어머니\t11월 24일\t3시~4시'), ['김하늘', '24', 900, 960]) // '11월'의 월을 월요일로 읽지 않는다
assert.deepEqual(read('이도윤\t월화수\t15시 이후'), ['이도윤', '23,24,25', 900, null])
assert.deepEqual(read('박서연\t11/24~11/25'), ['박서연', '24,25', null, null]) // 날짜 범위를 시간으로 읽지 않는다
assert.deepEqual(read('최지호 | 월, 수 | 14:30~15:30 | 전화'), ['최지호', '23,25', 870, 930])

// 모두 들어갈 방법이 있으면 찾는다: A가 s2를 먼저 잡아도 s3으로 비켜 준다
const slots = ['s1', 's2', 's3'].map((id, i) => ({ id, date: dates[0], start: 900 + i * 20 })) as Slot[]
const req = (name: string, from: number, to: number): Request => ({ name, days: 'any', from, to, method: '대면', raw: '' })
const got = assign([req('A', 920, 960), req('B', 900, 940), req('C', 900, 940)], slots, 20)
assert.equal(new Set(Object.values(got)).size, 3)
assert.equal(got.A, 's3')
// 손으로 옮긴 자리는 지킨다
assert.equal(assign([req('A', 900, 960), req('B', 900, 960)], slots, 20, { B: 's1' }).B, 's1')
