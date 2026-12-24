import { degrees, PDFDocument } from 'pdf-lib'
import { extOf } from './files'

const A4 = { w: 595.28, h: 841.89 }

// 브라우저가 EXIF 방향대로 돌려 그린 그림을 다시 굽는다 (폰 사진이 옆으로 눕지 않게)
async function redraw(file: File, type: 'image/png' | 'image/jpeg'): Promise<Uint8Array> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const c = document.createElement('canvas')
  c.width = bmp.width; c.height = bmp.height
  c.getContext('2d')!.drawImage(bmp, 0, 0)
  bmp.close()
  const blob = await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('그림 변환 실패'))), type, .92))
  return new Uint8Array(await blob.arrayBuffer())
}

// 사진 한 장을 PDF 한 쪽으로. fit이면 A4 가운데에 맞춘다
async function photoPdf(f: File, fit: boolean): Promise<Uint8Array> {
  const out = await PDFDocument.create(), ext = extOf(f.name)
  const img = ext === 'jpg' || ext === 'jpeg'
    ? await out.embedJpg(await redraw(f, 'image/jpeg'))
    : await out.embedPng(ext === 'png' ? await f.arrayBuffer() : await redraw(f, 'image/png'))
  if (fit) {
    const landscape = img.width > img.height
    const pw = landscape ? A4.h : A4.w, ph = landscape ? A4.w : A4.h
    const margin = 28
    const s = Math.min((pw - margin * 2) / img.width, (ph - margin * 2) / img.height, 1.5)
    out.addPage([pw, ph]).drawImage(img, { x: (pw - img.width * s) / 2, y: (ph - img.height * s) / 2, width: img.width * s, height: img.height * s })
  } else {
    out.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
  }
  return out.save()
}

// 모아찍기: n쪽(2·4·6·8)을 A4 한 장에 격자로 줄여 넣는다. 2·6·8쪽은 가로 A4
export async function nUp(bytes: Uint8Array, n: number): Promise<Uint8Array> {
  if (n <= 1) return bytes
  const src = await PDFDocument.load(bytes)
  const out = await PDFDocument.create()
  const pages = await out.embedPages(src.getPages())
  const turns = src.getPages().map(p => ((p.getRotation().angle % 360) + 360) % 360) // 스캔 PDF는 '돌려 보기' 값으로 세워 둔 쪽이 많다
  const [cols, rows] = ({ 2: [2, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2] } as Record<number, number[]>)[n]
  const landscape = n !== 4
  const pw = landscape ? A4.h : A4.w, ph = landscape ? A4.w : A4.h
  const m = 14, cw = (pw - m * 2) / cols, ch = (ph - m * 2) / rows
  for (let i = 0; i < pages.length; i += n) {
    const sheet = out.addPage([pw, ph])
    pages.slice(i, i + n).forEach((p, k) => {
      const turn = turns[i + k], side = turn % 180 !== 0
      const w0 = side ? p.height : p.width, h0 = side ? p.width : p.height // 세운 뒤의 크기
      const s = Math.min((cw - 8) / w0, (ch - 8) / h0)
      const x = m + (k % cols) * cw + (cw - w0 * s) / 2
      const y = ph - m - (Math.floor(k / cols) + 1) * ch + (ch - h0 * s) / 2
      // 왼쪽 아래 점을 축으로 돌므로, 돌린 뒤 칸 안에 오도록 축을 옮긴다
      sheet.drawPage(p, { x: x + (turn === 180 || turn === 270 ? w0 * s : 0), y: y + (turn === 90 || turn === 180 ? h0 * s : 0), width: p.width * s, height: p.height * s, rotate: degrees(-turn) })
    })
  }
  return out.save()
}

// 공문 붙임 표기: 하나면 "붙임  ○○ 1부.  끝.", 여럿이면 번호를 붙이고 둘째 줄부터 들여쓴다
export function attachmentText(names: string[]): string {
  if (!names.length) return ''
  if (names.length === 1) return `붙임  ${names[0]} 1부.  끝.`
  return names.map((n, i) => `${i === 0 ? '붙임  ' : '      '}${i + 1}. ${n} 1부.${i === names.length - 1 ? '  끝.' : ''}`).join('\n')
}

