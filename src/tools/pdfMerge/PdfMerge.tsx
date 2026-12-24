import { useState } from 'react'
import { GRID, PageDesk } from '../../components/PageDesk'
import { PenNote, penToDock, PickFiles, safe, SayLine, seeNote, useDrop, type Pen, type Say } from '../../components/Rail'
import { Edit } from '../../job/Edit'
import { dropPage, edit, ratio, rename, used, type Desk } from '../../lib/desk'
import { baseName, downloadBlob, extOf, formatBytes } from '../../lib/files'
import { still } from '../../lib/paper'
import { attachmentText, joinPages, newId, openPages, PDF_EXT, type Page } from '../../lib/pdf'
import '../../desk.css'

const ACCEPT = '.pdf,image/*'
// 예시 묶음 한 파일을 쪽수대로 나눠 다섯 파일처럼 놓는다
const SAMPLE: [string, number][] = [['현장체험학습 실시 계획', 1], ['학부모 안내문 및 동의서', 2], ['학년 협의회 협의록', 1], ['안전교육 출석부', 1], ['모둠 이름표', 2]]

// 파일을 차례로 펼쳐 책상 끝에 놓는다. 못 연 파일은 까닭과 함께 돌려준다
export async function layOut(files: File[], put: (name: string, pages: Page[]) => void, tell: (s: string) => void) {
  const bad: string[] = []
  for (const f of files) {
    try {
      if (!PDF_EXT.includes(extOf(f.name))) throw new Error(/hwpx?$/i.test(f.name) ? '한글 파일은 형식 변환에서 먼저 PDF로 바꿔 주세요' : 'PDF와 사진만 넣을 수 있어요')
      put(baseName(f.name), await openPages(f, (n, all) => tell(`${f.name} 펼치는 중… ${all > 1 ? `${n}/${all}쪽` : ''}`)))
    } catch (e) {
      const m = (e as Error).message ?? ''
      bad.push(`${f.name} (${/password|잠긴/i.test(m) ? '잠긴 PDF라 암호나 제한을 풀어야 해요' : /[가-힣]/.test(m) ? m : '파일이 깨졌거나 열 수 없어요'})`)
    }
  }
  return bad
}

