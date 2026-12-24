import assert from 'node:assert'
import { apply, check, moneyToHangul } from './rules'

const fix = (t: string) => apply(t, check(t).filter(i => i.level === 'fix' && i.after !== null))
assert.equal(fix('일시: 2026년 11월 20일 오전 9시~오후 3시'), '일시: 2026. 11. 20. 09:00~15:00  끝.')
assert.equal(moneyToHangul(1_680_000), '일백육십팔만')
// "끝."과 "예)"는 항목 기호가 아니다. "20시수"는 시각이 아니다
const t = '1. 관련: 가나다\n  가. 20시수 편성\n예) 보기\n끝.'
assert.equal(fix(t), t)

// 쉬운 말: 활용형에 맞게 고치고, 다른 낱말 속 글자는 건드리지 않는다
const plain = (s: string) => apply(s, check(s).filter(i => i.rule === '쉬운 말' && i.after !== null))
for (const [a, b] of [['송부하여 주시기', '보내 주시기'], ['송부합니다', '보냅니다'], ['송부하고', '보내고'], ['송부하였습니다', '보냈습니다'], ['송부드립니다', '보내 드립니다'], ['송부 바랍니다', '보내 주시기 바랍니다'], ['자료 송부', '자료 보냄'], ['금일 회의', '오늘 회의'], ['구비 서류', '갖출 서류']]) assert.equal(plain(a), b)
for (const s of ['연구비 서류', '입금일을', '도시건설', '발송부서', '설명일', '일기 제출한', '목적의 조치']) assert.equal(plain(s), s)
