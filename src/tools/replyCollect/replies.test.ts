import assert from 'node:assert'
import { moveAnswers, readPaste, readReplies } from './replies'

const roster = [{ no: 1, name: '김하늘' }, { no: 2, name: '이도윤' }, { no: 3, name: '박서연' }], options = ['동의', '동의하지 않음']
const r = readReplies('타임스탬프\t이름\t응답\n1/5\t김하늘\t동의\n1/5\t이도윤\t동의하지 않습니다\n1/5\t박서연\t동의하지 않음\n1/5\t홍길동\t동의', roster, options)
assert.deepEqual(r.got, { 1: 0, 2: 1, 3: 1 })
assert.equal(r.lost.length, 1)
assert.deepEqual(readReplies('김하늘 불참', roster, ['참가', '생각 중']).got, {}) // 부정 선택지가 없으면 맞추지 않는다
assert.equal(readPaste('김하늘\t동의', roster, options)?.kind, 'replies')
assert.equal(readPaste('1\t최지호\n2\t정하은', roster, options)?.kind, 'roster')
assert.equal(readPaste('123\n456', roster, options), null)

// 이름이 다른 이름에 들어 있거나 같은 학생이 둘일 때
const twins = [{ no: 1, name: '이도' }, { no: 2, name: '이도윤' }, { no: 3, name: '김민지' }, { no: 4, name: '김민지' }]
assert.deepEqual(readReplies('이도윤\t동의\n이도\t동의하지 않음\n4\t김민지\t동의', twins, options).got, { 1: 1, 2: 0, 4: 0 })
assert.equal(readReplies('김민지\t동의', twins, options).lost.length, 1)
// 선택지: 차례를 바꾸면 따라가고, 글자만 고치면 남고, 없앤 것만 비운다
assert.deepEqual(moveAnswers({ 1: 0, 2: 1 }, ['참가', '불참'], ['불참', '참가']), { 1: 1, 2: 0 })
assert.deepEqual(moveAnswers({ 1: 0, 2: 1 }, ['참가', '불참'], ['참가', '참가 안 함']), { 1: 0, 2: 1 })
assert.deepEqual(moveAnswers({ 1: 0, 2: 1 }, ['참가', '불참'], ['참가', '미정', '나중에']), { 1: 0 })
