// rhwp가 만든 HWPX를 한컴 한글에서 화면과 같게 보이도록 바로잡는다 (한글 2018에서 열어 보며 맞췄다)

// 한글 2018은 "색 없음"(none)을 검정으로 읽어 글 전체를 검은 바탕으로 덮고, 취소선도 켠다. 없음은 아예 적지 않는다
export const noBlack = (header: string) => header
  .replace(/<hc:fillBrush>\s*<hc:winBrush faceColor="none"[^>]*\/>\s*<\/hc:fillBrush>/g, '')
  .replace(/ shadeColor="none"/g, '')
  .replace(/<hh:strikeout shape="NONE"[^>]*\/>/g, '')

// 화면에서 잰 표: 칸은 문서에 나오는 차례. 길이는 한글 단위(1/7200인치)
export interface Cell { w: number; h: number; align: 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFY'; size: number; bold: boolean; mid: boolean }
export interface Grid { w: number; h: number; cells: Cell[] }

const setAttr = (tag: string, name: string, v: string | number) => tag.replace(new RegExp(` ${name}="[^"]*"`), ` ${name}="${v}"`)

// rhwp는 붙여넣은 표에서 칸 너비·정렬·굵기를 버리고, 머리칸 회색을 표 전체에 깐다. 잰 값으로 되돌린다
export function fixTables(header: string, section: string, grids: Grid[]): { header: string; section: string } {
  const tables = section.match(/<hp:tbl [\s\S]*?<\/hp:tbl>/g) ?? []
  const count = (t: string) => (t.match(/<hp:tc /g) ?? []).length
  if (tables.length !== grids.length || tables.some((t, i) => count(t) !== grids[i].cells.length)) return { header, section } // 짝이 안 맞으면 건드리지 않는다
  const plain = [...header.matchAll(/<hh:borderFill id="(\d+)"[\s\S]*?<\/hh:borderFill>/g)].find(m => !m[0].includes('fillBrush'))?.[1]

  // 기본 모양을 베껴 정렬·굵기만 바꾼 모양을 더하고 그 번호를 돌려준다
  const made = new Map<string, number>()
  const variant = (tag: 'charPr' | 'paraPr', key: string, change: (xml: string) => string) => {
    const had = made.get(tag + key)
    if (had !== undefined) return had
    const all = [...header.matchAll(new RegExp(`<hh:${tag} id="(\\d+)"[\\s\\S]*?</hh:${tag}>`, 'g'))], base = all.find(m => m[1] === '0')
    if (!base) return 0
    const id = Math.max(...all.map(m => +m[1])) + 1, list = tag === 'charPr' ? 'charProperties' : 'paraProperties'
    header = header.replace(`</hh:${list}>`, () => change(setAttr(base[0], 'id', id)) + `</hh:${list}>`)
      .replace(new RegExp(`<hh:${list} itemCnt="\\d+"`), `<hh:${list} itemCnt="${all.length + 1}"`)
    made.set(tag + key, id)
    return id
  }
  let t = 0
  section = section.replace(/<hp:tbl [\s\S]*?<\/hp:tbl>/g, table => {
    const g = grids[t++]
    let c = 0
    return table
      .replace(/^<hp:tbl [^>]*>/, tag => (plain ? setAttr(tag, 'borderFillIDRef', plain) : tag))
      .replace(/<hp:sz [^>]*>/, tag => setAttr(setAttr(tag, 'width', g.w), 'height', g.h))
      .replace(/<hp:tc [\s\S]*?<\/hp:tc>/g, tc => {
        const x = g.cells[c++]
        const para = variant('paraPr', x.align, xml => xml.replace(/horizontal="\w+"/g, `horizontal="${x.align}"`))
        const char = variant('charPr', `${x.size}${x.bold}`, xml => {
          const sized = setAttr(xml, 'height', x.size)
          return x.bold ? sized.replace(/<hh:underline/, '<hh:bold/><hh:underline') : sized
        })
        return setAttr(tc, 'hasMargin', 1).replace(/ vertAlign="\w+"/, ` vertAlign="${x.mid ? 'CENTER' : 'TOP'}"`).replace(/ paraPrIDRef="0"/g, ` paraPrIDRef="${para}"`).replace(/ charPrIDRef="0"/g, ` charPrIDRef="${char}"`)
          .replace(/<hp:cellSz [^>]*>/, tag => setAttr(setAttr(tag, 'width', x.w), 'height', x.h))
      })
  })
  return { header, section }
}

// 쪽 여백을 인쇄와 같게(좌우 18mm, 위아래 15mm) 하고, 옛 폭으로 잰 줄 자리는 지워 한글이 새로 재게 한다
export const fixPage = (section: string) => section
  .replace(/<hp:margin [^>]*\/>(?=\s*<\/hp:pagePr>)/, '<hp:margin header="0" footer="0" gutter="0" left="5102" right="5102" top="4252" bottom="4252"/>')
  .replace(/<hp:linesegarray>[\s\S]*?<\/hp:linesegarray>/g, '')

// 화면과 같은 글꼴로. 맑은 고딕이 없는 컴퓨터에서는 한글이 비슷한 고딕으로 바꿔 보여 준다
export const fixFont = (header: string) => header.replace(/ face="함초롬(?:바탕|돋움)"/g, ' face="맑은 고딕"')

// 표 밖의 그림은 학교 로고뿐이다: 글자처럼 넣지 않고 첫 줄 오른쪽 끝에 띄운다. 제목을 밀거나 가리지 않게 아래 끝을 첫 줄에 맞춘다
export const fixLogo = (section: string) => section.replace(/<hp:tbl [\s\S]*?<\/hp:tbl>|<hp:pic [\s\S]*?<\/hp:pic>/g, x => {
  if (x.startsWith('<hp:tbl')) return x
  const h = Number(x.match(/<hp:sz [^>]*height="(\d+)"/)?.[1] ?? 0)
  return setAttr(x, 'textWrap', 'IN_FRONT_OF_TEXT').replace(/<hp:pos [^>]*>/, tag => Object.entries({
    treatAsChar: 0, flowWithText: 0, allowOverlap: 1, vertRelTo: 'PAPER', horzRelTo: 'COLUMN', vertAlign: 'TOP', horzAlign: 'RIGHT', vertOffset: Math.max(1400, 5900 - h),
  }).reduce((t, [k, v]) => setAttr(t, k, v), tag))
})

// 문단 아래 굵은 줄. rhwp가 붙여넣을 때 버려서, 글 앞에 표시 글자를 넣어 보낸 뒤 그 문단에 테두리를 준다
export const RULE = '\uE010'
export function fixRules(header: string, section: string): { header: string; section: string } {
  if (!section.includes(RULE)) return { header, section }
  const ids = (tag: string) => [...header.matchAll(new RegExp(`<hh:${tag} id="(\\d+)"`, 'g'))].map(m => +m[1])
  const add = (list: string, xml: string) => {
    header = header.replace(`</hh:${list}>`, () => `${xml}</hh:${list}>`).replace(new RegExp(`(<hh:${list} itemCnt=")(\\d+)`), (_, a, n) => a + (+n + 1))
  }
  const fill = Math.max(0, ...ids('borderFill')) + 1, none = (side: string) => `<hh:${side}Border type="NONE" width="0.1 mm" color="#000000"/>`
  add('borderFills', `<hh:borderFill id="${fill}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0"><hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>${none('left')}${none('right')}${none('top')}<hh:bottomBorder type="SOLID" width="0.7 mm" color="#111111"/><hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/></hh:borderFill>`)
  const reshape = (p: string, change: (xml: string) => string) => {
    const was = p.match(/ paraPrIDRef="(\d+)"/)?.[1], base = header.match(new RegExp(`<hh:paraPr id="${was}"[\\s\\S]*?</hh:paraPr>`))?.[0]
    if (!base) return p
    const id = Math.max(...ids('paraPr')) + 1
    add('paraProperties', change(setAttr(base, 'id', id)))
    return setAttr(p, 'paraPrIDRef', id)
  }
  // 한글은 문단 아래 간격까지 지나서 줄을 긋는다. 간격을 바로 다음 문단의 위로 옮겨야 줄이 글 바로 아래에 온다
  // 간격 값이 두 벌이면 새 한글용(hp:case)은 단위가 절반이다
  let end = -1, gap = '0'
  section = section.replace(/<hp:p [^>]*>(?:(?!<hp:p )[\s\S])*?<\/hp:p>/g, (p, at: number) => {
    const after = at === end
    end = -1
    if (p.includes(RULE)) {
      end = at + p.length
      return reshape(p, xml => xml.replace(/<hh:border [^>]*>/, tag => setAttr(tag, 'borderFillIDRef', fill))
        .replace(/(<hc:next value=")(\d+)/, (_, a, n) => { gap = n; return a + '0' }))
    }
    return after ? reshape(p, xml => xml.replace(/(<hc:prev value=")\d+/g, (_, a, i: number) => a + (xml.lastIndexOf('<hp:case', i) > xml.lastIndexOf('</hp:case', i) ? Number(gap) / 2 : gap))) : p
  }).split(RULE).join('')
  return { header, section }
}

// 자르는 선: 점선 채움 탭으로 "┄┄ 자르는 선 ┄┄"을 본문 양쪽 끝까지 잇는다. 글 앞의 표시 글자로 문단을 찾는다
export const CUT = '\uE011'
export function fixCuts(header: string, section: string): { header: string; section: string } {
  if (!section.includes(CUT)) return { header, section }
  const W = 59528 - 5102 * 2 // 본문 너비 (fixPage의 여백)
  const next = (tag: string) => Math.max(-1, ...[...header.matchAll(new RegExp(`<hh:${tag} id="(\\d+)"`, 'g'))].map(m => +m[1])) + 1 // 한글은 번호가 이어져야 읽는다
  const add = (list: string, xml: string) => {
    header = header.replace(`</hh:${list}>`, () => `${xml}</hh:${list}>`).replace(new RegExp(`(<hh:${list} itemCnt=")(\\d+)`), (_, a, n) => a + (+n + 1))
  }
  // 새 한글용(hp:case)은 단위가 절반이다
  const stops = (k: number) => `<hh:tabItem pos="${W / 2 * k}" type="CENTER" leader="LONG_DASH" unit="HWPUNIT"/><hh:tabItem pos="${W * k}" type="RIGHT" leader="LONG_DASH" unit="HWPUNIT"/>`
  const tab = next('tabPr')
  add('tabProperties', `<hh:tabPr id="${tab}" autoTabLeft="0" autoTabRight="0"><hp:switch><hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">${stops(1)}</hp:case><hp:default>${stops(2)}</hp:default></hp:switch></hh:tabPr>`)
  const fill = '<hp:tab width="4000" leader="0" type="1"/>'
  section = section.replace(/<hp:p [^>]*>(?:(?!<hp:p )[\s\S])*?<\/hp:p>/g, p => {
    if (!p.includes(CUT)) return p
    const was = p.match(/ paraPrIDRef="(\d+)"/)?.[1], base = header.match(new RegExp(`<hh:paraPr id="${was}"[\\s\\S]*?</hh:paraPr>`))?.[0]
    if (!base) return p
    const id = next('paraPr')
    add('paraProperties', setAttr(setAttr(base, 'id', id), 'tabPrIDRef', tab).replace(/ horizontal="\w+"/, ' horizontal="LEFT"'))
    return setAttr(p, 'paraPrIDRef', id).replace(new RegExp(`${CUT}([^<]*)`), (_, t) => `${fill} ${t.trim()} ${fill}`)
  }).split(CUT).join('')
  return { header, section }
}
