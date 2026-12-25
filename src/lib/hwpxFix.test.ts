import assert from 'node:assert'
import { noBlack } from './hwpxFix'

const char = '<hh:charPr id="0" height="1000" shadeColor="none"><hh:underline type="NONE"/><hh:strikeout shape="NONE" color="#000000"/></hh:charPr>'
const none = '<hc:fillBrush><hc:winBrush faceColor="none" hatchColor="#999999" alpha="0"/></hc:fillBrush>'
const head = noBlack(`<hh:borderFill id="1">${none}</hh:borderFill><hh:borderFill id="3"><hc:fillBrush><hc:winBrush faceColor="#F0F0F0"/></hc:fillBrush></hh:borderFill><hh:charProperties itemCnt="1">${char}</hh:charProperties><hh:paraProperties itemCnt="1"><hh:paraPr id="0"><hh:align horizontal="JUSTIFY"/></hh:paraPr></hh:paraProperties>`)
assert.ok(!/none|strikeout/.test(head) && head.includes('#F0F0F0')) // 진짜 색은 남긴다
assert.ok(noBlack('<hh:strikeout shape="SOLID" color="#000000"/>').includes('SOLID')) // 진짜 취소선도 남긴다
