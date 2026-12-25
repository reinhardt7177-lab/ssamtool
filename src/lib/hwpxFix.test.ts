import assert from 'node:assert'
import { fixFont, fixLogo, fixPage, fixTables, noBlack } from './hwpxFix'

const char = '<hh:charPr id="0" height="1000" shadeColor="none"><hh:underline type="NONE"/><hh:strikeout shape="NONE" color="#000000"/></hh:charPr>'
const none = '<hc:fillBrush><hc:winBrush faceColor="none" hatchColor="#999999" alpha="0"/></hc:fillBrush>'
const head = noBlack(`<hh:borderFill id="1">${none}</hh:borderFill><hh:borderFill id="3"><hc:fillBrush><hc:winBrush faceColor="#F0F0F0"/></hc:fillBrush></hh:borderFill><hh:charProperties itemCnt="1">${char}</hh:charProperties><hh:paraProperties itemCnt="1"><hh:paraPr id="0"><hh:align horizontal="JUSTIFY"/></hh:paraPr></hh:paraProperties>`)
assert.ok(!/none|strikeout/.test(head) && head.includes('#F0F0F0')) // 진짜 색은 남긴다
assert.ok(noBlack('<hh:strikeout shape="SOLID" color="#000000"/>').includes('SOLID')) // 진짜 취소선도 남긴다

const tc = '<hp:tc borderFillIDRef="3"><hp:p paraPrIDRef="0"><hp:run charPrIDRef="0"/></hp:p><hp:cellSz width="5" height="5"/></hp:tc>'
const table = `<hp:tbl id="1" borderFillIDRef="3"><hp:sz width="10" height="5"/>${tc}${tc}</hp:tbl>`
const cell = (align: 'CENTER' | 'LEFT', bold: boolean) => ({ w: 70, h: 9, align, size: 1050, bold, mid: true })
const r = fixTables(head, table, [{ w: 140, h: 9, cells: [cell('CENTER', true), cell('LEFT', false)] }])
assert.ok(r.section.startsWith('<hp:tbl id="1" borderFillIDRef="1"><hp:sz width="140" height="9"/>')) // 표 전체의 회색을 뺀다
assert.deepEqual([...r.section.matchAll(/ (?:paraPr|charPr)IDRef="(\d)"/g)].map(m => m[1]), ['1', '1', '2', '2'])
assert.ok(r.header.includes('<hh:charProperties itemCnt="3">') && r.header.includes('<hh:charPr id="1" height="1050"><hh:bold/>') && r.header.includes('horizontal="CENTER"'))
assert.equal(fixTables(head, table, []).section, table) // 짝이 안 맞으면 그대로 둔다
assert.ok(!fixPage('<hp:pagePr><hp:margin left="1"/></hp:pagePr><hp:linesegarray><hp:lineseg/></hp:linesegarray>').includes('lineseg'))

const pic = '<hp:pic id="0" textWrap="TOP_AND_BOTTOM"><hp:sz width="6000" height="2600"/><hp:pos treatAsChar="1" flowWithText="1" allowOverlap="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/></hp:pic>'
const moved = fixLogo(`${pic}<hp:tbl id="1">${pic}</hp:tbl>`)
assert.ok(moved.startsWith('<hp:pic id="0" textWrap="IN_FRONT_OF_TEXT">') && moved.includes('horzAlign="RIGHT" vertOffset="3300"'))
assert.ok(moved.endsWith(`<hp:tbl id="1">${pic}</hp:tbl>`)) // 표 안의 서명은 그대로
assert.equal(fixFont('<hh:font id="1" face="함초롬바탕"/>'), '<hh:font id="1" face="맑은 고딕"/>')
