import assert from 'node:assert'
import { readRecords } from './read'

const a = readRecords('번호\t일자\t영역\t주제\t시수\n3\t2026-11-05\t재난안전\t지진 대피 훈련\t2\n4\t2026. 11. 6.\t\t자전거 안전하게 타기\t1\n5\t없음\t\t메모\t1')
assert.equal(a.skipped, 1)
assert.deepEqual(a.got.map(r => [r.date, r.area, r.topic, r.hours]), [['2026-11-05', 'disaster', '지진 대피 훈련', 2], ['2026-11-06', 'traffic', '자전거 안전하게 타기', 1]])
assert.deepEqual(readRecords('2026-11-05\t재난안전\t화재 대피\t1\t학교 행사').got[0], { date: '2026-11-05', area: 'disaster', topic: '화재 대피', hours: 1, via: '학교 행사' })
assert.equal(readRecords('2026-13-05\t재난안전\t화재\t1').skipped, 1)
