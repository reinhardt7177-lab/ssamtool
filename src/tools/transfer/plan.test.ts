import assert from 'node:assert'
import { fromOld, legsOf, LEGS, workday } from './plan'

assert.equal(workday('2027-03-10', -3), '2027-03-05') // 주말을 건너뛴다
assert.equal(workday('2027-03-02', -1), '2027-02-26') // 삼일절도 건너뛴다
assert.equal(workday('2027-03-13', 0), '2027-03-13')
// 예전 기록 옮기기
const b = fromOld({ kind: 'out', name: '한유나', date: '2027-03-18', done: { in0: true, out0: true, out7: true, out3: false }, memo: '교무실 내선 123' }, '2027-03-10')
assert.deepEqual(b.people.map(p => [p.kind, p.name, Object.keys(p.done).sort()]), [['in', '', ['0-0']], ['out', '한유나', ['0-0', '2-1', '3-0']]])
assert.equal(b.memo, '교무실 내선 123')
assert.equal(fromOld(null, '2027-03-10').people.length, 1)
// 옮길 자리가 모두 실제 할 일을 가리킨다
for (const kind of ['in', 'out'] as const) {
  const all = fromOld({ kind, done: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`${kind}${i}`, true])) }, '2027-03-10').people[0]
  const ids = legsOf(all, {}).flatMap(l => l.tasks.map(t => t.id))
  assert.ok(Object.keys(all.done).every(x => ids.includes(x)), kind)
  assert.equal(new Set(LEGS[kind].flatMap(l => l[2].map(t => t[0]))).size, ids.length)
}