export function PdfMerge() {
  const [desk, setDesk] = useState<Desk<Page>>({ files: [], pages: [] })
  const [up, setUp] = useState(1)
  const [fit, setFit] = useState(true) // 사진을 A4에 맞춘다
  const [out, setOut] = useState('붙임_합본')
  const [keep, setKeep] = useState<string[]>([])
  const [say, setSay] = useState<Say>('')
  const [busy, setBusy] = useState(false)
  const files = used(desk), n = desk.pages.length

  const add = async (fs: File[]) => {
    if (busy) return
    setBusy(true)
    let ok = 0
    const bad = await layOut(fs, (name, pages) => {
      ok++
      setDesk(d => ({ files: [...d.files, { id: pages[0].fid, name }], pages: [...d.pages, ...pages.map(p => (fit || !p.photo ? p : swap(p)))] }))
    }, setSay)
    setBusy(false)
    setSay([ok && `파일 ${ok}개를 펼쳤어요.`, bad.length && `못 넣은 파일: ${bad.join(', ')}`].filter(Boolean).join(' '))
  }
  useDrop(add)
  const sample = async () => {
    setBusy(true); setSay('예시를 펼치는 중…')
    try {
      const res = await fetch('/samples/pdf-merge.pdf')
      if (!res.ok) throw new Error()
      const all = await openPages(new File([await res.blob()], '예시.pdf')), fs = SAMPLE.map(([name]) => ({ id: newId(), name }))
      const owner = SAMPLE.flatMap(([, count], i) => Array<number>(count).fill(fs[i].id))
      setDesk({ files: fs, pages: all.map((p, i) => ({ ...p, fid: owner[i] })) }); setSay('')
    } catch { setSay('예시를 받지 못했어요. 인터넷을 확인해 주세요.') }
    setBusy(false)
  }

  // 사진 쪽의 'A4에 맞춘 것'과 '원래 크기'를 맞바꾼다
  const swap = (p: Page): Page => (p.photo ? { ...p, ...p.photo, photo: { src: p.src, w: p.w, h: p.h, img: p.img } } : p)
  const toggleFit = () => { setFit(f => !f); setDesk(d => ({ ...d, pages: d.pages.map(swap) })) }

  const pens: (Pen & { page: number })[] = desk.pages.flatMap((p, i) => {
    const go = () => { const el = document.querySelector<HTMLElement>(`.pg[data-id="${p.id}"]`); el?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); el?.focus({ preventScroll: true }) }
    const note = (kind: string, text: string, label: string, run: () => void) => (keep.includes(kind + p.id) ? [] : [{ page: p.id, key: kind + p.id, text, go, fix: { label, run }, keep: { run: () => setKeep(k => [...k, kind + p.id]) } }])
    if (p.blank) return note('b', `${i + 1}쪽이 비어 있어요`, '빼기', () => { const was = desk; setDesk(dropPage(desk, p.id)); setSay({ text: `${i + 1}쪽을 뺐어요.`, undo: () => setDesk(was) }) })
    if (!p.photo && ratio(p) > 1) return note('s', `${i + 1}쪽이 옆으로 놓였어요`, '세우기', () => setDesk(edit(desk, p.id, { rot: (p.rot + 90) % 360 })))
    return []
  })
  const marks = new Map(pens.map((p, i) => [p.page, i + 1]))

  const save = async () => {
    setBusy(true); setSay('합치는 중…')
    try {
      const bytes = await joinPages(desk.pages, up), name = `${safe(out.trim()) || '합본'}.pdf`
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), name)
      setSay(`${name} 파일로 저장했어요 (${formatBytes(bytes.length)}).`)
    } catch (e) { setSay(`합치지 못했어요: ${(e as Error).message}`) }
    setBusy(false)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(attachmentText(files.map(f => f.name))); setSay('붙임 문구를 복사했어요. 기안 창에 Ctrl+V로 붙여넣으세요.') } catch { setSay('복사하지 못했어요. 글을 직접 골라 복사해 주세요.') }
  }
  const clear = () => { const was = desk; setDesk({ files: [], pages: [] }); setSay({ text: '책상을 비웠어요.', undo: () => setDesk(was) }) }

  if (!n) return (
    <div className="bench solo wide">
      <section className="deskb">
        <div className="empty"><strong>여기에 파일을<br />놓으세요</strong><p>PDF와 사진을 넣으면 쪽마다 펼쳐 놓아요.</p>
          <div><PickFiles accept={ACCEPT} onFiles={add}>파일 고르기</PickFiles><button onClick={sample} disabled={busy}>예시로 보기</button></div></div>
      </section>
      <aside className="bx-rail"><SayLine say={say} setSay={setSay} /></aside>
    </div>
  )
  return (
    <div className="bench solo wide">
      <section className="deskb">
        <div className="db-bar">
          <span className="db-count">{up > 1 ? `${n}쪽을 종이 ${Math.ceil(n / up)}장에` : `파일 ${files.length}개, 모두 ${n}쪽`}</span>
          <fieldset className="nup"><legend>한 장에</legend>
            {Object.entries(GRID).map(([k, [c]]) => (
              <button key={k} aria-pressed={up === +k} aria-label={`한 장에 ${k}쪽`} className={k === '1' || k === '4' ? '' : 'l'} onClick={() => setUp(+k)}>
                <i style={{ gridTemplateColumns: `repeat(${c}, 1fr)` }}>{Array.from({ length: +k }, (_, i) => <b key={i} />)}</i>{k}쪽
              </button>
            ))}
          </fieldset>
        </div>
        <PageDesk desk={desk} setDesk={setDesk} setSay={setSay} up={up} marks={marks}
          add={<PickFiles className="add" accept={ACCEPT} onFiles={add}>+ 파일 더하기<small>끌어다 놓아도 돼요</small></PickFiles>} />
      </section>

      <aside className="bx-rail">
        <PenNote list={pens} clear="빈 쪽도, 옆으로 놓인 쪽도 없어요." lead="합치기 전에 살펴보세요." />
        <div className="memo">
          <div className="memo-h"><h2>공문 붙임</h2><button className="bx-chip" onClick={copy}>복사</button></div>
          <ol>
            {files.map((f, i) => (
              <li key={f.id}><b>{i ? '' : '붙임'}</b><i>{files.length > 1 && `${i + 1}.`}</i>
                <span><Edit className="bx-e" value={f.name} ask="이름" label={`붙임 ${i + 1} 이름`} onChange={v => setDesk(d => rename(d, f.id, v))} /> 1부.{i === files.length - 1 && <>&nbsp; 끝.</>}</span></li>
            ))}
          </ol>
        </div>
        {desk.pages.some(p => p.photo) && <label className="fit"><input type="checkbox" checked={fit} onChange={toggleFit} />사진을 A4 한 장에 맞추기</label>}
        <label className="fname"><input aria-label="저장할 파일 이름" value={out} onChange={e => setOut(e.target.value)} />.pdf</label>
        <div className="bx-out"><button className="main" onClick={save} disabled={busy}>PDF 하나로 합치기</button><button onClick={clear}>모두 비우기</button></div>
        <SayLine say={say} setSay={setSay} />
      </aside>

      <div className="bx-dock">
        <button {...penToDock(pens.length)} onClick={seeNote} />
        <button className="main" onClick={save} disabled={busy}>PDF로 합치기</button>
      </div>
    </div>
  )
}
