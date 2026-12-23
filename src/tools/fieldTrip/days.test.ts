import assert from 'node:assert'
import { daysBetween, HOLIDAYS } from './days'

const school = (a: string, b: string) => daysBetween(a, b, {}).filter(d => d.kind === 'school').length
assert.equal(school('2027-02-08', '2027-02-12'), 3) // 설 연휴·대체공휴일을 뺀다
assert.equal(school('2026-09-28', '2026-09-28'), 1) // 2026 추석은 대체공휴일이 없다
assert.equal(daysBetween('2026-11-02', '2026-11-02', { '2026-11-02': '재량휴업일' })[0].kind, 'holiday')
// 표에 주말이 섞여 있으면 날짜를 잘못 옮긴 것이다
for (const d of Object.keys(HOLIDAYS)) assert.ok(![0, 6].includes(new Date(d + 'T12:00').getDay()), `${d} ${HOLIDAYS[d]}은(는) 주말`)
