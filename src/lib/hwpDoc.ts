// 화면에 그려 둔 서류를 재서 모양 그대로 한글 문서(HWPX 조각)로 쓴다: 글꼴·색·칸 배경·테두리·간격·그림
// 서류는 문단(p, 글만 든 div)과 표로만 짠다. 겹친 표와 flex는 다루지 않는다

export interface Run { t?: string; br?: boolean; img?: number; w?: number; h?: number; nw?: number; nh?: number; font?: string; size?: number; bold?: boolean; color?: string; gap?: number; line?: boolean }
export interface Para { runs: Run[]; align: 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFY'; lh: number; prev: number; left: number; indent: number; size: number; font: string; keep?: boolean }
export interface Side { style: string; w: number; color: string }
export interface Box { x: number; y: number; cs: number; rs: number; w: number; h: number; bg: string | null; sides: Side[]; pad: number[]; valign: 'TOP' | 'CENTER' | 'BOTTOM'; paras: Para[] }
export interface Table { w: number; h: number; rows: number; cols: number; prev: number; cells: Box[]; top?: boolean }
export type Block = Para | Table

const U = 75 // 1px = 75 한글 단위(1/7200인치)
const u = (px: number) => Math.round(px * U)
const num = (v: string) => parseFloat(v) || 0
export const hex = (c: string) => {
  const m = (c.match(/[\d.]+/g) ?? []).map(Number)
  return m.length < 3 || m[3] === 0 ? null : '#' + m.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()
}

/* 재기 */

export function readDoc(root: HTMLElement): { blocks: Block[]; pics: HTMLImageElement[] } {
  const pics: HTMLImageElement[] = []
  const face = (s: CSSStyleDeclaration) => s.fontFamily.split(',')[0].replace(/["']/g, '')

  const para = (el: Element, prev: number, cell = false): Para => {
    const s = getComputedStyle(el), runs: Run[] = []
    const walk = (x: Element, st: CSSStyleDeclaration) => x.childNodes.forEach(k => {
      if (k.nodeType === 3) {
        const t = k.textContent!.replace(/[ \n\t]+/g, ' ')
        if (t && (t !== ' ' || runs.length)) runs.push({ t, font: face(st), size: num(st.fontSize), bold: +st.fontWeight >= 600, color: hex(st.color) ?? '#000000', gap: num(st.letterSpacing), line: st.textDecorationLine.includes('underline') })
      } else if (k instanceof HTMLImageElement) {
        const b = k.getBoundingClientRect()
        if (b.width) runs.push({ img: pics.push(k) - 1, w: b.width, h: b.height, nw: k.naturalWidth || b.width, nh: k.naturalHeight || b.height })
      } else if (k instanceof HTMLElement) {
        if (k.tagName === 'BR') runs.push({ br: true }); else walk(k, getComputedStyle(k))
      }
    })
    walk(el, s)
    const first = runs[0], last = runs[runs.length - 1]
    if (first?.t) first.t = first.t.replace(/^ /, '')
    if (last?.t) last.t = last.t.replace(/ $/, '')
    return {
      runs, prev, size: num(s.fontSize), font: face(s),
      align: ({ center: 'CENTER', right: 'RIGHT', justify: 'JUSTIFY' } as const)[s.textAlign as 'center'] ?? 'LEFT',
      lh: s.lineHeight === 'normal' ? 130 : Math.round(num(s.lineHeight) / num(s.fontSize) * 100),
      ...(s.breakAfter === 'avoid' && { keep: true }), // 제목이 표와 떨어져 앞쪽 끝에 남지 않게
      left: cell ? 0 : num(s.paddingLeft) + num(s.marginLeft) + Math.min(0, num(s.textIndent)), indent: num(s.textIndent), // 한글의 내어쓰기는 첫 줄이 왼쪽 여백에서 시작한다
    }
  }

  const table = (t: HTMLTableElement, prev: number): Table => {
    const o = t.getBoundingClientRect(), used: boolean[][] = [...t.rows].map(() => []), cells: Box[] = []
    ;[...t.rows].forEach((r, y) => {
      let x = 0
      for (const c of r.cells) {
        while (used[y][x]) x++
        for (let i = 0; i < c.rowSpan; i++) for (let j = 0; j < c.colSpan; j++) if (used[y + i]) used[y + i][x + j] = true
        const s = getComputedStyle(c), b = c.getBoundingClientRect()
        const side = (d: string): Side => ({ style: s.getPropertyValue(`border-${d}-style`), w: num(s.getPropertyValue(`border-${d}-width`)), color: hex(s.getPropertyValue(`border-${d}-color`)) ?? '#000000' })
        cells.push({
          x, y, cs: c.colSpan, rs: c.rowSpan, bg: hex(s.backgroundColor),
          w: u(b.right - o.left) - u(b.left - o.left), h: u(b.bottom - o.top) - u(b.top - o.top), // 끝점을 반올림해야 줄마다 너비의 합이 같다
          sides: ['left', 'right', 'top', 'bottom'].map(side), pad: [s.paddingLeft, s.paddingRight, s.paddingTop, s.paddingBottom].map(num),
          valign: s.verticalAlign === 'top' ? 'TOP' : s.verticalAlign === 'bottom' ? 'BOTTOM' : 'CENTER',
          paras: c.querySelector('p,div') ? (blocks(c, null) as Para[]) : [para(c, 0, true)],
        })
      }
    })
    // 맞닿은 선은 화면처럼 굵은 쪽이 이긴다. 표에 두른 선은 가장자리 칸이 받는다
    const own = getComputedStyle(t), cols = Math.max(...used.map(r => r.length)), rows = t.rows.length
    const outer = ['left', 'right', 'top', 'bottom'].map((d): Side => ({ style: own.getPropertyValue(`border-${d}-style`), w: num(own.getPropertyValue(`border-${d}-width`)), color: hex(own.getPropertyValue(`border-${d}-color`)) ?? '#000000' }))
    const drawn = cells.map(c => c.sides)
    if (own.borderCollapse === 'collapse') cells.forEach((c, n) => {
      const edge = [c.x === 0, c.x + c.cs === cols, c.y === 0, c.y + c.rs === rows]
      const near = (i: number) => cells.flatMap((o, m) => {
        const row = o.y < c.y + c.rs && c.y < o.y + o.rs, col = o.x < c.x + c.cs && c.x < o.x + o.cs
        return (i === 0 ? row && o.x + o.cs === c.x : i === 1 ? row && o.x === c.x + c.cs : i === 2 ? col && o.y + o.rs === c.y : col && o.y === c.y + c.rs) ? [drawn[m][i ^ 1]] : []
      })
      c.sides = drawn[n].map((s, i) => (edge[i] ? [outer[i]] : near(i)).reduce((a, b) => (b.w > a.w ? b : a), s))
    })
    return { w: u(o.width), h: u(o.height), rows: t.rows.length, cols: Math.max(...used.map(r => r.length)), prev, cells, ...(t.tHead && { top: true }) } // 쪽이 넘어가면 머리줄을 다시 보여 준다
  }

  // 간격은 여백 값 대신 앞 덩어리와의 실제 거리로 잰다: 화면에서는 위아래 여백이 겹치고 한글에서는 더해진다
  const blocks = (box: Element, end: number | null): Block[] => {
    const out: Block[] = []
    const go = (parent: Element) => {
      for (const el of parent.children) {
        const b = el.getBoundingClientRect()
        if (!b.height) continue
        if (el.tagName !== 'TABLE' && el.querySelector('p,div,table')) { go(el); continue }
        const prev = end === null ? 0 : Math.max(0, b.top - end)
        end = b.bottom
        out.push(el instanceof HTMLTableElement ? table(el, prev) : para(el, prev))
      }
    }
    go(box)
    return out
  }
  return { blocks: blocks(root, root.getBoundingClientRect().top), pics }
}

/* 쓰기 */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const LANGS = ['hangul', 'latin', 'hanja', 'japanese', 'other', 'symbol', 'user']
const all7 = (v: number) => LANGS.map(k => `${k}="${v}"`).join(' ')
const LINES = [.1, .12, .15, .2, .25, .3, .4, .5, .6, .7, 1, 1.5, 2, 3, 4, 5] // 한글이 아는 선 굵기(mm)
const thick = (px: number) => LINES.reduce((a, b) => (Math.abs(b - px * .2646) < Math.abs(a - px * .2646) ? b : a))
const FINE = [.1, .12, .4, .5] // 공문서 양식의 1·2·3px
const KIND: Record<string, string> = { dashed: 'DASH', dotted: 'DOT', double: 'DOUBLE_SLIM' }

// 같은 모양은 한 번만 적고 번호를 돌려준다. 한글은 번호가 0부터 이어져야 읽는다
const pool = () => { const list: string[] = []; return { list, id: (xml: string) => { const i = list.indexOf(xml); return i < 0 ? list.push(xml) - 1 : i } } }

// official: 공문서 여백(위아래 25mm, 좌우 20mm)과 쪽 번호, 가는 선
// header·section은 빈 문서의 것. 쪽 설정만 남기고 모양 목록과 본문을 새로 쓴다
export function writeDoc(blocks: Block[], header: string, section: string, official = false): { header: string; section: string } {
  const fonts = pool(), chars = pool(), paras = pool(), fills = pool()
  let pid = 1, oid = 1

  const fill = (sides: Side[], bg: string | null) => fills.id(` threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0"><hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>${['left', 'right', 'top', 'bottom'].map((k, i) => {
    const b = sides[i], none = !b || b.style === 'none' || !b.w
    return `<hh:${k}Border type="${none ? 'NONE' : KIND[b.style] ?? 'SOLID'}" width="${none ? .1 : official ? FINE[Math.round(b.w)] ?? thick(b.w) : thick(b.w)} mm" color="${none ? '#000000' : b.color}"/>`
  }).join('')}<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>${bg ? `<hc:fillBrush><hc:winBrush faceColor="${bg}" hatchColor="#000000" alpha="0"/></hc:fillBrush>` : ''}</hh:borderFill>`) + 1
  const char = (r: Run) => {
    const size = r.size ?? 13.33, color = r.color ?? '#000000'
    return chars.id(` height="${Math.round(u(size) / 10) * 10}" textColor="${color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="1"><hh:fontRef ${all7(fonts.id(r.font ?? '맑은 고딕'))}/><hh:ratio ${all7(100)}/><hh:spacing ${all7(Math.round((r.gap ?? 0) / size * 100))}/><hh:relSz ${all7(100)}/><hh:offset ${all7(0)}/>${r.bold ? '<hh:bold/>' : ''}<hh:underline type="${r.line ? 'BOTTOM' : 'NONE'}" shape="SOLID" color="${color}"/><hh:outline type="NONE"/><hh:shadow type="NONE" color="#B2B2B2" offsetX="10" offsetY="10"/></hh:charPr>`)
  }
  type Shape = Pick<Para, 'align' | 'lh' | 'prev' | 'left' | 'indent' | 'keep'>
  const shape = (p: Shape) => {
    const margin = (k: number) => `<hh:margin><hc:intent value="${u(p.indent) * k}" unit="HWPUNIT"/><hc:left value="${u(p.left) * k}" unit="HWPUNIT"/><hc:right value="0" unit="HWPUNIT"/><hc:prev value="${u(p.prev) * k}" unit="HWPUNIT"/><hc:next value="0" unit="HWPUNIT"/></hh:margin><hh:lineSpacing type="PERCENT" value="${p.lh}" unit="HWPUNIT"/>`
    return paras.id(` tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="0" suppressLineNumbers="0" checked="0"><hh:align horizontal="${p.align}" vertical="BASELINE"/><hh:heading type="NONE" idRef="0" level="0"/><hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="BREAK_WORD" widowOrphan="0" keepWithNext="${p.keep ? 1 : 0}" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/><hh:autoSpacing eAsianEng="0" eAsianNum="0"/><hp:switch><hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">${margin(1)}</hp:case><hp:default>${margin(2)}</hp:default></hp:switch><hh:border borderFillIDRef="1" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>`) // 새 한글용(hp:case)은 단위가 절반이다
  }
  const put = (id: number, inner: string) => `<hp:p id="${pid++}" paraPrIDRef="${id}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">${inner}</hp:p>`
  const run = (id: number, inner: string) => `<hp:run charPrIDRef="${id}">${inner}</hp:run>`
  const POS = '<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/>'
  const MATRIX = ['trans', 'sca', 'rot'].map(k => `<hc:${k}Matrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>`).join('')
  const pic = (r: Run) => {
    const w = u(r.w!), h = u(r.h!), W = u(r.nw!), H = u(r.nh!)
    return `<hp:pic id="${oid++}" zOrder="${oid}" numberingType="NONE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="0" reverse="0"><hp:offset x="0" y="0"/><hp:orgSz width="${w}" height="${h}"/><hp:curSz width="${w}" height="${h}"/><hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="0" centerY="0" rotateimage="0"/><hp:renderingInfo>${MATRIX}</hp:renderingInfo><hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${w}" y="0"/><hc:pt2 x="${w}" y="${h}"/><hc:pt3 x="0" y="${h}"/></hp:imgRect><hp:imgClip left="0" right="${W}" top="0" bottom="${H}"/><hp:inMargin left="0" right="0" top="0" bottom="0"/><hp:imgDim dimwidth="${W}" dimheight="${H}"/><hc:img binaryItemIDRef="image${r.img! + 1}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/><hp:effects></hp:effects><hp:sz width="${w}" widthRelTo="ABSOLUTE" height="${h}" heightRelTo="ABSOLUTE" protect="0"/>${POS}</hp:pic>`
  }
  const para = (p: Para) => put(shape(p.runs.length === 1 && p.runs[0].img !== undefined ? { ...p, lh: 100 } : p),
    p.runs.map(r => (r.br ? run(char(p), '<hp:t><hp:lineBreak/></hp:t>') : r.img !== undefined ? run(char(p), pic(r)) : run(char(r), `<hp:t>${esc(r.t ?? '')}</hp:t>`))).join('') || run(char(p), '<hp:t></hp:t>'))
  // 글자처럼 붙인 표는 한글이 쪽에서 나누지 못해 넘친 줄이 안 보인다. 한 쪽을 넘을 만한 표는 떼어 놓고, 사라지는 위아래 간격은 표의 바깥 여백으로 준다
  const long = (t: Table) => t.h > (t.top ? 35000 : 68000)
  const table = (t: Table, after = 0) => put(shape({ align: 'LEFT', lh: 100, prev: t.prev, left: 0, indent: 0 }), run(char({ size: 1.4 }), // 표를 담은 줄의 글자가 크면 표 아래가 벌어진다
    `<hp:tbl id="${oid++}" zOrder="${oid}" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="${t.top ? 'TABLE' : 'CELL'}" repeatHeader="${t.top ? 1 : 0}" rowCnt="${t.rows}" colCnt="${t.cols}" cellSpacing="0" borderFillIDRef="1" noAdjust="0"><hp:sz width="${t.w}" widthRelTo="ABSOLUTE" height="${t.h}" heightRelTo="ABSOLUTE" protect="0"/>${long(t) ? POS.replace('treatAsChar="1"', 'treatAsChar="0"').replace('top="0" bottom="0"', `top="${u(t.prev)}" bottom="${u(after)}"`) : POS}<hp:inMargin left="0" right="0" top="0" bottom="0"/>${Array.from({ length: t.rows }, (_, y) => `<hp:tr>${t.cells.filter(c => c.y === y).map(c =>
      `<hp:tc name="" header="${t.top && !c.y ? 1 : 0}" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${fill(c.sides, c.bg)}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="${c.valign}" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${c.paras.map(para).join('')}</hp:subList><hp:cellAddr colAddr="${c.x}" rowAddr="${c.y}"/><hp:cellSpan colSpan="${c.cs}" rowSpan="${c.rs}"/><hp:cellSz width="${c.w}" height="${c.h}"/><hp:cellMargin left="${u(c.pad[0])}" right="${u(c.pad[1])}" top="${u(c.pad[2])}" bottom="${u(c.pad[3])}"/></hp:tc>`).join('')}</hp:tr>`).join('')}</hp:tbl>`))

  fill([], null) // 1번: 테두리와 바탕이 없는 모양
  char({}); shape({ align: 'LEFT', lh: 100, prev: 0, left: 0, indent: 0 })
  const body = blocks.map((b, i) => ('cells' in b ? table(b, blocks[i + 1]?.prev) : para(b))).join('')

  const list = (tag: string, item: string, xs: string[], from = 0) => {
    header = header.replace(new RegExp(`<hh:${tag} itemCnt="\\d+">[\\s\\S]*?</hh:${tag}>`), () => `<hh:${tag} itemCnt="${xs.length}">${xs.map((x, i) => `<hh:${item} id="${i + from}"${x}`).join('')}</hh:${tag}>`)
  }
  list('borderFills', 'borderFill', fills.list, 1); list('charProperties', 'charPr', chars.list); list('paraProperties', 'paraPr', paras.list)
  header = header
    .replace(/(<hh:fontface lang="\w+" fontCnt=")\d+">[\s\S]*?<\/hh:fontface>/g, (_, a: string) => `${a}${fonts.list.length}">${fonts.list.map((f, i) => `<hh:font id="${i}" face="${esc(f)}" type="TTF" isEmbedded="0"/>`).join('')}</hh:fontface>`)
    .replace(/<hh:style [^>]*>/g, tag => tag.replace(/ (para|char)PrIDRef="\d+"/g, ' $1PrIDRef="0"'))
    .replace(/<hh:paraHead [^>]*>/g, tag => tag.replace(/ charPrIDRef="\d+"/, ' charPrIDRef="4294967295"'))
  const root = section.match(/^[\s\S]*?<hs:sec[^>]*>/)?.[0], page = section.match(/<hp:secPr[\s\S]*?<\/hp:secPr>/)?.[0], col = section.match(/<hp:ctrl>\s*<hp:colPr[\s\S]*?<\/hp:ctrl>/)?.[0] ?? ''
  if (!root || !page) throw new Error('빈 한글 문서를 읽지 못했어요')
  const setup = page.replace(/<hp:margin [^>]*\/>(?=\s*<\/hp:pagePr>)/, official
    ? '<hp:margin header="2835" footer="2835" gutter="0" left="5669" right="5669" top="4252" bottom="4252"/>'
    : '<hp:margin header="0" footer="0" gutter="0" left="5102" right="5102" top="4252" bottom="4252"/>') // 인쇄와 같은 여백 (18mm, 15mm)
  const paging = official ? '<hp:ctrl><hp:pageNum pos="BOTTOM_CENTER" formatType="DIGIT" sideChar="-"/></hp:ctrl>' : ''
  return { header, section: root + body.replace(/<hp:p [^>]*>/, tag => tag + run(0, setup + col + paging)) + '</hs:sec>' }
}
