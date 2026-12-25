import assert from 'node:assert/strict'
import { hex, writeDoc, type Para, type Side } from './hwpDoc'

assert.equal(hex('rgb(29, 58, 110)'), '#1D3A6E')
assert.equal(hex('rgba(0, 0, 0, 0)'), null)

const HEAD = '<hh:head><hh:fontfaces><hh:fontface lang="HANGUL" fontCnt="2"><hh:font id="0" face="함초롬돋움"/></hh:fontface></hh:fontfaces><hh:borderFills itemCnt="1"><hh:borderFill id="1"></hh:borderFill></hh:borderFills><hh:charProperties itemCnt="1"><hh:charPr id="0"></hh:charPr></hh:charProperties><hh:paraProperties itemCnt="1"><hh:paraPr id="0"></hh:paraPr></hh:paraProperties><hh:styles><hh:style id="3" paraPrIDRef="7" charPrIDRef="5"/></hh:styles></hh:head>'
const SEC = '<?xml version="1.0"?><hs:sec xmlns:hs="x"><hp:p id="0"><hp:run charPrIDRef="0"><hp:secPr><hp:pagePr><hp:margin left="1"/></hp:pagePr></hp:secPr><hp:ctrl><hp:colPr/></hp:ctrl></hp:run></hp:p></hs:sec>'
const para = (t: string, font = '맑은 고딕'): Para => ({ runs: [{ t, font, size: 16, color: '#111111' }], align: 'CENTER', lh: 150, prev: 10, left: 0, indent: 0, size: 16, font })
const line: Side = { style: 'solid', w: 1, color: '#6B7686' }, none: Side = { style: 'none', w: 0, color: '#000000' }
const cell = { cs: 1, rs: 1, h: 1500, bg: '#E6ECF5', sides: [line, line, none, line], pad: [8, 8, 4, 4], valign: 'CENTER' as const }
const { header, section } = writeDoc([para('제목 <1> & 2', 'HY헤드라인M'), { w: 3000, h: 1500, rows: 1, cols: 2, prev: 5, cells: [{ ...cell, x: 0, y: 0, w: 1000, paras: [para('일시')] }, { ...cell, x: 1, y: 0, w: 2000, bg: null, paras: [para('내용')] }] }, para('제목 <1> & 2', 'HY헤드라인M')], HEAD, SEC)

assert.match(section, /제목 &lt;1&gt; &amp; 2/)
assert.equal(section.match(/<hp:secPr>/g)?.length, 1)             // 쪽 설정은 첫 문단에 한 번만
assert.match(section, /left="5102"/)
assert.deepEqual([...section.matchAll(/<hp:cellSz width="(\d+)"/g)].map(m => m[1]), ['1000', '2000'])
assert.match(header, /face="HY헤드라인M"/)
assert.match(header, /<hh:style id="3" paraPrIDRef="0" charPrIDRef="0"\/>/)
// 공문서: 좌우 20mm 여백, 쪽 번호, 0.12mm 선
const off = writeDoc([{ w: 1000, h: 1500, rows: 1, cols: 1, prev: 0, cells: [{ ...cell, x: 0, y: 0, w: 1000, paras: [para('일시')] }] }], HEAD, SEC, true)
assert.match(off.section, /left="5669"/); assert.match(off.section, /<hp:pageNum /); assert.match(off.header, /width="0\.12 mm" color="#6B7686"/)
// 쓰인 번호는 모두 목록에 있고, 목록의 번호는 이어진다
for (const [tag, ref, from] of [['charPr', 'charPrIDRef', 0], ['paraPr', 'paraPrIDRef', 0], ['borderFill', 'borderFillIDRef', 1]] as const) {
  const ids = [...header.matchAll(new RegExp(`<hh:${tag} id="(\\d+)"`, 'g'))].map(m => +m[1])
  assert.deepEqual(ids, ids.map((_, i) => i + from), tag)
  for (const m of section.matchAll(new RegExp(` ${ref}="(\\d+)"`, 'g'))) assert.ok(ids.includes(+m[1]), `${tag} ${m[1]}`)
}
// 한 쪽을 넘을 만한 표는 쪽에서 나뉘어야 한다 (글자처럼 붙이면 넘친 줄이 한글에서 안 보인다)
const tall = (h: number) => writeDoc([{ w: 1000, h, rows: 1, cols: 1, prev: 0, top: true, cells: [{ ...cell, x: 0, y: 0, w: 1000, paras: [para('연번')] }] }], HEAD, SEC, true).section
assert.ok(tall(90000).includes('treatAsChar="0"') && tall(90000).includes('repeatHeader="1"') && tall(1500).includes('treatAsChar="1"'))
