import { useEffect, useRef, useState } from 'react'
import { flat } from '../lib/cells'
import { parseFile, toText } from '../lib/table'
import type { Say } from './Rail'

// 읽는 표(예산·출결·안전교육)가 같이 쓰는 것: 말풍선, 아무 데나 붙여넣기, 표 파일 읽기

// data-tip="제목|설명"이 있는 곳에 마우스를 올리면 뜬다
export function Tip() {
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ head: string; body: string; r: DOMRect } | null>(null)
  useEffect(() => {
    const over = (e: PointerEvent) => {
      const el = e.pointerType === 'touch' ? null : (e.target as Element).closest?.<HTMLElement>('[data-tip]')
      if (!el) return setAt(null)
      const [head, body = ''] = el.dataset.tip!.split('|')
      setAt({ head, body, r: el.getBoundingClientRect() })
    }
    const off = () => setAt(null)
    addEventListener('pointerover', over); addEventListener('scroll', off, true); addEventListener('click', off, true)
    return () => { removeEventListener('pointerover', over); removeEventListener('scroll', off, true); removeEventListener('click', off, true) }
  }, [])
  useEffect(() => {
    const el = box.current
    if (!el || !at) return
    el.style.left = `${Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, at.r.x + at.r.width / 2 - el.offsetWidth / 2))}px`
    el.style.top = `${at.r.y > 80 ? at.r.y - el.offsetHeight - 8 : at.r.bottom + 8}px`
  }, [at])
  return at && <div className="rd-tip" ref={box} aria-hidden="true"><b>{at.head}</b>{at.body}</div>
}

// 엑셀에서 복사한 표(탭이 든 글)를 화면 어디에서나 붙여넣는다
export function usePaste(onText: (t: string) => void) {
  const fn = useRef(onText)
  useEffect(() => { fn.current = onText })
  useEffect(() => {
    const on = (e: ClipboardEvent) => {
      const t = flat(e.clipboardData?.getData('text') ?? '')
      if (!t.trim().includes('\t')) return
      e.preventDefault(); fn.current(t)
    }
    addEventListener('paste', on, true)
    return () => removeEventListener('paste', on, true)
  }, [])
}

// 글이든 표든 붙여넣은 것을 화면 전체에서 받는다. false를 돌려주면 브라우저가 하던 대로 붙인다
export function usePasteAll(onText: (t: string) => void | false) {
  const fn = useRef(onText)
  useEffect(() => { fn.current = onText })
  useEffect(() => {
    const on = (e: ClipboardEvent) => {
      const t = flat(e.clipboardData?.getData('text') ?? '')
      if (t.trim() && fn.current(t) !== false) { e.preventDefault(); e.stopPropagation() }
    }
    addEventListener('paste', on, true)
    return () => removeEventListener('paste', on, true)
  }, [])
}
// 여러 줄이거나 칸이 나뉜 글인가 (한 낱말은 쓰던 칸에 그대로 붙인다)
export const isTable = (t: string) => /[\t\n]/.test(t.trim())

export async function readTable(files: File[], onText: (t: string) => void, setSay: (s: Say) => void) {
  const f = files.find(x => /\.(xlsx|xls|csv)$/i.test(x.name))
  if (!f) return setSay('엑셀(xlsx, xls)이나 CSV 파일을 넣어 주세요.')
  try { onText(toText(await parseFile(f, true))) } catch (e) { setSay(`파일을 읽지 못했어요: ${(e as Error).message}. 암호가 걸려 있으면 풀고 다시 넣어 주세요.`) }
}
export const TABLES = '.xlsx,.xls,.csv'