/* ── 쪽 펼치기 ── */
export interface Face { src: Uint8Array; w: number; h: number; img: string } // 원본 PDF와 그 쪽을 그린 그림
export interface Page extends Face {
  id: number; fid: number
  no: number                // 원본에서 몇째 쪽인지 (0부터)
  rot: number               // 더 돌린 각도
  blank: boolean
  photo?: Face              // 사진이면 A4에 맞추지 않은 원래 크기
}
export const PDF_EXT = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp']

// 오래된 브라우저에서도 돌게 legacy 판을 쓴다. PDF를 처음 펼칠 때만 받는다
let lib: Promise<typeof import('pdfjs-dist')> | null = null
function pdfjs() {
  lib ??= Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]).then(([m, w]) => { m.GlobalWorkerOptions.workerSrc = w.default; return m })
  lib = lib.catch(e => { lib = null; throw e })
  return lib
}

let seq = 0
export const newId = () => ++seq

// 쪽마다 작은 그림을 그린다. count를 주면 앞에서 그만큼만
export async function drawPages(src: Uint8Array, count = Infinity, onPage?: (n: number, all: number) => void): Promise<(Face & { blank: boolean })[]> {
  const { getDocument } = await pdfjs()
  const task = getDocument({ data: src.slice(), cMapUrl: '/pdfjs/cmaps/', cMapPacked: true, wasmUrl: '/pdfjs/wasm/' })
  try {
    const doc = await task.promise, out: (Face & { blank: boolean })[] = [], all = Math.min(count, doc.numPages)
    for (let i = 1; i <= all; i++) {
      onPage?.(i, all)
      const page = await doc.getPage(i), v0 = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: 420 / Math.min(v0.width, v0.height) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width); canvas.height = Math.min(4000, Math.round(viewport.height))
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      await page.render({ canvas, canvasContext: ctx, viewport }).promise
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let ink = 0
      for (let k = 0; k < px.length && ink < 12; k += 4) if (px[k] < 225 || px[k + 1] < 225 || px[k + 2] < 225) ink++
      const blob = await new Promise<Blob>((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('쪽 그림을 만들지 못했어요'))), 'image/jpeg', .85))
      out.push({ src, w: v0.width, h: v0.height, img: URL.createObjectURL(blob), blank: ink < 12 })
    }
    return out
  } finally { await task.destroy() }
}

// 파일 하나를 쪽으로 펼친다
export async function openPages(f: File, onPage?: (n: number, all: number) => void): Promise<Page[]> {
  const fid = newId(), pdf = extOf(f.name) === 'pdf'
  const src = pdf ? new Uint8Array(await f.arrayBuffer()) : await photoPdf(f, true)
  if (pdf && (await PDFDocument.load(src, { ignoreEncryption: true })).isEncrypted) throw new Error('잠긴 PDF예요') // 그대로 합치면 빈 쪽이 된다
  const faces = await drawPages(src, Infinity, onPage)
  const photo = pdf ? undefined : (await drawPages(await photoPdf(f, false)))[0]
  return faces.map((x, no) => ({ ...x, id: newId(), fid, no, rot: 0, photo, blank: pdf && x.blank }))
}

// 책상에 놓인 차례대로 PDF 하나로 묶는다. up은 한 장에 넣을 쪽수
export async function joinPages(pages: (Face & { no: number; rot: number })[], up = 1): Promise<Uint8Array> {
  const out = await PDFDocument.create(), open = new Map<Uint8Array, PDFDocument>()
  for (const p of pages) {
    if (!open.has(p.src)) open.set(p.src, await PDFDocument.load(p.src))
    const [copy] = await out.copyPages(open.get(p.src)!, [p.no])
    copy.setRotation(degrees((copy.getRotation().angle + p.rot) % 360))
    out.addPage(copy)
  }
  return nUp(await out.save(), up)
}
