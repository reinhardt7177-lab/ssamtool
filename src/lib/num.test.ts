import assert from 'node:assert'
import { calc } from './num'

assert.deepEqual(['24,500원', '4*28', '4 × 28', '4*', '1.5', '1.', '', '세 개', '2*3*4'].map(calc), [24500, 112, 112, 4, 1.5, 1, 0, 0, 24])
