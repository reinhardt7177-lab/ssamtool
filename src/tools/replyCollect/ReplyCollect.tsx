import { useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { PickFiles, safe, SayLine, seeNote, useDrop, type Say } from '../../components/Rail'
import { isTable, readTable, TABLES, usePasteAll } from '../../components/Read'
import { Edit } from '../../job/Edit'
import { bd } from '../../lib/bd'
import { downloadBlob } from '../../lib/files'
import { loadRoster, saveRoster, type Student } from '../../lib/roster'
import { moveAnswers, readPaste, type Answers } from './replies'
import '../../ledger.css'
import '../../read.css'
import '../../board.css'

interface State { title: string; due: string; className: string; options: string[]; roster: Student[]; answers: Answers }

const STORE = 'ssamtool.replies.v1'
const SAMPLE_NAMES = '김하늘 이도윤 박서연 최지호 정하은 강민준 조서아 윤시우 장예린 임도현 한지안 오유준 서하린 신은우 권나연 황지후 안소율 송건우 류채원 전태윤 홍다인 문시현 양주원 배수아'.split(' ')
const DEFAULT: State = {
  title: '현장체험학습 참가 동의서', due: '1. 8.(금)', className: '4학년 2반', options: ['동의', '동의하지 않음'],
  roster: SAMPLE_NAMES.map((name, i) => ({ no: i + 1, name })),
  answers: { 1: 0, 2: 0, 3: 0, 5: 1, 6: 0, 7: 0, 9: 0, 10: 0, 11: 0, 12: 0, 14: 0, 15: 0, 16: 0, 18: 0, 19: 0, 20: 0, 21: 1, 23: 0 },
}
const MAX = 5 // 선택지 색이 다섯 가지

function load(): { s: State; sample: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (v) return { s: v, sample: false }
  } catch { /* 저장된 것이 없으면 예시로 시작 */ }
  const roster = loadRoster()
  return roster.length ? { s: { ...DEFAULT, roster, answers: {} }, sample: false } : { s: DEFAULT, sample: true }
}

const jong = (w: string) => { const c = w.trim().charCodeAt(w.trim().length - 1) - 0xAC00; return c >= 0 && c < 11172 ? c % 28 : 0 }
const eul = (w: string) => (jong(w) ? '을' : '를'), ro = (w: string) => (jong(w) && jong(w) !== 8 ? '으로' : '로')

