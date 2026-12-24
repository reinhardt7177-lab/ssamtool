// 실행: npm test
import assert from 'node:assert'
import { count, lineOf, students, tally, toRecords } from './stats.ts'

const recs = toRecords(['번호', '이름', '일자', '출결구분', '사유'], [
  ['1', '김하늘', '2026-03-04', '결석', '질병'],
  ['2', '이도윤', '2026.4.2.', '지각', '미인정'],
  ['1', '김하늘', '4/15', '결석', '인정(체험학습)'],
  ['3', '박서연', '2026-04-20', '출석', ''],
])
assert.equal(recs.length, 3)
assert.equal(recs[1].reason, '미인정')
assert.equal(recs[2].reason, '인정')
assert.equal(count(recs, r => `${r.month}`).get('4'), 2)
assert.deepEqual([recs[0].year, recs[0].month, recs[0].day], [2026, 3, 4]); assert.deepEqual([recs[2].year, recs[2].month, recs[2].day], [0, 4, 15])
const one = toRecords(['번호', '이름', '일자', '구분', '일수'], [['5', '정하은', '2026. 6. 23.', '질병결석', '1'], ['5', '정하은', '2026-06-04', '질병결석', '2'], ['5', '정하은', '2027-01-05', '미인정지각', '1'], ['2', '이도윤', '', '기타조퇴', '']])
assert.equal(tally(one), '결석 3일, 지각 1번, 조퇴 1번')
assert.deepEqual(students(one).map(s => s.name), ['이도윤', '정하은'])
assert.equal(lineOf(students(one)[1].recs), '질병결석 3일(6. 4.부터 2일, 6. 23.), 미인정지각 1번(1. 5.)')
assert.equal(lineOf(students(one)[0].recs), '기타조퇴 1번(날짜 없음)')
