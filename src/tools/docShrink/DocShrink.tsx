import JSZip from 'jszip'
import { useEffect, useRef, useState } from 'react'
import { FileGroup, Pick } from '../../components/FileGroup'
import { PickFiles, SayLine, useDrop, type Say } from '../../components/Rail'
import { downloadBlob, extOf, formatBytes, withSuffix } from '../../lib/files'
import { convertHwp, swapExt } from '../../lib/hwp'
import { kindOf, peekPhotos, shrinkToTarget, type Photo, type ShrinkResult } from './shrink'
import '../../desk.css'

type Level = 'gentle' | 'normal' | 'strong'
const LEVELS: Record<Level, { name: string; maxEdge: number; quality: number }> = {
  gentle: { name: '살짝', maxEdge: 2400, quality: 0.85 },
  normal: { name: '보통', maxEdge: 1600, quality: 0.75 },
  strong: { name: '많이', maxEdge: 1200, quality: 0.6 },
}
interface Job { id: number; name: string; size: number; file?: File; photos: Photo[]; note: string; bad?: string; done?: { how: string; result: ShrinkResult } }
const ACCEPT = '.hwp,.hwpx,.docx,.xlsx,.pptx'
const SHOWN = 24 // 사진이 아주 많은 문서는 앞의 것만 펼친다
let seq = 0

