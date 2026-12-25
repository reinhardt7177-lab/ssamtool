import assert from 'node:assert'
import { CUT, fixCuts, fixFont, fixLogo, fixPage, fixRules, fixTables, noBlack, RULE } from './hwpxFix'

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

const rh = '<hh:borderFills itemCnt="1"><hh:borderFill id="1"></hh:borderFill></hh:borderFills><hh:paraProperties itemCnt="1"><hh:paraPr id="0"><hc:prev value="0"/><hc:next value="2400"/><hh:border borderFillIDRef="1"/></hh:paraPr></hh:paraProperties>'
const para = (t: string, id = 0) => `<hp:p id="1" paraPrIDRef="${id}"><hp:run><hp:t>${t}</hp:t></hp:run></hp:p>`
const ruled = fixRules(rh, para('앞') + para(RULE + '날짜') + para('뒤') + para('끝'))
assert.equal(ruled.section, para('앞') + para('날짜', 1) + para('뒤', 2) + para('끝')) // 표시 글자는 남기지 않는다
assert.ok(ruled.header.includes('<hh:paraPr id="1"><hc:prev value="0"/><hc:next value="0"/><hh:border borderFillIDRef="2"/>')) // 줄
assert.ok(ruled.header.includes('<hh:paraPr id="2"><hc:prev value="2400"/>') && ruled.header.includes('borderFills itemCnt="2"') && ruled.header.includes('paraProperties itemCnt="3"')) // 간격은 다음 문단으로
assert.equal(fixRules(rh, para('앞')).header, rh)
const twice = fixRules(rh.replace('<hc:prev value="0"/>', '<hp:case><hc:prev value="0"/></hp:case><hp:default><hc:prev value="0"/></hp:default>'), para(RULE) + para('뒤')).header
assert.ok(twice.includes('<hh:paraPr id="2"><hp:case><hc:prev value="1200"/></hp:case><hp:default><hc:prev value="2400"/>'))

const cutHead = '<hh:tabProperties itemCnt="1"><hh:tabPr id="0"/></hh:tabProperties><hh:paraProperties itemCnt="1"><hh:paraPr id="0" tabPrIDRef="0"><hh:align horizontal="CENTER"/></hh:paraPr></hh:paraProperties>'
const cut = fixCuts(cutHead, para('앞') + para(CUT + '자르는 선'))
assert.ok(cut.header.includes('<hh:paraPr id="1" tabPrIDRef="1"><hh:align horizontal="LEFT"/>') && cut.header.includes('tabProperties itemCnt="2"') && cut.header.includes('pos="49324" type="RIGHT"'))
assert.ok(cut.section.startsWith(para('앞')) && !cut.section.includes(CUT) && /<hp:t><hp:tab [^>]*> 자르는 선 <hp:tab [^>]*><\/hp:t>/.test(cut.section))
assert.equal(fixCuts(cutHead, para('앞')).header, cutHead)
