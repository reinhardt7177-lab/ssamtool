import assert from 'node:assert'
import { apply, check, moneyToHangul } from './rules'

const fix = (t: string) => apply(t, check(t).filter(i => i.level === 'fix' && i.after !== null))
assert.equal(fix('일시: 2026년 11월 20일 오전 9시~오후 3시'), '일시: 2026. 11. 20. 09:00~15:00  끝.')
assert.equal(moneyToHangul(1_680_000), '일백육십팔만')
// "끝."과 "예)"는 항목 기호가 아니다. "20시수"는 시각이 아니다
const t = '1. 관련: 가나다\n  가. 20시수 편성\n예) 보기\n끝.'
assert.equal(fix(t), t)
