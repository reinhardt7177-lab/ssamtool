import assert from 'node:assert'
import { addRow, ems, fillLine, fitSize, readList } from './face'

const t = readList('4학년 2반 명단\n번호\t성명\t학년\n1\t김하늘\t4\n2\t이도윤\t4\n')
assert.deepEqual(t.headers, ['번호', '이름', '학년'])
assert.equal(t.rows.length, 2)
assert.equal(fillLine('{학년}학년 {반}반 {번호}번', t, t.rows[1]), '4학년 2번') // 반 열이 없으면 "반"도 빠진다
assert.deepEqual(readList('김하늘\n이도윤').rows, [['1', '김하늘'], ['2', '이도윤']])
assert.deepEqual(readList('품명\t위치\n가위\t1번 서랍\n풀\t2번 서랍').headers, ['품명', '위치'])
assert.deepEqual(readList('색연필 상자\n가위').rows.map(r => r[1]), ['색연필 상자', '가위'])
assert.deepEqual(addRow(t, '박서연').rows[2], ['3', '박서연', '4'])
assert.ok(fitSize('남궁하늘별', 60, 20) * ems('남궁하늘별') <= 60)
assert.equal(fitSize('김', 60, 20), 20)
