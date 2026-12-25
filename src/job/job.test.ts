import assert from 'node:assert/strict'
import { check } from '../tools/gongmunCheck/rules'
import { KINDS, docsOf, exampleJob, getter, missing, newJob, usedKeys } from './kinds'
import { cleanNum, dayText, fee, josa, schoolYear, showNum, sumOf, whenText } from './model'

assert.equal(dayText('2027-04-23'), '2027. 4. 23.(금)')
assert.equal(whenText('2027-04-23', '09:00', '15:00'), '2027. 4. 23.(금) 09:00~15:00')
assert.equal(whenText('', '', ''), '')
assert.deepEqual(check(`1. 일시: ${whenText('2027-04-23', '09:00', '15:00')}  끝.`).filter(i => i.level === 'fix'), [])
assert.equal(schoolYear('2028-02-10'), '2027'); assert.equal(schoolYear('2027-03-02'), '2027')
assert.equal(josa('현장체험학습', '을', '를'), '을'); assert.equal(josa('학예 발표회', '을', '를'), '를'); assert.equal(josa('과학관(대전)', '을', '를'), '을')
assert.equal(cleanNum('1,500원'), '1500'); assert.equal(cleanNum('1.5'), '1.5'); assert.equal(cleanNum('007'), '7'); assert.equal(showNum('450000'), '450,000'); assert.equal(showNum(''), '')

// 예시 업무: 합계와, 장소·날짜가 들어가는 서류 수
const ex = exampleJob(), docs = docsOf(ex), used = (k: string) => docs.filter(d => usedKeys(ex, d).has(k)).map(d => d.id)
assert.equal(sumOf(ex.items), 1_588_000)
assert.equal(sumOf(ex.items.filter(i => i.check)), 238_000)
assert.deepEqual(used('place'), ['plan', 'draft', 'letter', 'sign', 'report'])
assert.deepEqual(used('date'), ['plan', 'draft', 'letter', 'buy', 'sign', 'report'])
assert.deepEqual(docs.map(d => missing(ex, d)), [0, 0, 0, 0, 2, 0, 3])
// 한 서류에서만 비운 값은 그 서류의 빈칸으로만 센다
assert.deepEqual(docsOf(ex).map(d => missing({ ...ex, own: { plan: { place: '' } } }, d)), [1, 0, 0, 0, 2, 0, 3])
// 새 업무는 모든 종류가 그려지고 빈칸이 있다
for (const k of Object.values(KINDS)) assert.ok(docsOf(newJob(k.id)).every(d => missing(newJob(k.id), d) > 0), k.id)
// 손대지 않은 계획서 글은 기본 글로 채워지고, 일부러 비우면 빈칸이 된다. 전에 만든 업무도 같다
assert.match(getter(newJob('event'), 'plan', {})('aim'), /나누는 자리/)
assert.equal(getter({ ...ex, v: { ...ex.v, aim: '' } }, 'plan', {})('aim'), '')
// 강사 수당: 10만 원 × 2시간, 기타소득 8.8%
const t = fee(k => ({ lecturer: '홍길동', hours: '2', rate: '100000', tax: 'other' })[k] ?? '')
assert.deepEqual([t.amount, t.pay], [200_000, 182_400])
