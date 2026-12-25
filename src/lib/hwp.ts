import { PDFDocument } from 'pdf-lib'
import wasmUrl from '@rhwp/core/rhwp_bg.wasm?url'
import { readDoc, writeDoc } from './hwpDoc'
import { CUT, fixCuts, fixFont, fixLogo, fixPage, fixRules, fixTables, noBlack, RULE, type Grid } from './hwpxFix'

// rhwp 엔진(27MB)은 한글 파일을 처음 열 때만 받아 온다
let ready: Promise<typeof import('@rhwp/core')> | null = null
function rhwp() {
  ready ??= (async () => {
    let ctx: CanvasRenderingContext2D | null = null
    ;(globalThis as Record<string, unknown>).measureTextWidth = (font: string, text: string) => {
      ctx ??= document.createElement('canvas').getContext('2d')!
      if (ctx.font !== font) ctx.font = font
      return ctx.measureText(text).width
    }
    const m = await import('@rhwp/core')
    await m.default({ module_or_path: wasmUrl })
    return m
  })()
  ready = ready.catch(e => { ready = null; throw new Error(`한글 엔진을 받지 못했어요. 인터넷을 확인하고 새로고침해 주세요 (${(e as Error).message ?? e})`) })
  return ready
}

export type HwpTarget = 'hwpx' | 'hwp' | 'pdf'

async function open(file: File) {
  const { HwpDocument } = await rhwp()
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (file.name.toLowerCase().endsWith('.pdf')) return HwpDocument.importPdf(bytes, { layout: 'editable' })
  return new HwpDocument(bytes)
}

// shortcut: PDF는 쪽 그림으로 만들어 글자 선택이 안 됨, 글자 검색이 필요해지면 SVG→벡터 PDF로 바꾸기
async function toPdf(doc: { pageCount(): number; getPageInfo(p: number): string; renderPageToCanvas(p: number, c: HTMLCanvasElement, s: number): void }) {
  const out = await PDFDocument.create()
  const canvas = document.createElement('canvas')
  for (let p = 0; p < doc.pageCount(); p++) {
    const { width, height } = JSON.parse(doc.getPageInfo(p)) as { width: number; height: number }
    doc.renderPageToCanvas(p, canvas, 2)
    const ctx = canvas.getContext('2d')!
    ctx.globalCompositeOperation = 'destination-over' // 투명한 바탕을 흰색으로
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const jpg = await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('쪽 그림 만들기 실패'))), 'image/jpeg', 0.9))
    const img = await out.embedJpg(await jpg.arrayBuffer())
    out.addPage([width * 0.75, height * 0.75]).drawImage(img, { x: 0, y: 0, width: width * 0.75, height: height * 0.75 }) // 화면 px → PDF pt
  }
  return out.save()
}

// 첫 쪽 그림과 쪽수 (형식 변환에서 파일을 알아보게)
export async function hwpCover(file: File): Promise<{ img: string; pages: number; ratio: number }> {
  const doc = await open(file)
  try {
    const { width, height } = JSON.parse(doc.getPageInfo(0)) as { width: number; height: number }, canvas = document.createElement('canvas')
    doc.renderPageToCanvas(0, canvas, 420 / Math.min(width, height))
    const blob = await new Promise<Blob>((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('쪽 그림 만들기 실패')))))
    return { img: URL.createObjectURL(blob), pages: doc.pageCount(), ratio: width / height }
  } finally { doc.free() }
}

// 내보낸 HWPX를 한컴 한글에 맞게 고친다. grids를 주면 쌤툴 서류로 보고 쪽 여백과 표도 화면에 맞춘다
async function tidyHwpx(bytes: Uint8Array, grids?: Grid[]): Promise<Blob> {
  const zip = await (await import('jszip')).default.loadAsync(bytes), H = 'Contents/header.xml', S = 'Contents/section0.xml'
  let header = noBlack(await zip.file(H)!.async('string'))
  if (grids) {
    const tables = fixTables(header, await zip.file(S)!.async('string'), grids), ruled = fixRules(tables.header, tables.section), fixed = fixCuts(ruled.header, ruled.section)
    header = fixFont(fixed.header)
    zip.file(S, fixLogo(fixPage(fixed.section)), { createFolders: false })
  }
  zip.file(H, header, { createFolders: false })
  zip.file('mimetype', await zip.file('mimetype')!.async('uint8array'), { compression: 'STORE', createFolders: false }) // 압축하지 않은 채 맨 앞에 있어야 한다
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: TYPES.hwpx })
}

