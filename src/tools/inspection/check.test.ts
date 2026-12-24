import assert from 'node:assert'
import { check } from './check'
import { SAMPLE_ITEMS } from '../pumui/items'

const f = { title: '물품 구입', vendor: '한빛문구', delivered: '2026. 11. 10.', checked: '2026. 11. 10.', inspector: '교사 김하늘', witness: '주무관 이바다' }
const see = (p = {}, items = SAMPLE_ITEMS) => check({ ...f, ...p }, items).map(m => m.p)
assert.deepEqual(see(), [])
assert.deepEqual(see({ checked: '2026. 11. 9.' }), ['checked'])
assert.deepEqual(see({ vendor: '', inspector: '교사 ○○○' }), ['vendor', 'inspector'])
assert.deepEqual(see({ delivered: '2026. 11. 7.' }), ['delivered']) // 토요일
assert.deepEqual(see({}, []), ['rows.0.name'])
assert.equal(check({ ...f, title: '' }, SAMPLE_ITEMS)[0].text, '건명을 써 주세요')