export function ReplyCollect() {
  const init = useMemo(load, [])
  const [s, setS] = useState<State>(init.s)
  const [isSample, setIsSample] = useState(init.sample)
  const [hand, setHand] = useState(0) // 들고 있는 도장. -1은 안 냄
  const [just, setJust] = useState<number[]>([])
  const [nums, setNums] = useState('')
  const [opts, setOpts] = useState<string | null>(null) // 선택지를 고치는 중
  const [copied, setCopied] = useState<string>()
  const [say, setSay] = useState<Say>('')
  const live = useRef(s)
  useEffect(() => { live.current = s })
  // 예시 명단인 동안은 저장하지 않는다. 우리 반 명단을 넣어야 진짜 기록이 된다
  useEffect(() => { if (!isSample) try { localStorage.setItem(STORE, JSON.stringify(s)) } catch { /* 저장 못 해도 동작에는 문제 없음 */ } }, [s, isSample])
  const upd = (patch: Partial<State>) => setS(p => ({ ...p, ...patch }))

  const nameOf = (k: number) => (k < 0 ? '안 냄' : s.options[k])
  const back = (answers: Answers) => () => upd({ answers })
  const put = (nos: number[]) => {
    const a = { ...live.current.answers }, v = hand < 0 ? undefined : hand, hit = nos.filter(n => a[n] !== v)
    if (!hit.length) return 0
    hit.forEach(n => { if (v === undefined) delete a[n]; else a[n] = v })
    live.current = { ...live.current, answers: a } // 문지르는 동안에는 다시 그리기 전에도 이어서 센다
    upd({ answers: a }); setJust(hit)
    return hit.length
  }
  const told = `"${nameOf(hand)}"${ro(nameOf(hand))}`
  const one = (st: Student) => { const was = live.current.answers; if (put([st.no])) setSay({ text: `${st.name} 학생을 ${told} 표시했어요.`, undo: back(was) }) }

  // 마우스로는 문질러서, 손가락으로는 눌러서 찍는다 (손가락으로 문지르면 화면이 밀려야 하니까)
  const rub = (e: React.PointerEvent) => {
    const at = (t: Element | null) => t?.closest<HTMLElement>('[data-no]')?.dataset.no
    const first = at(e.target as Element)
    if (!first || e.button || e.pointerType === 'touch') return
    e.preventDefault()
    const was = live.current.answers
    let n = put([Number(first)])
    const move = (m: PointerEvent) => { const x = at(document.elementFromPoint(m.clientX, m.clientY)); if (x) n += put([Number(x)]) }
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (n) setSay({ text: `${n}명을 ${told} 표시했어요.`, undo: back(was) }) }
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
  }
  const byNumber = () => {
    const all = [...new Set((nums.match(/\d+/g) ?? []).map(Number))], ok = all.filter(n => s.roster.some(x => x.no === n)), no = all.filter(n => !ok.includes(n)), was = s.answers
    put(ok); setNums('')
    setSay(!all.length ? '번호를 띄어 쓰고 Enter를 누르세요.' : { text: `${ok.length ? `${ok.join(', ')}번을 ${told} 표시했어요.` : ''}${no.length ? ` ${no.join(', ')}번은 없는 번호예요.` : ''}`, undo: back(was) })
  }
  const count = s.options.length
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (/^\d$/.test(e.key) && Number(e.key) <= count) setHand(Number(e.key) - 1)
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [count])

  const setOptions = () => {
    const options = [...new Set((opts ?? '').split(',').map(x => x.trim()).filter(Boolean))].slice(0, MAX)
    setOpts(null)
    if (!options.length || options.join() === s.options.join()) return
    const was = s, answers = moveAnswers(s.answers, s.options, options), gone = Object.keys(s.answers).length - Object.keys(answers).length
    upd({ options, answers }); setHand(0)
    setSay({ text: gone ? `선택지를 고쳤어요. 없앤 선택지에 있던 ${gone}명은 다시 표시해 주세요.` : '선택지를 고쳤어요.', undo: () => upd({ options: was.options, answers: was.answers }) })
  }

  const read = (t: string) => {
    const r = readPaste(t, s.roster, s.options), was = s, wasSample = isSample, wasRoster = loadRoster()
    if (!r) return setSay('이름을 찾지 못했어요. 한 줄에 한 명씩 번호와 이름, 또는 이름과 응답을 넣어 주세요.')
    if (r.kind === 'replies') {
      upd({ answers: { ...s.answers, ...r.got } }); setJust(Object.keys(r.got).map(Number))
      return setSay({ text: `${Object.keys(r.got).length}명 응답을 넣었어요.${r.lost.length ? ` 맞추지 못한 줄 ${r.lost.length}개: ${r.lost.slice(0, 3).join(' / ')}` : ''}`, undo: back(was.answers) })
    }
    upd({ roster: r.list, answers: {} }); setIsSample(false); saveRoster(r.list)
    setSay({ text: `우리 반 ${r.list.length}명 명단으로 바꿨어요.`, undo: () => { setS(was); setIsSample(wasSample); if (wasSample) localStorage.removeItem(STORE); if (wasRoster.length) saveRoster(wasRoster); else localStorage.removeItem('ssamtool.roster.v1') } })
  }
  usePasteAll(t => (isTable(t) ? read(t) : false))
  const files = (fs: File[]) => readTable(fs, read, setSay)
  useDrop(files)
  const clip = async () => { try { read(await navigator.clipboard.readText()) } catch { setSay('구글 설문이나 엑셀에서 이름과 응답을 복사한 뒤 Ctrl+V를 누르세요.') } }

  const missing = s.roster.filter(x => s.answers[x.no] === undefined), done = s.roster.length - missing.length
  const counts = s.options.map((_, k) => s.roster.filter(x => s.answers[x.no] === k).length)
  const notice = `[${s.className}] ${s.title}${eul(s.title)} 아직 내지 않은 학생이 ${missing.length}명 있어요. ${s.due}까지 꼭 보내 주세요. 이미 보내 주신 가정은 감사합니다.`
  const copy = async () => { try { await navigator.clipboard.writeText(notice); setCopied(notice) } catch { setSay('복사하지 못했어요.') } }
  const copyList = async () => { try { await navigator.clipboard.writeText(missing.map(x => `${x.no}. ${x.name}`).join('\n')); setSay('안 낸 학생 명단을 복사했어요. 선생님만 보세요.') } catch { setSay('복사하지 못했어요.') } }
  const copyName = copied === undefined ? '안내 문구 복사' : copied === notice ? '복사했어요' : '바뀌었어요, 다시 복사'
  const saveXlsx = () => {
    const rows = [['번호', '이름', '회신'], ...s.roster.map(x => [x.no, x.name, s.answers[x.no] === undefined ? '미제출' : s.options[s.answers[x.no]]]), [], ['합계', '', ''], ...s.options.map((o, k) => ['', o, counts[k]]), ['', '미제출', missing.length]]
    const ws = XLSX.utils.aoa_to_sheet(rows), wb = XLSX.utils.book_new()
    ws['!cols'] = [{ wch: 6 }, { wch: 12 }, { wch: 16 }]
    XLSX.utils.book_append_sheet(wb, ws, '회신 현황')
    downloadBlob(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer]), `${safe(`${s.className} ${s.title}`)} 회신 현황.xlsx`)
    setSay('엑셀로 저장했어요.')
  }
  const empty = () => { const was = s.answers; upd({ answers: {} }); setSay({ text: '표시를 모두 비웠어요. 새 회신서 이름을 쓰세요.', undo: back(was) }) }

  return (
    <div className={`bench solo rd bd no-print ${bd('reply')}`}>
      <section className={`book ${bd('rc')}`} data-paper>
        <div className="rd-top"><div className="bk-title"><Edit className="bx-e" value={s.className} ask="학급" label="학급" onChange={v => upd({ className: v })} /> <Edit className="bx-e" value={s.title} ask="회신서 이름" label="회신서 이름" onChange={v => upd({ title: v })} />
          <div className="rd-asof">회신 기한 <Edit className="bx-e" value={s.due} ask="기한" label="회신 기한" onChange={v => upd({ due: v })} /></div></div>
          <button className="cp dash" onClick={clip}>설문 응답 붙여넣기</button><button className="cp" onClick={empty}>새 회신서</button></div>
        <p className="rd-say" aria-live="polite">{missing.length ? <>{s.roster.length}명 가운데 {done}명이 냈어요. <mark>{missing.length}명</mark> 남았어요.</> : `${s.roster.length}명이 모두 냈어요.`}</p>
        <div className={bd('rc-hand')}>
          {s.options.map((o, i) => <button key={i} aria-pressed={hand === i} onClick={() => setHand(i)}><span className={bd(`sw k${i}`)} />{o}<kbd>{i + 1}</kbd></button>)}
          <button aria-pressed={hand < 0} onClick={() => setHand(-1)}><span className={bd('sw no')} />안 냄<kbd>0</kbd></button>
          <button className={bd('plain')} onClick={() => setOpts(o => (o === null ? s.options.join(', ') : null))}>선택지 고치기</button>
          <label>번호로 걷기<input inputMode="numeric" placeholder="4 8 13" autoComplete="off" value={nums} onChange={e => setNums(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') byNumber() }} /></label>
        </div>
        {opts !== null && <div className={`rd-fm ${bd('opts-fm')}`}><div className="rd-ln"><label className="rd-g">선택지를 쉼표로 나눠 쓰세요 ({MAX}개까지)<input autoFocus value={opts} onChange={e => setOpts(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) setOptions(); if (e.key === 'Escape') setOpts(null) }} /></label><button className="rd-go" onClick={setOptions}>바꾸기</button></div></div>}
        <div className={bd('rc-g')} onPointerDown={rub}>{s.roster.map(x => {
          const v = s.answers[x.no], has = v !== undefined
          return <button key={x.no} data-no={x.no} className={bd(`rs ${has ? `k${v}` : 'no'}${just.includes(x.no) ? ' just' : ''}`)} aria-label={`${x.no}번 ${x.name} ${has ? s.options[v] : '안 냄'}`}
            onClick={e => { if (e.detail === 0 || (e.nativeEvent as PointerEvent).pointerType === 'touch') one(x) }}><em>{x.no}</em>{x.name}<small>{has ? s.options[v] : '아직'}</small></button>
        })}</div>
        <div className={bd('rcb')}>{[...s.options.map((o, i) => ({ o, n: counts[i], c: `k${i}` })), { o: '아직', n: missing.length, c: 'no' }].filter(x => x.n).map(x => <div key={x.c} style={{ flex: `${x.n} 1 0` }}><i className={bd(`sw ${x.c}`)} style={{ width: 'auto' }} />{x.o} {x.n}</div>)}</div>
        <p className="rd-foot">{isSample && <span className="rd-sample">예시 명단이에요. 우리 반 명단(번호, 이름)을 엑셀에서 복사해 아무 데나 붙여넣으면 바뀌고, 그때부터 저장돼요. </span>}도장을 고르고 학생 칸을 문지르거나 누르세요. 명단과 표시는 이 브라우저에만 저장돼요.</p>
      </section>

      <aside className="bx-rail">
        <div className="bx-note">
          {missing.length ? <><h2>아직 <em>{missing.length}명</em></h2>
            <div className={bd('names')}>{missing.map(x => <button key={x.no} title="냈으면 누르세요" onClick={() => { const was = s.answers, k = Math.max(0, hand); upd({ answers: { ...was, [x.no]: k } }); setJust([x.no]); setHand(k); setSay({ text: `${x.name} 학생을 "${s.options[k]}"${ro(s.options[k])} 표시했어요.`, undo: back(was) }) }}>{x.no}. {x.name}</button>)}</div>
            <p className={bd('memo')}>{notice}</p><p>여러 가정이 보는 알림장에 쓰는 글이라 이름은 넣지 않아요.</p></>
            : <><h2>모두 냈어요</h2><p>이제 엑셀로 저장해 두세요.</p></>}
        </div>
        <div className="bx-out"><button className="main" disabled={!missing.length} onClick={copy}>{copyName}</button><button onClick={saveXlsx}>엑셀로 저장</button><button disabled={!missing.length} onClick={copyList}>안 낸 명단 복사</button><PickFiles className={bd('wide')} accept={TABLES} multiple={false} onFiles={files}>우리 반 명단 파일 넣기</PickFiles></div>
        <SayLine say={say} setSay={setSay} />
      </aside>
      <div className="bx-dock"><button className={`n${missing.length ? '' : ' ok'}`} onClick={seeNote}>{missing.length ? `아직 ${missing.length}명` : '모두 냄'}</button><button className="main" disabled={!missing.length} onClick={copy}>{copyName}</button></div>
    </div>
  )
}