// 서류를 인쇄 너비(174mm)로 화면 밖에 그려 표의 칸을 잰다
async function measure(box: HTMLElement): Promise<Grid[]> {
  const U = 75 // 1px = 75 한글 단위
  box.style.cssText = 'position:absolute;left:-9999px;top:0;width:174mm'
  document.body.append(box)
  await Promise.all([...box.querySelectorAll('img')].map(i => i.decode().catch(() => {}))) // 그림이 풀려야 너비를 잴 수 있다
  const grids = [...box.querySelectorAll('table')].map(t => {
    const o = t.getBoundingClientRect(), at = (v: number) => Math.round(v * U) // 끝점을 반올림해야 줄마다 너비의 합이 같다
    return {
      w: at(o.width), h: at(o.height), cells: [...t.querySelectorAll('td,th')].map(c => {
        const b = c.getBoundingClientRect(), s = getComputedStyle(c), r = document.createRange()
        r.selectNodeContents(c)
        return {
          w: at(b.right - o.left) - at(b.left - o.left), h: at(b.bottom - o.top) - at(b.top - o.top),
          align: s.textAlign === 'center' ? 'CENTER' as const : s.textAlign === 'right' ? 'RIGHT' as const : 'LEFT' as const,
          size: Math.round(parseFloat(s.fontSize) * U / 10) * 10, bold: Number(s.fontWeight) >= 600,
          mid: s.verticalAlign === 'middle' || b.height - r.getBoundingClientRect().height < 24, // 칸이 글보다 많이 크지 않으면 가운데가 화면과 같다
        }
      }),
    }
  })
  // rhwp는 그림 크기를 width·height 속성에서만 읽는다 (서명·학교 로고)
  const pics = [...box.querySelectorAll('img')].map(i => [i, i.getBoundingClientRect()] as const)
  for (const [i, b] of pics) if (b.width) { i.removeAttribute('style'); i.width = Math.round(b.width); i.height = Math.round(b.height) }
  box.remove(); box.removeAttribute('style')
  return grids
}

// 한글 붙여넣기가 버리는 모양(밑줄 칸, 벌린 사이, 자르는 선, 문단 아래 줄, 들여쓰기)을 남는 것으로 바꾼다
function keepLook(box: HTMLElement) {
  box.querySelectorAll<HTMLElement>('span').forEach(s => {
    const w = parseFloat(s.style.minWidth), gap = parseFloat(s.style.marginRight)
    if (s.style.borderBottom && w && !s.textContent!.trim()) s.replaceWith('_'.repeat(Math.round(w / 4.4))) // 맑은 고딕 밑줄 하나의 너비(pt)
    else if (gap) s.append('\u00a0'.repeat(Math.round(gap / 4)))
  })
  box.querySelectorAll<HTMLElement>('div,p').forEach(p => {
    if (p.style.borderTopStyle === 'dashed') p.textContent = CUT + p.textContent!.trim()
    if (p.style.borderBottomStyle === 'solid' && !p.querySelector('div,p,table')) p.prepend(RULE)
    if (p.style.paddingLeft && !p.querySelector('div,p,table')) { p.style.margin = ''; p.style.marginLeft = p.style.paddingLeft } // rhwp는 margin을 한 줄로 쓰면 못 읽는다
  })
}

const TYPES: Record<HwpTarget, string> = { hwpx: 'application/hwp+zip', hwp: 'application/x-hwp', pdf: 'application/pdf' }

export async function convertHwp(file: File, to: HwpTarget): Promise<Blob> {
  const doc = await open(file)
  try {
    if (to === 'hwpx') return await tidyHwpx(doc.exportHwpx())
    const bytes = to === 'hwp' ? doc.exportHwp() : await toPdf(doc)
    return new Blob([bytes as BlobPart], { type: TYPES[to] })
  } finally {
    doc.free()
  }
}

export const swapExt = (name: string, ext: string) => name.replace(/\.[^.]+$/, '') + '.' + ext