export function DocShrink() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [level, setLevel] = useState<Level>('normal')
  const [pngToJpeg, setPng] = useState(true)
  const [mb, setMb] = useState('')
  const [say, setSay] = useState<Say>('')
  const how = `${level}|${pngToJpeg}|${Number(mb) > 0 ? Number(mb) : 0}`
  const patch = (id: number, p: Partial<Job>) => setJobs(js => js.map(j => (j.id === id ? { ...j, ...p } : j)))

  const add = async (files: File[]) => {
    const ok = files.filter(f => kindOf(f.name) || extOf(f.name) === 'hwp'), no = files.filter(f => !ok.includes(f))
    setSay(no.length ? `넣지 못한 파일: ${no.map(f => f.name).join(', ')}. 한글, 워드, 엑셀, PPT만 줄일 수 있어요.` : '')
    const fresh = ok.map(f => ({ f, id: ++seq }))
    setJobs(js => [...js, ...fresh.map(({ f, id }) => ({ id, name: f.name, size: f.size, photos: [], note: '여는 중…' }))])
    for (const { f, id } of fresh) {
      try {
        let file = f
        if (extOf(f.name) === 'hwp') { patch(id, { note: 'HWPX로 바꾸는 중…' }); file = new File([await convertHwp(f, 'hwpx')], swapExt(f.name, 'hwpx')) }
        patch(id, { file, name: file.name, photos: await peekPhotos(file), note: '줄이는 중…' })
      } catch (e) { patch(id, { bad: `열지 못했어요: ${(e as Error).message}` }) }
    }
  }
  useDrop(add)

  // 파일을 놓거나 정도를 바꾸면 하나씩 다시 줄인다. 줄이는 사이에 정도가 또 바뀌면 그 결과는 버린다
  const next = jobs.find(j => j.file && !j.bad && j.done?.how !== how), want = useRef(how)
  useEffect(() => { want.current = how })
  const nextId = next?.id
  useEffect(() => {
    if (!next) return
    let live = true
    const wait = setTimeout(async () => {
      const [lv, png, target] = how.split('|')
      try {
        const { result } = await shrinkToTarget(next.file!, { ...LEVELS[lv as Level], pngToJpeg: png === 'true' }, +target ? +target * 1024 * 1024 : null, s => { if (live) patch(next.id, { note: s }) })
        if (live && want.current === how) patch(next.id, { done: { how, result } })
      } catch (e) { if (live) patch(next.id, { bad: (e as Error).message }) }
    }, 250)
    return () => { live = false; clearTimeout(wait) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- next는 nextId가 같으면 같은 파일이다
  }, [nextId, how])
  const urls = useRef<Photo[]>([])
  useEffect(() => { urls.current = jobs.flatMap(j => j.photos).concat(urls.current.filter(u => !jobs.some(j => j.photos.includes(u)))) })
  useEffect(() => () => urls.current.forEach(p => URL.revokeObjectURL(p.url)), [])

  const ready = jobs.filter(j => j.done?.how === how), busy = jobs.some(j => !j.bad && j.done?.how !== how)
  const before = ready.reduce((s, j) => s + j.size, 0), after = ready.reduce((s, j) => s + j.done!.result.after, 0)
  const save = (j: Job) => downloadBlob(j.done!.result.blob, withSuffix(j.name, '_용량줄임'))
  const saveAll = async () => {
    if (ready.length === 1) save(ready[0])
    else {
      const zip = new JSZip(), taken = new Set<string>()
      for (const j of ready) {
        let n = withSuffix(j.name, '_용량줄임')
        for (let k = 2; taken.has(n); k++) n = withSuffix(j.name, `_용량줄임(${k})`)
        taken.add(n); zip.file(n, j.done!.result.blob)
      }
      downloadBlob(await zip.generateAsync({ type: 'blob' }), '용량줄인_문서.zip')
    }
    setSay('저장했어요. 원본은 그대로 있어요.')
  }
  const remove = (js: Job[], text: string) => { const was = jobs; setJobs(js); setSay({ text, undo: () => setJobs(was) }) }
  const pct = (a: number, b: number) => Math.max(0, Math.round((1 - a / b) * 100))

  if (!jobs.length) return (
    <div className="bench solo wide">
      <section className="deskb">
        <div className="empty"><strong>무거운 문서를<br />놓으세요</strong><p>한글, 워드, 엑셀, PPT 속 사진만 다시 압축해요. 글과 표는 그대로예요.</p>
          <div><PickFiles accept={ACCEPT} onFiles={add}>파일 고르기</PickFiles></div></div>
      </section>
      <aside className="bx-rail"><SayLine say={say} setSay={setSay} /></aside>
    </div>
  )
  return (
    <div className="bench solo wide">
      <section className="deskb">
        <div className="db-bar">
          <span className="db-count">문서 {jobs.length}개, 사진 {jobs.reduce((s, j) => s + j.photos.length, 0)}장</span>
          <Pick legend="줄이는 정도" value={level} onPick={setLevel} options={(Object.keys(LEVELS) as Level[]).map(k => [k, LEVELS[k].name])} />
        </div>
        <div className="board flat">
          {jobs.map(j => (
            <FileGroup key={j.id} name={j.name} onDrop={() => remove(jobs.filter(x => x !== j), `‘${j.name}’ 파일을 뺐어요.`)}>
              {j.photos.length ? (
                <div className="pgs">
                  {j.photos.slice(0, SHOWN).map(p => {
                    const r = j.done?.how === how ? j.done.result.images.find(x => x.path === p.path) : undefined, less = r && r.after < r.before
                    return (
                      <figure key={p.path} className={`ph${r && !less ? ' same' : ''}`} title={r?.note}>
                        <img src={p.url} alt="" loading="lazy" decoding="async" />
                        <figcaption>{less ? <><s>{formatBytes(p.size)}</s><b>{formatBytes(r.after)}</b></> : <>{formatBytes(p.size)}{r && ' 그대로'}</>}</figcaption>
                      </figure>
                    )
                  })}
                  {j.photos.length > SHOWN && <span className="ph-more">사진 {j.photos.length - SHOWN}장 더</span>}
                </div>
              ) : <p className="grp-none">{j.bad ?? (j.done ? '이 문서에는 줄일 사진이 없어요.' : j.note)}</p>}
            </FileGroup>
          ))}
          <PickFiles className="add" accept={ACCEPT} onFiles={add}>+ 파일 더하기</PickFiles>
        </div>
      </section>

      <aside className="bx-rail">
        <div className="memo">
          <div className="memo-h"><h2>줄인 결과</h2></div>
          <ol className="got">
            {jobs.map(j => {
              const r = j.done?.how === how ? j.done.result : undefined, target = Number(mb) * 1024 * 1024
              return (
                <li key={j.id}><b title={j.name}>{j.name}</b>{r && <button className="bx-chip" onClick={() => save(j)}>저장</button>}
                  {j.bad ? <span className="bad">{j.bad}</span> : r ? <small>{formatBytes(j.size)} → {formatBytes(r.after)}</small> : <small role="status">{j.file && j.id !== nextId ? '차례를 기다려요' : j.note}</small>}
                  {r && <span className="gauge"><i style={{ width: `${Math.min(100, Math.max(2, (r.after / j.size) * 100))}%` }} /></span>}
                  {r && target > 0 && r.after > target && <span className="bad">{mb}MB까지는 못 줄였어요. 사진 말고 다른 내용이 클 수 있어요.</span>}
                </li>
              )
            })}
          </ol>
          {before > 0 && <p className="cut">{busy ? '줄이는 중…' : '줄어든 용량'}<strong>{pct(after, before)}%</strong></p>}
        </div>
        <label className="want">목표 용량 <input inputMode="decimal" placeholder="없음" value={mb} onChange={e => setMb(e.target.value.replace(/[^\d.]/g, ''))} /> MB 이하</label>
        <label className="fit"><input type="checkbox" checked={pngToJpeg} onChange={e => setPng(e.target.checked)} />투명하지 않은 PNG는 JPG로 (한글 문서만)</label>
        <div className="bx-out"><button className="main" onClick={saveAll} disabled={!ready.length || busy}>{ready.length > 1 ? '묶어서 저장' : '줄인 파일 저장'}</button><button onClick={() => remove([], '책상을 비웠어요.')}>모두 비우기</button></div>
        <SayLine say={say} setSay={setSay} />
      </aside>
      <div className="bx-dock"><button className="main" onClick={saveAll} disabled={!ready.length || busy}>{busy ? '줄이는 중…' : `${formatBytes(after)}로 저장`}</button></div>
    </div>
  )
}
