import JSZip from 'jszip'
import { useEffect, useRef, useState } from 'react'
import { FileGroup, Pick } from '../../components/FileGroup'
import { PickFiles, SayLine, useDrop, type Say } from '../../components/Rail'
import { downloadBlob, extOf, formatBytes } from '../../lib/files'
import { convertHwp, hwpCover, swapExt, type HwpTarget } from '../../lib/hwp'
import { drawPages } from '../../lib/pdf'
import '../../desk.css'

interface Job { id: number; file: File; cover?: { img: string; pages?: number; ratio: number }; note?: string; bad?: string; out?: { to: HwpTarget; blob: Blob; name: string } }
const FROM: Record<HwpTarget, string[]> = { hwpx: ['hwp', 'pdf'], hwp: ['hwpx', 'pdf'], pdf: ['hwp', 'hwpx'] }
const NOTE: Record<HwpTarget, string> = {
  hwpx: 'PDF를 한글로 바꾸면 글자와 배치를 최대한 살려요. 스캔한 PDF는 글자를 읽지 못해요.',
  hwp: '예전 한글에서도 열리는 형식이에요. 스캔한 PDF는 글자를 읽지 못해요.',
  pdf: '쪽마다 그림으로 만들어요. 인쇄와 첨부에는 충분하지만 글자를 복사할 수는 없어요.',
}
const ACCEPT = '.hwp,.hwpx,.pdf'
let seq = 0

