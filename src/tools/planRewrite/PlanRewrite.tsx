import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as XLSX from 'xlsx'
import { PickFiles, SayLine, seeNote, useDrop, type Say } from '../../components/Rail'
import { bd } from '../../lib/bd'
import { baseName, downloadBlob, extOf } from '../../lib/files'
import { hwpReplace, hwpText } from '../../lib/hwp'
import { still } from '../../lib/paper'
import { HOLIDAY_YEARS } from '../fieldTrip/days'
import { findChanges, mostYear, restDay, sameWeekday, type Change } from './rewrite'
import '../../ledger.css'
import '../../read.css'
import '../../board.css'

const LAST = new Date().getFullYear()
const W = '일월화수목금토', wd = (y: number, m: number, d: number) => `${m}. ${d}.(${W[new Date(y, m - 1, d).getDay()]})`
const SAMPLE = `${LAST}학년도 과학의 달 행사 운영 계획
1. 근거
가. 초·중등교육법 시행령(${LAST}. 3. 24. 개정)
나. ${LAST}학년도 학교 교육과정 운영 계획
2. 목적
${LAST - 1}학년도 만족도 조사 결과를 반영해 학생이 직접 만드는 활동을 늘린다.
3. 운영 개요
가. 기간: ${LAST}. ${wd(LAST, 4, 20)} ~ ${wd(LAST, 4, 24)}
나. 대상: 전교생 412명
다. 장소: 본교 과학실, 강당
4. 세부 일정
가. 과학 상상화 그리기: ${wd(LAST, 4, 21)} 1~2교시
나. 물로켓 날리기: ${wd(LAST, 4, 22)} 3~4교시
다. 과학관 체험: ${wd(LAST, 4, 23)} 09:00~15:00
5. 결과 활용
가. 결과 보고서는 ${LAST}년 5월 안에 제출한다.
나. 우수 작품은 ${LAST + 1}년 2월 졸업 전시회에 다시 건다.`

const HWP = '.hwp,.hwpx'
// 연도는 뒤 글자까지 묶어 찾지만, 종이에는 연도만 칠한다
const cut = (c: Change, s: string) => (c.kind === '연도' ? s.match(/^20\d\d(?:학년도|년)?/)?.[0] ?? s : s)
const dayPart = (s: string) => s.match(/\d+\.[ \t]*\d+\.?[ \t]*\(.\)$/)?.[0] ?? s

