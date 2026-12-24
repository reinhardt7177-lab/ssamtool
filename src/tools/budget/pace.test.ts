import assert from 'node:assert'
import { isLate, rate, readBudget, yearPace } from './pace'

const got = readBudget('2026학년도 예산 집행\t\t\t\t\n예산과목\t세부사업\t예산현액\t지출액\t예산잔액\t집행률\n201\t도서 구입\t1,200,000\t310,000\t890,000\t25.8\n201\t도서 구입\t100\t0\t100\t0\n\t합 계\t1,200,100\t310,000\t890,100\t25')
assert.deepEqual(got, [{ name: '도서 구입', budget: 1200000, spent: 310000 }, { name: '도서 구입 (2)', budget: 100, spent: 0 }])
assert.equal(readBudget('세부사업\t예산액\t집행액\n가\t10\t5').length, 1)
assert.deepEqual(readBudget('사업\t예산\t지출\n가\t10\t5'), [{ name: '가', budget: 10, spent: 5 }])
assert.deepEqual(readBudget('이름\t번호\n가\t1'), [])
assert.equal(yearPace('2026-03-01').at, 0)
assert.deepEqual([yearPace('2027-02-28').year, yearPace('2027-02-28').left], [2026, 1])
assert.equal(Math.round(yearPace('2026-12-24').at), 82)
assert.equal(rate({ name: '', budget: 0, spent: 5 }), 0)
const r = { name: '', budget: 100, spent: 50 }
assert.deepEqual([isLate(r, 0, 82, 10), isLate(r, 30, 82, 10), isLate(r, 0, 55, 10)], [true, false, false])
