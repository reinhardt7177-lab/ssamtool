import assert from 'node:assert'
import { flat } from './cells'

assert.equal(flat('이름\t비고\r\n김하늘\t"첫 줄\n둘째 ""줄"""\n이도윤\t없음'), '이름\t비고\n김하늘\t첫 줄 둘째 "줄"\n이도윤\t없음')
assert.equal(flat('가\t"그대로"\n나\t"따옴표'), '가\t"그대로"\n나\t"따옴표')
assert.equal(flat('"여러 줄\n인 글"'), '"여러 줄\n인 글"') // 표가 아닌 글은 건드리지 않는다
