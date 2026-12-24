// 실행: npm test
import assert from 'node:assert'
import { findChanges, mostYear, restDay, sameWeekday } from './rewrite.ts'

const text = `2026학년도 운영 계획
1. 기간: 2026. 11. 26.(목) ~ 11. 27.(금)
2. 근거: 교원연수 규정(2026.5.22.개정)
3. 작년(2025학년도) 결과 반영`
assert.equal(mostYear(text), 2026)
const c = findChanges(text, 2026, 2027)
const get = (f: string) => c.find(x => x.from === f)
assert.equal(get('2026. 11. 26.(목)')?.to, '2027. 11. 26.(금)')
assert.equal(get('11. 27.(금)')?.to, '11. 27.(토)')
assert.equal(get('2026학년도 운영')?.to, '2027학년도 운영')
assert.equal(c.find(x => x.from.startsWith('2026.5'))?.on, false)
assert.equal(c.find(x => x.from.startsWith('2025학년도'))?.to.startsWith('2026학년도'), true)
// 다른 해 날짜의 꼬리는 건드리지 않고, 다음 해 2월은 함께 올린다
const d = findChanges(`2026학년도 계획
규정(2024. 5. 22.(수) 개정)
졸업식: 2027. 2. 12.(금)
개학 2. 3.(화)`, 2026, 2027)
assert.equal(d.some(x => x.from.includes('5. 22.')), false)
assert.equal(d.find(x => x.from.startsWith('2027. 2. 12.'))?.to, '2028. 2. 12.(토)')
assert.equal(d.find(x => x.from === '2. 3.(화)')?.to, '2. 3.(목)')
console.log('ok', c.map(x => `${x.from} → ${x.to}${x.on ? '' : ' (끔)'}`))

// 쉬는 날이 된 날짜 찾기와 같은 요일로 옮기기
const e = findChanges('2026학년도 계획\n체험: 4. 24.(금)\n캠프: 2026. 4. 25.(토)\n어린이날 행사: 2026. 5. 4.(월)\n평일: 4. 21.(화)', 2026, 2027)
const at = (f: string) => e.find(x => x.from === f)!
assert.equal(restDay(at('4. 24.(금)')), '토요일')
assert.equal(sameWeekday(at('4. 24.(금)')), '4. 23.(금)')
assert.equal(restDay(at('2026. 4. 25.(토)')), '') // 원래 주말이던 일정은 묻지 않는다
assert.equal(restDay(at('4. 21.(화)')), '')
assert.equal(at('2026. 5. 4.(월)').date, '2027-05-04')
assert.equal(sameWeekday(at('2026. 5. 4.(월)')), '2027. 5. 10.(월)') // 5. 3.은 노동절 대체공휴일
