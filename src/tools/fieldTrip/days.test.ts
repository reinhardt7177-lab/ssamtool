import assert from 'node:assert'
import { daysBetween, HOLIDAYS, knowsHolidays } from './days'

const school = (a: string, b: string) => daysBetween(a, b, {}).filter(d => d.kind === 'school').length
assert.equal(school('2027-02-08', '2027-02-12'), 3) // 설 연휴·대체공휴일을 뺀다
assert.equal(school('2026-09-28', '2026-09-28'), 1) // 2026 추석은 대체공휴일이 없다
assert.equal(daysBetween('2026-11-02', '2026-11-02', { '2026-11-02': '재량휴업일' })[0].kind, 'holiday')
assert.equal(school('2028-10-02', '2028-10-09'), 1) // 2028 추석과 개천절이 겹쳐 5일까지 쉬고 6일만 수업한다
assert.equal(school('2029-02-12', '2029-02-16'), 2) // 2029 설 연휴
assert.deepEqual(['2025-12-31', '2029-02-28', '2029-03-02'].map(knowsHolidays), [false, true, false])
for (const d of Object.keys(HOLIDAYS)) assert.ok(knowsHolidays(d))
// 표에 주말이 섞여 있으면 날짜를 잘못 옮긴 것이다
for (const d of Object.keys(HOLIDAYS)) assert.ok(![0, 6].includes(new Date(d + 'T12:00').getDay()), `${d} ${HOLIDAYS[d]}은(는) 주말`)