// 미리보기 HTML(인라인 스타일)을 빈 한글 문서에 붙여 HWPX로 만든다
export async function htmlToHwpx(html: string): Promise<Blob> {
  const { HwpDocument } = await rhwp()
  const doc = HwpDocument.createEmpty()
  try {
    doc.createBlankDocument()
    // rhwp는 <p>의 정렬·글자 모양만 읽어서, 글만 든 <div>를 <p>로 바꾼다
    const box = document.createElement('div')
    box.innerHTML = html
    const grids = await measure(box)
    keepLook(box)
    box.querySelectorAll('div').forEach(d => {
      if (d.querySelector('div,p,table')) return d.replaceWith(...d.childNodes) // 감싸는 div는 풀어야 안쪽 모양이 산다
      const p = document.createElement('p')
      p.style.cssText = d.style.cssText
      p.append(...d.childNodes)
      d.replaceWith(p)
    })
    doc.pasteHtml(0, 0, 0, '<p></p>' + box.innerHTML) // 첫 문단은 빈 문서의 문단에 합쳐져 모양을 잃으므로 빈 문단을 먼저 붙인다
    return await tidyHwpx(doc.exportHwpx(), grids)
  } finally {
    doc.free()
  }
}

// 화면에 그려 둔 서류를 잰 모양 그대로 한글 파일(hwp)로 만든다. hwp로 주는 까닭: 한글 2018은 hwpx에서 색칠한 칸의 글 뒤를 희거나 검게 칠한다
export async function docToHwp(el: HTMLElement, official = false): Promise<Blob> {
  const { HwpDocument } = await rhwp()
  const { blocks, pics } = readDoc(el)
  const blank = HwpDocument.createEmpty()
  let shell: Uint8Array
  try { blank.createBlankDocument(); shell = blank.exportHwpx() } finally { blank.free() }
  const zip = await (await import('jszip')).default.loadAsync(shell), H = 'Contents/header.xml', S = 'Contents/section0.xml', M = 'Contents/content.hpf'
  const made = writeDoc(blocks, await zip.file(H)!.async('string'), await zip.file(S)!.async('string'), official)
  const flat = { createFolders: false } // 폴더 항목이 끼면 한글 엔진이 그림을 못 찾는다
  zip.file(H, made.header, flat); zip.file(S, made.section, flat)
  const items = await Promise.all(pics.map(async (img, i) => {
    const c = document.createElement('canvas'), w = img.naturalWidth || img.width * 3, h = img.naturalHeight || img.height * 3 // 크기가 없는 SVG 로고
    c.width = w; c.height = h
    c.getContext('2d')!.drawImage(img, 0, 0, w, h)
    const png = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('그림을 옮기지 못했어요')))))
    zip.file(`BinData/image${i + 1}.png`, await png.arrayBuffer(), flat)
    return `<opf:item id="image${i + 1}" href="BinData/image${i + 1}.png" media-type="image/png" isEmbeded="1"/>`
  }))
  zip.file(M, (await zip.file(M)!.async('string')).replace('</opf:manifest>', `${items.join('')}</opf:manifest>`), flat)
  const doc = new HwpDocument(await zip.generateAsync({ type: 'uint8array' }))
  try { return new Blob([doc.exportHwp() as BlobPart], { type: TYPES.hwp }) } finally { doc.free() }
}

// 한글 문서의 글 전체 (표 안 글 포함)
export async function hwpText(file: File): Promise<string> {
  const doc = await open(file)
  try { return JSON.parse(doc.getTextFileText()) as string } finally { doc.free() } // rhwp는 JSON 문자열로 준다
}

// 글자를 바꾸고 HWPX로 저장한다. counts[i]는 pairs[i]가 바뀐 곳 수.
// 먼저 모두 임시 글자로 바꾼 뒤 새 글자를 채운다: 차례로 바꾸면 2025→2026이 다시 2026→2027에 걸린다.
// from과 to가 같은 쌍은 "건드리지 말 곳"으로, 다른 쌍이 그 안을 바꾸지 못하게 지켜 준다.
export async function hwpReplace(file: File, pairs: [string, string][]): Promise<{ blob: Blob; counts: number[] }> {
  const doc = await open(file)
  const swap = (a: string, b: string) => (JSON.parse(doc.replaceAll(a, b, true)) as { count?: number }).count ?? 0
  const hold = (i: number) => String.fromCharCode(0xE000, 0xE100 + i, 0xE001) // 문서에 없는 사용자 정의 글자
  try {
    const counts = pairs.map(([a], i) => swap(a, hold(i)))
    pairs.forEach(([, b], i) => { if (counts[i] && swap(hold(i), b) !== counts[i]) throw new Error('바꾼 글자를 되돌리지 못했어요') })
    return { blob: await tidyHwpx(doc.exportHwpx()), counts }
  } finally {
    doc.free()
  }
}
