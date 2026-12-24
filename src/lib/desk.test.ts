import assert from 'node:assert'
import { dropPage, moveFile, placePage, ratio, shiftPage, used, type Desk } from './desk'

const pg = (id: number, fid: number, rot = 0) => ({ id, fid, w: 100, h: 200, rot })
const d: Desk = { files: [{ id: 1, name: 'ㄱ' }, { id: 2, name: 'ㄴ' }, { id: 3, name: 'ㄷ' }], pages: [pg(11, 1), pg(21, 2), pg(22, 2), pg(31, 3)] }
const see = (x: Desk) => used(x).map(f => f.name + x.pages.filter(p => p.fid === f.id).map(p => p.id).join(',')).join(' ')

assert.equal(see(placePage(d, 31, 21, true)), 'ㄱ11 ㄴ21,31,22') // 다른 파일 옆에 놓으면 그 파일의 쪽이 되고, 쪽이 없는 파일은 사라진다
assert.equal(see(placePage(d, 22, 21, false)), 'ㄱ11 ㄴ22,21 ㄷ31')
assert.equal(see(shiftPage(d, 21, -1)), 'ㄱ11,21 ㄴ22 ㄷ31') // 파일의 맨 앞쪽은 먼저 앞 파일로 들어간다
assert.equal(see(shiftPage(d, 11, -1)), see(d))
assert.deepEqual(shiftPage(d, 21, -1, true).pages.map(p => p.id), [21, 11, 22, 31])
assert.equal(see(moveFile(d, 3, 0)), 'ㄷ31 ㄱ11 ㄴ21,22')
assert.equal(see(moveFile(d, 1, 2)), 'ㄴ21,22 ㄷ31 ㄱ11')
assert.equal(see(dropPage(d, 11)), 'ㄴ21,22 ㄷ31')
assert.deepEqual([ratio(pg(1, 1)), ratio(pg(1, 1, 90))], [.5, 2])
