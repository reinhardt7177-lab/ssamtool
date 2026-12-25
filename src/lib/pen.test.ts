import assert from 'node:assert/strict'
import { bare, items, join } from './paper'
import { check as gongmun, attachName, tidy } from '../tools/gongmunDraft/check'
import { draftText, mark } from '../tools/gongmunDraft/draft'
import { check as minutes } from '../tools/minutes/check'
import { check as report } from '../tools/report/check'
import { surveyStats } from '../tools/report/survey'

// 여러 줄 칸: 예전 글의 빈 줄은 버리고, 막 만든 빈 줄은 지킨다
assert.deepEqual(items('가\n\n나\n'), ['가', '나'])
assert.deepEqual(items(join(['가', ''])), ['가', ''])
assert.deepEqual(items(join([''])), [''])
assert.deepEqual(items(join([])), [])
// 붙여넣은 번호는 떼고 날짜는 지킨다
assert.deepEqual(['가. 일시: 9시', '1) 장소', '- 준비물', '12. 24.(목) 회의', '다. 대상'].map(bare), ['일시: 9시', '장소', '준비물', '12. 24.(목) 회의', '대상'])

// 공문
const on = new Date(2026, 11, 24)
const g = { to: '내부결재', title: '계획', related: '가나초-1(2026. 12. 1.)', purpose: '실시하고자 합니다.', items: '일시: 2027. 1. 15.(금) 09:00', more: '', attach: '' }
assert.deepEqual(gongmun(g, on), [])
assert.equal(tidy('일시: 2027년 1월 15일 오전 9시~오후 3시'), '일시: 2027. 1. 15. 09:00~15:00')
assert.equal(tidy('붙임 자료'), '붙임 자료')
assert.equal(attachName('운영 계획서 1부.  끝.'), '운영 계획서')
assert.equal(gongmun({ ...g, items: '일시: 2027. 1. 15.(목)' }, on)[0].fix?.value, '일시: 2027. 1. 15.(금)')
assert.equal(gongmun({ ...g, items: '예산: 1,000원' }, on)[0].fix?.value, '예산: 금1,000원(금일천원)')
assert.equal(gongmun({ ...g, purpose: '자료를 송부합니다.' }, on)[0].soft, true)
assert.equal(gongmun({ ...g, items: join(['장소: 강당', '']) }, on)[0].p, 'items.1')
assert.equal(mark(14), '거')
assert.match(draftText({ to: '', title: '가', related: [], purpose: '합니다.', items: Array(15).fill('값'), more: [], attach: [] }), /거\. 값 {2}끝\.$/)

// 협의록·결과보고서
const m = { title: '협의회', date: '2026. 12. 24.(목) 15:00', place: '연구실', people: '5명', agenda: '안건', talk: '내용', decide: '제출: 12. 31.(목)까지', writer: '', appr: '', names: '' }
assert.deepEqual(minutes(m, '가나초등학교'), [])
assert.match(minutes({ ...m, decide: '제출: 12. 18.(금)까지' }, '가나초등학교')[0].text, /회의 날보다 앞/)
assert.equal(minutes({ ...m, agenda: '' }, '○○초등학교').map(x => x.p).join(), 'agenda.0,school.name')
const r = { title: '결과', period: '2026. 12. 18.(금)', target: '4학년', did: '탐구', good: '', next: '', survey: '' }
assert.deepEqual(report(r, '가나초등학교'), [])
assert.ok(report({ ...r, period: '2026. 12. 18.(목)' }, '가나초등학교')[0].fix)
assert.deepEqual(surveyStats('이름\t만족도\n김\t예\n이\t예\n박\t아니요').map(s => [s.q, s.answers]), [['만족도', [['예', 2], ['아니요', 1]]]])
