import assert from 'node:assert/strict'
import { check } from './check'
import { findDates } from '../../lib/pen'
import { TEMPLATES, upgrade, type Letter } from './templates'

const school = { name: '가나초등학교', principal: '가나초등학교장', contact: '담임 김가나 · 전화 02-123-4567', logo: null }
const base: Letter = {
  title: '안내', body: '글', closing: '', rows: [{ label: '일시', value: '2027. 1. 15.(금) 09:00' }],
  reply: { enabled: true, title: '회신서', question: '', options: ['예'], fields: [], due: '2027. 1. 8.(금)' },
}
const on = '2026. 12. 24.(목)'
const run = (patch: Partial<Letter> = {}, date = on) => check({ ...base, ...patch }, school, date)
const due = (d: string) => ({ reply: { ...base.reply, due: d } })

assert.deepEqual(run(), [])
// 요일이 틀리면 그 글자만 고친 값을 준다
assert.equal(run(due('2027. 1. 8.(목)'))[0].fix?.value, '2027. 1. 8.(금)')
assert.equal(run({ rows: [{ label: '기간', value: '2027. 1. 11.(월)~1. 15.(목), 매주' }], reply: { ...base.reply, enabled: false } })[0].fix?.value, '2027. 1. 11.(월)~1. 15.(금), 매주')
// 해를 넘기는 날짜: 연도를 안 써도 다음 해 달력으로 본다
const issue = new Date(2026, 11, 24)
assert.deepEqual(findDates('12. 28.(월)~1. 5.(화)', issue).map(x => [x.d.getFullYear(), x.day]), [[2026, '월'], [2027, '화']])
assert.equal(findDates('1. 15.(금)', issue)[0].d.getFullYear(), 2027)
// 회신 기한의 앞뒤
assert.match(run(due('2027. 1. 15.(금)'))[0].text, /행사 날보다 늦/)
assert.match(run(due('2026. 12. 23.(수)'))[0].text, /발행일보다 앞/)
// 없는 날짜, 주말, 공휴일
assert.match(run(due('2027. 2. 30.(화)'))[0].text, /없는 날짜/)
assert.equal(run({ rows: [{ label: '일시', value: '2027. 1. 16.(토)' }] })[0].soft, true)
assert.match(run({ rows: [{ label: '일시', value: '2027. 3. 1.(월)' }] })[0].text, /쉬는 날/)
// 빈 줄은 넘어가고, 반만 쓴 줄은 알린다
assert.deepEqual(run({ rows: [...base.rows, { label: '', value: '' }] }), [])
assert.equal(run({ rows: [...base.rows, { label: '장소', value: '' }] })[0].p, 'rows.1.value')
// 일정표: 빈 줄은 넘어가고, 시간이나 활동이 빠진 줄은 알린다
assert.deepEqual(run({ plan: [{ time: '', what: '', where: '' }, { time: '09:00', what: '출발', where: '' }] }), [])
assert.deepEqual(run({ plan: [{ time: '', what: '출발', where: '' }] }).map(m => m.p), ['plan.0.time'])
// 예시 글에는 학교 정보 말고는 걸리는 것이 없어야 한다
for (const t of TEMPLATES.filter(t => t.id !== 'blank')) assert.deepEqual(check(t.letter, school, ''), [], t.id)
// 예전에 저장한 글(쉼표로 이은 글자)도 그대로 읽는다
const old = { ...base, reply: { ...base.reply, options: '동의합니다, 동의하지 않습니다', fields: '유의할 점(알레르기, 멀미 등), 비상 연락처' } }
assert.deepEqual(upgrade(old).reply.fields, ['유의할 점(알레르기, 멀미 등)', '비상 연락처'])
assert.deepEqual(upgrade(upgrade(old)).reply.options, ['동의합니다', '동의하지 않습니다'])