export function PlanRewrite() {
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState(SAMPLE)
  const [from, setFrom] = useState(LAST)
  const [to, setTo] = useState(LAST + 1)
  const [picks, setPicks] = useState<Record<string, boolean>>({}) // 선생님이 켜고 끈 것만 (없으면 기본값)
  const [alt, setAlt] = useState<Record<string, string>>({}) // 같은 요일로 옮긴 날짜
  const [keep, setKeep] = useState<string[]>([]) // 쉬는 날이어도 그대로 두기로 한 날짜
  const [missed, setMissed] = useState<string[]>([])
  const [look, setLook] = useState('')
  const [busy, setBusy] = useState(false)
  const [say, setSay] = useState<Say>('')
  const [view, setView] = useState(1) // 0 작년, 1 겹쳐 보기, 2 올해
  const clear = () => { setPicks({}); setAlt({}); setKeep([]); setMissed([]) }

  const add = async (fs: File[]) => {
    const f = fs.find(x => ['hwp', 'hwpx'].includes(extOf(x.name)))
    if (!f) return setSay('한글 파일(.hwp, .hwpx)만 넣을 수 있어요.')
    setBusy(true); setSay('여는 중… (처음 한 번은 한글 엔진을 받아요)')
    try {
      const t = (await hwpText(f)).replace(/\r/g, ''), y = mostYear(t)
      setFile(f); setText(t); setFrom(y); setTo(y + 1); clear(); setSay('원본은 그대로 두고, 올해 판을 새 파일로 저장해요.')
    } catch (e) { setSay(`열지 못했어요: ${(e as Error).message ?? e}`) }
    setBusy(false)
  }
  useDrop(add)

  const changes = useMemo(() => (from > 1999 && to > 1999 ? findChanges(text, from, to) : []), [text, from, to])
  const isOn = (c: Change) => picks[c.from] ?? c.on
  const toOf = (c: Change) => alt[c.from] ?? c.to
  const on = changes.filter(isOn)
  const warn = on.filter(c => !alt[c.from] && !keep.includes(c.from) && restDay(c))
  const inOrder = useMemo(() => [...changes].sort((a, b) => text.indexOf(a.from) - text.indexOf(b.from)), [changes, text])
  const name = file ? baseName(file.name).split(String(from)).join(String(to)) : ''

  const save = async () => {
    if (!file) return
    setBusy(true); setSay('바꾸는 중…')
    try {
      // 끈 것도 함께 넘겨(같은 글자로) 다른 줄이 그 안을 바꾸지 못하게 한다
      const { blob, counts } = await hwpReplace(file, changes.map(c => [c.from, isOn(c) ? toOf(c) : c.from]))
      downloadBlob(blob, `${name === baseName(file.name) ? `${name}_${to}` : name}.hwpx`)
      const miss = changes.filter((c, i) => isOn(c) && !counts[i]).map(c => c.from)
      setMissed(miss)
      setSay(`${changes.reduce((s, c, i) => s + (isOn(c) ? counts[i] : 0), 0)}곳을 바꿔 저장했어요.${miss.length ? ` 글자 모양이 나뉘어 있어 못 바꾼 ${miss.length}개는 빨간 테두리로 표시했어요. 한글에서 직접 고쳐 주세요.` : ''}`)
    } catch (e) { setSay(`저장하지 못했어요: ${(e as Error).message ?? e}`) }
    setBusy(false)
  }
  const saveTable = () => {
    const rows = [['번호', '종류', '작년', '올해', '앞뒤 글'], ...inOrder.filter(isOn).map((c, i) => [i + 1, c.kind, c.from, toOf(c), c.context])]
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows)
    ws['!cols'] = [{ wch: 6 }, { wch: 8 }, { wch: 26 }, { wch: 26 }, { wch: 50 }]
    XLSX.utils.book_append_sheet(wb, ws, '신구대조')
    downloadBlob(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer]), `${name || '예시 계획서'}_신구대조표.xlsx`)
    setSay('신구대조표를 저장했어요.')
  }
  const copy = async () => { try { await navigator.clipboard.writeText(inOrder.filter(isOn).map(c => `${c.from}\t${toOf(c)}`).join('\n')); setSay('작년과 올해를 나란히 복사했어요.') } catch { setSay('복사하지 못했어요.') } }

  // 올해 종이를 어디까지 덮을지(%). 끄는 동안 종이를 다시 그리지 않게 화면에 바로 적는다
  const box = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), y = useRef(58)
  const setY = useCallback((v: number) => {
    y.current = Math.max(0, Math.min(100, v))
    box.current!.style.setProperty('--y', `${y.current}%`)
    bar.current!.setAttribute('aria-valuenow', String(Math.round(y.current)))
    bar.current!.dataset.edge = y.current < 4 ? 'top' : y.current > 96 ? 'end' : ''
    setView(y.current < 1 ? 0 : y.current > 99 ? 2 : 1)
  }, [])
  const middle = useCallback(() => Math.min(58, 460 / Math.max(1, box.current!.offsetHeight) * 100), []) // 긴 문서에서도 손잡이가 첫 화면에 보이게
  useLayoutEffect(() => { setY(middle()) }, [text, setY, middle])
  const slide = (goal: number) => {
    if (still()) return setY(goal)
    const a = y.current, t0 = performance.now()
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 420); if (!box.current) return; setY(a + (goal - a) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step) }
    requestAnimationFrame(step)
  }
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const h = e.currentTarget
    h.focus({ preventScroll: true }); h.setPointerCapture(e.pointerId)
    h.onpointermove = m => { const r = box.current!.getBoundingClientRect(); setY((m.clientY - r.y) / r.height * 100) }
    h.onpointerup = h.onpointercancel = () => { h.onpointermove = null }
  }
  const see = (c: Change) => {
    slide(100); setLook(''); requestAnimationFrame(() => { setLook(c.from); requestAnimationFrame(() => box.current?.querySelector(`.${bd('new')} .${bd('look')}`)?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' })) })
  }

  const flip = (c: Change) => { setPicks(p => ({ ...p, [c.from]: !isOn(c) })) }
  const paint = (s: string, live: boolean): ReactNode => {
    const hits: [number, number, Change][] = []
    changes.forEach(c => { for (let k = s.indexOf(c.from); k >= 0; k = s.indexOf(c.from, k + 1)) if (!hits.some(h => k < h[1] && h[0] < k + c.from.length)) hits.push([k, k + cut(c, c.from).length, c]) })
    let at = 0
    const out: ReactNode[] = []
    hits.sort((a, b) => a[0] - b[0]).forEach(([a, b, c]) => {
      const o = isOn(c)
      out.push(s.slice(at, a), <span key={a} className={bd(`tk${o ? '' : ' off'}${o && warn.includes(c) ? ' bad' : ''}${look === c.from ? ' look' : ''}${missed.includes(c.from) ? ' miss' : ''}`)}
        {...(live ? { role: 'button', tabIndex: 0, 'aria-pressed': o, onClick: () => flip(c), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(c) } } } : {})}>
        <span className={bd('a')} aria-hidden={o}>{cut(c, c.from)}</span><span className={bd('b')} aria-hidden={!o}>{cut(c, toOf(c))}</span></span>)
      at = b
    })
    return [...out, s.slice(at)]
  }
  const lines = useMemo(() => { const all = text.split('\n').map(l => l.replace(/\s+$/, '')), first = all.findIndex(l => l.trim()); return all.map((s, i) => ({ s, k: i === first ? 't' : /^\s*(\d{1,2}\.(?!\s*\d)|[Ⅰ-Ⅻ]|[■□◆▣])/.test(s) ? 'h' : 'l' })) }, [text])
  const sheet = (live: boolean) => lines.map((l, i) => <p key={i} className={bd(l.k)}>{paint(l.s, live)}</p>)

  return (
    <div className="bench solo rd bd no-print">
      <section className={`book ${bd('pl')}`}>
        <div className="rd-top"><div className="bk-title">{file ? file.name : '예시 계획서'}</div>
          <PickFiles className="cp dash" accept={HWP} multiple={false} onFiles={add}>{file ? '다른 계획서 넣기' : '작년 계획서 넣기'}</PickFiles></div>
        <div className={bd('pl-y')}>
          <label>작년 <input type="number" value={from || ''} onChange={e => { setFrom(Number(e.target.value)); clear() }} /></label><b>→</b>
          <label>올해 <input type="number" value={to || ''} onChange={e => { setTo(Number(e.target.value)); clear() }} /></label>
          <div className="rd-segs">{['작년', '겹쳐 보기', '올해'].map((n, i) => <button key={n} aria-pressed={view === i} onClick={() => slide(i === 1 ? middle() : i * 50)}>{n}</button>)}</div>
        </div>
        <div className={bd('pl-w')} ref={box}>
          <div className={bd('pl-p old')} aria-hidden="true">{sheet(false)}</div>
          <div className={bd('pl-p new')}>{sheet(true)}</div>
          <div className={bd('pl-h')} ref={bar} role="slider" tabIndex={0} aria-label="올해 종이를 어디까지 덮을지" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100} onPointerDown={drag}
            onKeyDown={e => { const k = { ArrowUp: -4, ArrowDown: 4, Home: -100, End: 100 }[e.key]; if (k) { e.preventDefault(); setY(y.current + k) } }}>
            <span className={bd('up')}>올해 {to}</span><i /><span className={bd('dn')}>작년 {from}</span></div>
        </div>
        <p className="rd-foot">{!file && <span className="rd-sample">예시 계획서예요. 작년 한글 파일을 넣으면 바뀌어요. </span>}노란 곳을 누르면 바꾸지 않고 그대로 둬요. 법령 개정일처럼 바꾸면 안 되는 연도는 꺼 두었어요.</p>
      </section>

      <aside className="bx-rail">
        <div className="bx-note">
          <h2>{!changes.length ? '바꿀 곳 없음' : warn.length ? <>살펴볼 날짜 <em>{warn.length}</em></> : '날짜 확인 끝'}</h2>
          {!changes.length ? <p>연도나 요일이 붙은 날짜를 찾지 못했어요. 작년 연도가 맞는지 확인해 주세요.</p>
            : warn.length ? <><p>한 해를 올리니 쉬는 날이 됐어요.</p><ol>{warn.map((c, i) => {
              const n = sameWeekday(c)
              return <li key={c.from}><i>{i + 1}</i><button className="go" onClick={() => see(c)}>{c.to}<small>{restDay(c)}</small></button><span className="acts">
                {n && <button className="fix" onClick={() => { setAlt(a => ({ ...a, [c.from]: n })); setSay({ text: `${dayPart(n)}로 맞췄어요.`, undo: () => setAlt(a => { const x = { ...a }; delete x[c.from]; return x }) }) }}>{dayPart(n)}로</button>}
                <button className="keep" onClick={() => { setKeep(k => [...k, c.from]); setSay({ text: '그대로 뒀어요.', undo: () => setKeep(k => k.filter(x => x !== c.from)) }) }}>그대로 두기</button></span></li>
            })}</ol></> : <p>쉬는 날과 겹치는 일정이 없어요.</p>}
          {!HOLIDAY_YEARS.includes(to) && <p>{to}년 공휴일은 아직 몰라서 주말만 살펴봤어요.</p>}
          {changes.length > 0 && <><p className={bd('memo-w')}>바꿀 곳 {on.length} / {changes.length}</p>
            <div className={bd('cmp')}>{inOrder.map(c => <label key={c.from} className={missed.includes(c.from) ? bd('miss') : ''}><input type="checkbox" checked={isOn(c)} onChange={() => flip(c)} /><span><s>{cut(c, c.from)}</s> {isOn(c) ? cut(c, toOf(c)) : '그대로'}<small>{c.context}</small></span></label>)}</div></>}
        </div>
        <div className="bx-out">
          {file ? <button className="main" disabled={!on.length || busy} onClick={save}>{busy ? '처리 중…' : `${to}년 판 한글로 저장`}</button> : <PickFiles className="main" accept={HWP} multiple={false} onFiles={add}>{busy ? '여는 중…' : '작년 계획서 넣기'}</PickFiles>}
          <button disabled={!on.length} onClick={saveTable}>신구대조표 엑셀</button><button disabled={!on.length} onClick={copy}>바뀐 곳 복사</button></div>
        <SayLine say={say} setSay={setSay} />
      </aside>
      <div className="bx-dock"><button className={`n${warn.length ? '' : ' ok'}`} onClick={seeNote}>{warn.length ? `살펴볼 날짜 ${warn.length}` : '날짜 확인 끝'}</button>
        {file ? <button className="main" disabled={busy} onClick={save}>{to}년 판 저장</button> : <PickFiles className="main" accept={HWP} multiple={false} onFiles={add}>작년 계획서 넣기</PickFiles>}</div>
    </div>
  )
}
