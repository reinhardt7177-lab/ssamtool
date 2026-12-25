import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { downloadBlob } from '../lib/files'
import { docToHwp, htmlToHwpx } from '../lib/hwp'
import { still } from '../lib/paper'

export type Say = string | { text: string; undo: () => void }
export const SayLine = ({ say, setSay }: { say: Say; setSay: (s: Say) => void }) =>
  <p className="bx-say" role="status">{typeof say === 'string' ? say : <>{say.text} <button onClick={() => { say.undo(); setSay('되돌렸어요.') }}>되돌리기</button></>}</p>

// 빨간펜 쪽지. 누르면 그 자리로 가고, 고치거나 그대로 둘 수 있다
export interface Pen { key: string; text: string; go?: () => void; fix?: { label: string; run: () => void }; keep?: { label?: string; run: () => void } }
export function PenNote({ list, clear, lead = '누르면 그 자리로 가요.' }: { list: Pen[]; clear: string; lead?: string }) {
  return (
    <div className="bx-note" aria-live="polite">
      {list.length ? (
        <>
          <h2>빨간펜 <em>{list.length}곳</em></h2>
          <p>{lead}</p>
          <ol>
            {list.map((m, i) => (
              <li key={m.key}><i>{i + 1}</i>
                {m.go ? <button className="go" onClick={m.go}>{m.text}</button> : <span className="go">{m.text}</span>}
                {(m.fix || m.keep) && (
                  <span className="acts">
                    {m.fix && <button className="fix" onClick={m.fix.run}>{m.fix.label}</button>}
                    {m.keep && <button className="keep" onClick={m.keep.run}>{m.keep.label ?? '그대로 두기'}</button>}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </>
      ) : <><h2>빨간펜 없음</h2><p>{clear}</p></>}
    </div>
  )
}
export const penToDock = (n: number) => ({ className: `n${n ? '' : ' ok'}`, children: n ? `빨간펜 ${n}곳` : '빨간펜 없음' })
export const seeNote = () => document.querySelector('.bx-note')?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' })

// 화면 밖에 그려 둔 서류(out)를 한글 파일로 저장하거나 복사한다. exact: 색·글꼴까지 화면 모양 그대로 (표와 문단으로만 짠 서류)
export function useExport(out: RefObject<HTMLDivElement | null>, fileName: string, setSay: (s: Say) => void, copyText?: string, exact: boolean | 'official' = false) {
  const saveHwpx = async () => {
    setSay('한글 파일 만드는 중… (처음 한 번은 한글 엔진을 받아요)')
    try {
      if (exact) downloadBlob(await docToHwp(out.current!, exact === 'official'), `${safe(fileName)}.hwp`)
      else downloadBlob(await htmlToHwpx(out.current!.innerHTML), `${safe(fileName)}.hwpx`)
      setSay('한글 파일로 저장했어요.')
    } catch (e) { setSay(`한글 파일을 만들지 못했어요: ${(e as Error).message ?? e}`) }
  }
  const copy = async () => {
    const node = out.current!
    const done = copyText === undefined ? '복사했어요. 한글에서 Ctrl+V로 붙여넣으세요.' : '글을 복사했어요. 기안 창에 Ctrl+V로 붙여넣으세요.'
    try {
      if (copyText !== undefined) await navigator.clipboard.writeText(copyText)
      else await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([`<html><body>${node.innerHTML}</body></html>`], { type: 'text/html' }),
        'text/plain': new Blob([node.innerText], { type: 'text/plain' }),
      })])
      setSay(done)
    } catch {
      const range = document.createRange(), sel = getSelection()
      range.selectNodeContents(node)
      sel?.removeAllRanges(); sel?.addRange(range)
      const ok = document.execCommand('copy')
      sel?.removeAllRanges()
      setSay(ok ? done : '이 브라우저에서는 복사가 막혀 있어요. 한글로 저장을 써 주세요.')
    }
  }
  return { saveHwpx, copy }
}
export const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, '_')

// 계산기 영수증: 바뀐 줄이 잠깐 노래지고, 합계가 바뀌면 종이가 조금 밀려 올라온다
export function Tape({ title, chip, lines, total, children }: { title: string; chip?: ReactNode; lines: { name: string; how: string; val: string }[]; total: string; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null), was = useRef(total)
  useEffect(() => {
    if (was.current === total) return
    was.current = total
    el.current!.classList.add('live')
    if (!still()) el.current!.animate([{ transform: 'translateY(-14px)' }, { transform: 'none' }], { duration: 320, easing: 'steps(5)' })
  }, [total])
  return (
    <div className="tape-w"><div className="tape" ref={el}>
      <div className="tape-h"><h2>{title}</h2>{chip}</div>
      <ol>{lines.map((l, i) => <li key={`${i}|${l.how}|${l.val}`}><b>{l.name}</b><span>{l.how}</span><span className="v">{l.val}</span></li>)}</ol>
      <dl className="sum">{children}</dl>
    </div></div>
  )
}

// 파일을 화면 어디에 놓아도 받는다
export function useDrop(onFiles: (fs: File[]) => void) {
  const fn = useRef(onFiles)
  useEffect(() => { fn.current = onFiles })
  useEffect(() => {
    const cl = document.body.classList
    const over = (e: DragEvent) => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); cl.add('drop-over') }
    const out = (e: DragEvent) => { if (!e.relatedTarget) cl.remove('drop-over') }
    const drop = (e: DragEvent) => { cl.remove('drop-over'); if (e.dataTransfer?.files.length) { e.preventDefault(); fn.current([...e.dataTransfer.files]) } }
    addEventListener('dragover', over); addEventListener('dragleave', out); addEventListener('drop', drop)
    return () => { cl.remove('drop-over'); removeEventListener('dragover', over); removeEventListener('dragleave', out); removeEventListener('drop', drop) }
  }, [])
}

export function PickFiles({ accept, multiple = true, onFiles, className, children }: { accept: string; multiple?: boolean; onFiles: (fs: File[]) => void; className?: string; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button className={className} onClick={() => input.current!.click()}>{children}</button>
      <input ref={input} type="file" accept={accept} multiple={multiple} hidden onChange={e => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; if (fs.length) onFiles(fs) }} />
    </>
  )
}

// 복사 단추: 복사해 간 뒤에 글이 바뀌면 붉게 알린다
export function CopyChip({ name, text, setSay }: { name: string; text: string; setSay: (s: Say) => void }) {
  const [was, setWas] = useState<string>()
  const run = async () => { try { await navigator.clipboard.writeText(text); setWas(text) } catch { setSay('복사하지 못했어요. 글을 직접 골라 복사해 주세요.') } }
  return <button className={`cp${was === undefined ? '' : was === text ? ' done' : ' old'}`} onClick={run}>{was === undefined ? `${name} 복사` : was === text ? `${name} 복사함` : '바뀌었어요, 다시 복사'}</button>
}
