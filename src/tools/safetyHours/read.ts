import { AREAS, findArea, VIA } from './areas'

export interface Got { date: string; area: string; topic: string; hours: number; via: string }
const isNum = (c: string) => /^\d+(\.\d+)?$/.test(c)

// 엑셀·나이스에서 복사한 줄에서 날짜, 영역, 주제, 시수를 찾는다. 못 찾은 줄은 세어서 알려 준다
export function readRecords(text: string): { got: Got[]; skipped: number } {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim()).map(l => l.split('\t').map(c => c.trim()))
  const at = lines.findIndex(c => c.length > 1 && c.some(x => /^(일자|날짜|실시일|교육일)/.test(x))) // 열 이름 줄
  const iHours = at < 0 ? -1 : lines[at].findIndex(x => /시수|차시|시간/.test(x))
  const got: Got[] = []
  let skipped = 0
  lines.slice(at + 1).forEach(cells => {
    const line = cells.join('\t'), d = line.match(/(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/)
    const area = AREAS.find(a => cells.includes(a.name))?.id ?? findArea(line) // 영역 이름이 칸에 그대로 있으면 주제 낱말보다 먼저
    if (!d || !area || +d[2] < 1 || +d[2] > 12 || +d[3] < 1 || +d[3] > 31) { skipped++; return }
    const hours = Number(iHours >= 0 ? cells[iHours]?.match(/\d+(\.\d+)?/)?.[0] : cells.filter(isNum).pop() ?? line.match(/(\d+)\s*(?:차시|시간)/)?.[1]) || 1
    const topic = cells.filter(c => c && !isNum(c) && !/^\d+\s*(차시|시간)$/.test(c) && !/\d{4}\s*[-./년]/.test(c) && !VIA.includes(c) && !AREAS.some(a => c === a.name || (a.keys.test(c) && c.length <= 4))).sort((a, b) => b.length - a.length)[0]
    got.push({ date: `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}`, area, topic: topic ?? AREAS.find(a => a.id === area)!.name, hours, via: VIA.find(v => line.includes(v.slice(0, 4))) ?? VIA[2] })
  })
  return { got, skipped }
}
