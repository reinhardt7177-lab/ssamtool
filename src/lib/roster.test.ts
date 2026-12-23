import assert from 'node:assert'
import { parseRoster } from './roster'

const p = (t: string) => parseRoster(t).map(s => s.no + s.name).join(',')
assert.equal(p('4\t2\t1\t김하늘\n4\t2\t2\t이도윤'), '1김하늘,2이도윤') // 학년·반이 아니라 이름 바로 앞이 번호
assert.equal(p('번호\t이름\n3\t김하늘\n7\t이도윤'), '3김하늘,7이도윤')
assert.equal(p('1 김하늘\n1 이도윤'), '1김하늘,2이도윤') // 번호가 겹치면 다시 매긴다
