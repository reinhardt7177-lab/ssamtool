import { useLayoutEffect, useRef, type ClipboardEvent, type CSSProperties } from 'react'
import { flat } from '../lib/cells'

// 서류 글 속에서 바로 고치는 칸. 쓰는 동안에는 화면 글자를 건드리지 않아 한글 조합과 커서가 깨지지 않는다.
export function Edit({ value, onChange, ask, label, className = '', multi, style, onFocus, onPasteLines, dataKey }: {
  value: string; onChange: (s: string) => void; ask: string; label: string; className?: string; multi?: boolean; style?: CSSProperties
  onFocus?: (el: HTMLElement) => void; onPasteLines?: (text: string) => void; dataKey?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const sync = () => { const el = ref.current; if (el && el.textContent !== value) el.textContent = value }
  useLayoutEffect(() => { if (document.activeElement !== ref.current) sync() })
  return (
    <span ref={ref} className={className} style={style} data-ask={ask} data-k={dataKey} role="textbox" aria-label={label} aria-multiline={multi || undefined}
      contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false}
      onFocus={e => onFocus?.(e.currentTarget)}
      onInput={e => {
        const el = e.currentTarget
        const t = multi ? el.innerText.replace(/\n$/, '') : (el.textContent ?? '').replace(/\n/g, ' ')
        if (!t.trim()) el.textContent = '' // 남은 <br> 때문에 빈칸 표시가 안 뜨는 일을 막는다
        onChange(t.trim() ? t : '')
      }}
      onBlur={sync}
      onPaste={(e: ClipboardEvent) => {
        const t = flat(e.clipboardData.getData('text'))
        if (onPasteLines && /[\n\t]/.test(t.trim())) { e.preventDefault(); onPasteLines(t) }
      }}
      onKeyDown={e => {
        if (multi || e.key !== 'Enter' || e.nativeEvent.isComposing) return // 한글 조합 중 Enter는 글자 확정이다
        e.preventDefault()
        const all = [...(e.currentTarget.closest('.doc-sheet, .bx-sheet, [data-paper]')?.querySelectorAll<HTMLElement>('[contenteditable], button.f') ?? [])]
        const next = all[all.indexOf(e.currentTarget) + 1]
        if (next) next.focus(); else e.currentTarget.blur()
      }}
    />
  )
}
