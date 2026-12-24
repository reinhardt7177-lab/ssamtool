import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { flat } from '../lib/cells'
import { calc } from '../lib/num'
import type { Say } from './Rail'

export interface Col<T> {
  k: keyof T & string; name: string
  cls: string                      // 폰에서 놓일 자리 (f-name, f-spec, f-qty …)와 정렬(r, c)
  w?: number; num?: boolean; ask?: string
  pick?: [string, string][]        // 고르는 칸이면 [값, 이름]
}
const won = (n: number) => n.toLocaleString('ko-KR')

// 숫자 칸은 쓰는 동안 쓴 글자를 그대로 두고, 나올 때 계산한 수로 바꾼다
function Cell({ value, num, plain, onChange, ...rest }: { value: string | number; num?: boolean; plain?: boolean; onChange: (v: string | number) => void; 'data-k': string; 'aria-label': string; placeholder?: string }) {
  const [raw, setRaw] = useState<string | null>(null)
  return <input {...rest} inputMode={num ? 'decimal' : undefined} value={raw ?? (typeof value === 'number' ? (plain ? String(value) : won(value)) : value)}
    onFocus={e => e.target.select()} onBlur={() => setRaw(null)}
    onChange={e => { if (num) setRaw(e.target.value); onChange(num ? calc(e.target.value) : e.target.value) }} />
}

// 종이에 바로 쓰는 표. 맨 아래 빈 줄에 쓰면 새 줄이 되고, Enter와 위아래 화살표로 칸을 옮긴다
export function Ledger<T extends object>({ cols, rows, onRows, blank, outs, foot, marks, parse, setSay, fresh, className = '' }: {
  cols: Col<T>[]; rows: T[]; onRows: (r: T[]) => void; blank: T
  outs: { name: string; w: number; cls: string; get: (i: number) => string }[]   // 저절로 계산되는 칸
  foot: string[]                                                                 // 그 칸들의 합계
  marks: Map<string, number>                                                     // 'rows.0.price' → 빨간펜 번호
  parse: (text: string) => { items: T[]; skipped: number }                       // 첫 칸에 붙여넣은 표 읽기
  setSay: (s: Say) => void
  className?: string
  fresh?: number                                                                 // 이 줄부터는 방금 들어온 줄
}) {
  const body = useRef<HTMLTableSectionElement>(null)
  const at = (i: number, k: string) => body.current?.querySelector<HTMLElement>(`[data-k="rows.${i}.${k}"]`)?.focus()
  const set = (i: number, k: string, v: string | number) => onRows(i === rows.length ? [...rows, { ...blank, [k]: v }] : rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  const change = (next: T[], text: string) => { const was = rows; onRows(next); setSay({ text, undo: () => onRows(was) }) }

  const keys = (e: KeyboardEvent, i: number, k: string) => {
    if (e.nativeEvent.isComposing) return
    const d = e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : 0
    if (!d || i + d < 0) return
    e.preventDefault()
    if (i + d >= rows.length) at(rows.length, cols[0].k); else at(i + d, k)
  }
  const paste = (e: ClipboardEvent, i: number, c: number) => {
    const text = flat(e.clipboardData.getData('text')).replace(/\s+$/, '')
    if (!/[\t\n]/.test(text)) return
    e.preventDefault()
    if (c === 0) {
      const got = parse(text)
      if (got.items.length) {
        const next = [...rows]; next.splice(i, 0, ...got.items)
        change(next, `${got.items.length}줄을 넣었어요.${got.skipped ? ` 숫자를 찾지 못한 ${got.skipped}줄은 뺐어요.` : ''}`)
        return
      }
    }
    // 한 열이나 몇 칸만 복사해 온 것: 지금 칸부터 아래와 오른쪽으로 채운다
    const next = rows.map(r => ({ ...r }))
    text.split(/\r?\n/).forEach((line, y) => {
      if (i + y > next.length) return
      if (i + y === next.length) { if (c > 0) return; next.push({ ...blank }) }
      line.split('\t').forEach((v, x) => { const col = cols[c + x]; if (col && !col.pick) Object.assign(next[i + y], { [col.k]: col.num ? calc(v) : v.trim() }) })
    })
    flushSync(() => (document.activeElement as HTMLElement).blur())
    change(next, '붙여넣은 칸을 채웠어요.')
  }

  return (
    <table className={`bk ${className}`}>
      <colgroup><col style={{ width: 36 }} />{cols.map(c => <col key={c.k} style={{ width: c.w }} />)}{outs.map(o => <col key={o.name} style={{ width: o.w }} />)}<col style={{ width: 38 }} /></colgroup>
      <thead><tr><th /><>{cols.map(c => <th key={c.k} className={c.cls}>{c.name}</th>)}</>{outs.map(o => <th key={o.name} className="r">{o.name}</th>)}<th /></tr></thead>
      <tbody ref={body}>
        {[...rows, null].map((r, i) => (
          <tr key={i} className={r ? (fresh !== undefined && i >= fresh ? 'fresh' : '') : 'new'}>
            <td className="i">{r ? i + 1 : '+'}</td>
            {cols.map((c, x) => {
              const p = `rows.${i}.${c.k}`, n = r ? marks.get(p) : undefined, v = r ? (r[c.k] as string | number) : ''
              return (
                <td key={c.k} className={`${c.cls}${c.num ? ' num' : ''}${n ? ' pen' : ''}`} data-n={n}>
                  {c.pick
                    ? r && <select data-k={p} aria-label={`${i + 1}번 ${c.name}`} value={String(v)} onChange={e => set(i, c.k, e.target.value)}>{c.pick.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
                    : <div onKeyDown={e => keys(e, i, c.k)} onPaste={e => paste(e, i, x)}><Cell data-k={p} aria-label={`${i + 1}번 ${c.name}`} placeholder={r ? c.ask : x ? '' : `${c.name}${/[가-힣]$/.test(c.name) && (c.name.charCodeAt(c.name.length - 1) - 0xAC00) % 28 ? '을' : '를'} 쓰세요`} value={v} num={c.num} plain={c.cls.includes('f-qty')} onChange={s => set(i, c.k, s)} /></div>}
                </td>
              )
            })}
            {outs.map(o => <td key={o.name} className={`amt r num ${o.cls}`} data-l={o.name}>{r && o.get(i)}</td>)}
            <td className="del">{r && <button className="x" tabIndex={-1} aria-label={`${i + 1}번 줄 빼기`} onClick={() => change(rows.filter((_, j) => j !== i), `‘${String(r[cols[0].k]) || '빈 줄'}’ 줄을 뺐어요.`)}>×</button>}</td>
          </tr>
        ))}
      </tbody>
      <tfoot><tr><td /><td colSpan={cols.length}>합계</td>{foot.map((f, i) => <td key={i} className="r num" data-l={outs[i].name}>{f}</td>)}<td /></tr></tfoot>
    </table>
  )
}