export function Convert() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [to, setTo] = useState<HwpTarget>('hwpx')
  const [busy, setBusy] = useState(false)
  const [say, setSay] = useState<Say>('')
  const patch = (id: number, p: Partial<Job>) => setJobs(js => js.map(j => (j.id === id ? { ...j, ...p } : j)))
  const fits = (j: Job, t = to) => FROM[t].includes(extOf(j.file.name))

  const add = async (files: File[]) => {
    const ok = files.filter(f => /\.(hwpx?|pdf)$/i.test(f.name)), no = files.filter(f => !ok.includes(f))
    setSay(no.length ? `넣지 못한 파일: ${no.map(f => f.name).join(', ')}. 한글과 PDF만 바꿀 수 있어요.` : '')
    const fresh = ok.map(file => ({ id: ++seq, file }))
    if (!jobs.length && fresh.length && !fresh.some(j => fits(j))) setTo(fresh.some(j => fits(j, 'pdf')) ? 'pdf' : 'hwp') // 이미 그 형식인 파일만 놓았을 때
    setJobs(js => [...js, ...fresh])
    for (const { id, file } of fresh) {
      try {
        if (extOf(file.name) === 'pdf') { const [p] = await drawPages(new Uint8Array(await file.arrayBuffer()), 1); patch(id, { cover: { img: p.img, ratio: p.w / p.h } }) }
        else patch(id, { cover: await hwpCover(file) })
      } catch { patch(id, { note: '미리 볼 수 없는 파일이에요' }) }
    }
  }
  useDrop(add)
  const urls = useRef(new Set<string>())
  useEffect(() => { for (const j of jobs) if (j.cover) urls.current.add(j.cover.img) }, [jobs])
  useEffect(() => { const all = urls.current; return () => all.forEach(u => URL.revokeObjectURL(u)) }, [])

  const can = jobs.filter(j => fits(j)), T = to.toUpperCase()
  const pack = async (outs: { blob: Blob; name: string }[]) => {
    if (outs.length === 1) return downloadBlob(outs[0].blob, outs[0].name)
    const zip = new JSZip(), taken = new Set<string>()
    for (const o of outs) {
      let n = o.name
      for (let k = 2; taken.has(n); k++) n = o.name.replace(/(\.[^.]+)$/, `(${k})$1`) // 이름이 같은 HWP와 PDF를 함께 넣었을 때
      taken.add(n); zip.file(n, o.blob)
    }
    downloadBlob(await zip.generateAsync({ type: 'blob' }), '형식변환.zip')
  }
  const run = async () => {
    setBusy(true)
    const outs: { blob: Blob; name: string }[] = []
    let failed = 0
    for (const [i, j] of can.entries()) {
      if (j.out?.to === to) { outs.push(j.out); continue }
      setSay(`${T}로 바꾸는 중… ${can.length > 1 ? `${i + 1}/${can.length}` : ''}`)
      await new Promise(r => setTimeout(r, 30)) // 진행 문구가 먼저 그려지게
      try {
        const out = { to, blob: await convertHwp(j.file, to), name: swapExt(j.file.name, to) }
        patch(j.id, { out, bad: undefined }); outs.push(out)
      } catch (e) { failed++; patch(j.id, { bad: `바꾸지 못했어요: ${(e as Error).message ?? e}` }) }
    }
    if (outs.length) await pack(outs)
    setSay(`${outs.length ? `${outs.length}개를 ${T}로 바꿔 저장했어요.` : ''}${failed ? ` ${failed}개는 바꾸지 못했어요.` : ''}`.trim())
    setBusy(false)
  }
  const remove = (js: Job[], text: string) => { const was = jobs; setJobs(js); setSay({ text, undo: () => setJobs(was) }) }

  if (!jobs.length) return (
    <div className="bench solo wide">
      <section className="deskb">
        <div className="empty"><strong>바꿀 파일을<br />놓으세요</strong><p>한글 프로그램 없이 HWP, HWPX, PDF를 서로 바꿔요. 처음 한 번은 한글 엔진(약 10MB)을 받아요.</p>
          <div><PickFiles accept={ACCEPT} onFiles={add}>파일 고르기</PickFiles></div></div>
      </section>
      <aside className="bx-rail"><SayLine say={say} setSay={setSay} /></aside>
    </div>
  )
  return (
    <div className="bench solo wide">
      <section className="deskb">
        <div className="db-bar">
          <span className="db-count">파일 {jobs.length}개</span>
          <Pick legend="바꿀 형식" value={to} disabled={busy} onPick={setTo} options={[['hwpx', 'HWPX'], ['hwp', 'HWP'], ['pdf', 'PDF']]} />
        </div>
        <div className="board">
          {jobs.map(j => (
            <FileGroup key={j.id} name={j.file.name} onDrop={() => !busy && remove(jobs.filter(x => x !== j), `‘${j.file.name}’ 파일을 뺐어요.`)}>
              <div className="cover-p" style={{ aspectRatio: j.cover?.ratio ?? .707 }}>
                {j.cover ? <img src={j.cover.img} alt="첫 쪽" /> : j.note ?? '여는 중…'}
                {j.cover?.pages && <span>{j.cover.pages}쪽</span>}
              </div>
            </FileGroup>
          ))}
          <PickFiles className="add" accept={ACCEPT} onFiles={add}>+ 파일 더하기<small>끌어다 놓아도 돼요</small></PickFiles>
        </div>
      </section>

      <aside className="bx-rail">
        <div className="memo">
          <div className="memo-h"><h2>{T}로 바꾸기</h2></div>
          <ol className="got">
            {jobs.map(j => (
              <li key={j.id}><b title={j.file.name}>{fits(j) ? swapExt(j.file.name, to) : j.file.name}</b>
                {j.out?.to === to && <button className="bx-chip" onClick={() => downloadBlob(j.out!.blob, j.out!.name)}>저장</button>}
                {j.bad ? <span className="bad">{j.bad}</span> : <small>{!fits(j) ? `이미 ${T}라서 빼고 바꿔요` : j.out?.to === to ? `${formatBytes(j.file.size)} → ${formatBytes(j.out.blob.size)}` : `${extOf(j.file.name).toUpperCase()}, ${formatBytes(j.file.size)}`}</small>}
              </li>
            ))}
          </ol>
        </div>
        <p className="hint-l">{NOTE[to]}</p>
        <div className="bx-out"><button className="main" onClick={run} disabled={busy || !can.length}>{busy ? '바꾸는 중…' : `${T}로 바꿔 저장`}</button><button disabled={busy} onClick={() => remove([], '책상을 비웠어요.')}>모두 비우기</button></div>
        <SayLine say={say} setSay={setSay} />
      </aside>
      <div className="bx-dock"><button className="main" onClick={run} disabled={busy || !can.length}>{busy ? '바꾸는 중…' : `${T}로 바꿔 저장`}</button></div>
    </div>
  )
}
