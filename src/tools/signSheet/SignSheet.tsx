import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FocusEvent, type KeyboardEvent as ReactKey } from 'react'
import { S } from '../../components/docStyle'
import { PickFiles, SayLine, useDrop, useExport, type Say } from '../../components/Rail'
import { isTable, usePasteAll } from '../../components/Read'
import { Qr, SignWall } from '../../components/SignQr'
import { Edit } from '../../job/Edit'
import { bd } from '../../lib/bd'
import { extOf } from '../../lib/files'
import { hwpText } from '../../lib/hwp'
import { loadSchool } from '../../lib/school'
import { createSheet, listSigns, mergeSigns as merge, removeSign, signLink, type Entry } from '../../lib/sign'
import { parseFile } from '../../lib/table'
import '../../ledger.css'
import '../../read.css'
import '../../board.css'

// 서류 틀: 제목 말과 기본으로 받을 항목만 다르다. 협의록 서명란은 이름·서명을 두 줄로 나란히 놓는다
const TPLS = {
  attend: { name: '연수·회의 출석부', heading: '참석자 출석부', fields: '소속, 직위' },
  minutes: { name: '협의록 서명란', heading: '참석자 서명', fields: '' },
  edu: { name: '교육 등록부', heading: '교육 등록부', fields: '소속, 연락처' },
  roster: { name: '인명부', heading: '인명부', fields: '소속, 직위, 연락처' },
} as const
type Tpl = keyof typeof TPLS

interface State {
  tpl: Tpl; title: string; date: string; place: string; fields: string; names: string
  session: { id: string; key: string } | null
  entries: Entry[]
}
const STORE = 'ssamtool.signsheet.v1'
const FRESH: State = { tpl: 'attend', title: '2학기 학교안전교육 교직원 연수', date: '', place: '', fields: TPLS.attend.fields, names: '', session: null, entries: [] }
const load = (): State => { try { return { ...FRESH, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') } } catch { return FRESH } }
const split = (s: string) => s.split(/[,\n]/).map(x => x.trim()).filter(Boolean)
const clean = (list: string[]) => [...new Set(list.map(n => n.trim().slice(0, 20)).filter(Boolean))].slice(0, 300)

// 같은 교직원 명단으로 여러 번 받으니, 서명을 받았던 명단(이름만)을 이 브라우저에 다섯 개까지 기억한다
interface Past { title: string; names: string[] }
const PAST = 'ssamtool.signsheet.rosters.v1'
const loadPast = (): Past[] => { try { return JSON.parse(localStorage.getItem(PAST) ?? '[]') } catch { return [] } }

// 명단 파일에서 이름만 뽑는다. '이름·성명' 제목 칸이 있으면 그 열을, 없으면 줄마다 마지막 이름꼴 낱말을 쓴다.
// (교직원 명단은 '연번 부서 직위 성명' 순이라 첫 낱말을 쓰면 부서·직위가 이름으로 들어온다)
const NOT_NAME = /^(연번|번호|순번|이름|성명|부서|소속|직위|직급|담당|비고|서명|교사|교감|교장|부장|주무관|실무사|학년|반)$/
function namesFromRows(rows: string[][]): string[] {
  const head = rows.findIndex(r => r.some(c => /^(이름|성명)$/.test(c.trim())))
  if (head >= 0) {
    const col = rows[head].findIndex(c => /^(이름|성명)$/.test(c.trim()))
    return rows.slice(head + 1).map(r => (r[col] ?? '').trim())
  }
  return rows.map(r => r.map(c => c.trim()).filter(c => /^[가-힣]{2,5}$/.test(c) && !NOT_NAME.test(c)).pop() ?? '')
}
async function namesFromFile(file: File): Promise<string[]> {
  if (['hwp', 'hwpx', 'pdf'].includes(extOf(file.name))) return namesFromRows((await hwpText(file)).replace(/\r/g, '').split('\n').map(l => l.split(/\t|\s{2,}/)))
  const t = await parseFile(file, false)
  return namesFromRows(t.rows)
}

export function SignSheet() {
  const [s, setS] = useState<State>(load)
  const [past, setPast] = useState<Past[]>(loadPast)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<Say>('')
  const [big, setBig] = useState(false)
  const [ending, setEnding] = useState(false)
  const [copied, setCopied] = useState(false)
  const seen = useRef(new Set(s.entries.map(e => e.name))) // 이미 보여 준 서명은 다시 번지지 않게
  const paper = useRef<HTMLElement>(null), out = useRef<HTMLDivElement>(null)
  const epoch = useRef(0) // 서명을 하나 뺄 때마다 오른다: 그 전에 받아 온 목록은 뺀 서명이 들어 있으므로 버린다
  const dragFrom = useRef<number | null>(null)
  const upd = (p: Partial<State>) => setS(x => ({ ...x, ...p }))
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(s)) } catch { setMsg('브라우저 저장 공간이 가득 찼어요. 서명은 화면에 남아 있으니 지금 인쇄하거나 저장해 주세요.') } }, [s])
  const fields = split(s.fields).slice(0, 5).map(f => f.slice(0, 12))
  const names = clean(s.names.split('\n'))
  const setNames = (list: string[]) => upd({ names: clean(list).join('\n') })
  const live = !!s.session
  const link = s.session ? signLink(s.session.id) : ''

  // 서명 받는 동안 4초마다 새 서명을 가져온다 (탭이 가려져 있으면 쉰다)
  useEffect(() => {
    if (!s.session) return
    const { id, key } = s.session
    let stop = false
    const pull = async () => {
      if (document.hidden) return
      try {
        const at = epoch.current, got = await listSigns(id, key)
        if (!stop && at === epoch.current) setS(x => { if (x.session?.id !== id) return x; const entries = merge(x.entries, got); return entries === x.entries ? x : { ...x, entries } })
      } catch { /* 다음 차례에 다시 */ }
    }
    pull()
    const t = setInterval(pull, 4000)
    return () => { stop = true; clearInterval(t) }
  }, [s.session])
  useEffect(() => {
    const t = setTimeout(() => s.entries.forEach(e => seen.current.add(e.name)), 900) // 번지는 동안은 새 서명으로 둔다
    return () => clearTimeout(t)
  }, [s.entries])
  const closeBig = useCallback(() => setBig(false), [])

  const start = async () => {
    if (!s.title.trim()) { setMsg('제목을 먼저 적어 주세요.'); return }
    if (s.entries.length && !confirm(`받아 둔 서명 ${s.entries.length}개가 지워져요. 먼저 인쇄하거나 한글로 저장했나요?`)) return
    setBusy(true); setMsg('')
    try {
      const session = await createSheet(s.title.trim().slice(0, 100), fields, names)
      seen.current.clear(); upd({ session, entries: [] })
      if (names.length) {
        const next = [{ title: s.title.trim(), names }, ...past.filter(p => p.names.join() !== names.join())].slice(0, 5)
        setPast(next); try { localStorage.setItem(PAST, JSON.stringify(next)) } catch { /* 기억 못 해도 서명은 받는다 */ }
      }
    } catch (e) { setMsg(`서명부를 만들지 못했어요: ${(e as Error).message}`) }
    setBusy(false)
  }
  const end = async () => {
    if (!s.session) return
    setBusy(true)
    try {
      const entries = merge(s.entries, await listSigns(s.session.id, s.session.key)) // 마지막으로 한 번 더 받는다
      // 이 브라우저에 먼저 저장되는지 보고 나서 서버를 지운다. 저장이 안 되면 서버 것을 남겨 둔다
      try { localStorage.setItem(STORE, JSON.stringify({ ...s, session: null, entries })) }
      catch { upd({ entries }); setMsg('브라우저 저장 공간이 가득 차서 서버의 서명을 지우지 않았어요. 지금 인쇄하거나 한글로 저장한 뒤 다시 끝내 주세요.'); setBusy(false); setEnding(false); return }
      await removeSign(s.session.id, s.session.key)
      upd({ session: null, entries }); setMsg('서버에서 지웠어요. 받은 서명은 이 브라우저에만 남아 있어요.')
    } catch (e) { upd({ session: s.session }) /* 서버를 지울 열쇠를 다시 저장한다 */; setMsg(`끝내지 못했어요: ${(e as Error).message}. 인터넷 연결을 확인해 주세요.`) }
    setBusy(false); setEnding(false)
  }
  const redo = async (name: string) => {
    if (s.session) { try { await removeSign(s.session.id, s.session.key, name) } catch { setMsg('지우지 못했어요. 인터넷 연결을 확인해 주세요.'); return } }
    epoch.current++
    seen.current.delete(name)
    setS(x => ({ ...x, entries: x.entries.filter(e => e.name !== name) }))
  }
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* 링크 칸에서 직접 복사 */ } }

  const importFile = async (file?: File) => {
    if (!file || live) return
    setMsg('명단 파일을 읽는 중…')
    try {
      const got = clean(await namesFromFile(file))
      if (!got.length) { setMsg('파일에서 이름을 찾지 못했어요. 이름 열이 있는 엑셀이나 한 줄에 한 명씩 적힌 파일을 넣어 주세요.'); return }
      setNames([...names, ...got]); setMsg(`${file.name}에서 ${got.length}명을 넣었어요. 서류에서 확인하고 고쳐 주세요.`)
    } catch (e) { setMsg(`파일을 읽지 못했어요: ${(e as Error).message ?? e}`) }
  }

  // ── 서류의 성명 칸에 바로 쓰기 ──
  // i번째 칸에 적은 글을 명단에 넣는다. 엑셀에서 여러 줄을 붙이면 줄마다 한 명이 된다. 비우면 그 줄이 빠진다
  const [ver, setVer] = useState(0) // 고친 글을 받아들이지 않을 때 칸을 다시 그려 원래 이름으로 되돌린다
  const commit = (i: number, raw: string) => {
    const parts = raw.split(/[\n\t,]/).map(x => x.trim().slice(0, 20)).filter(Boolean)
    const others = names.filter((_, k) => k !== i)
    const dup = parts.filter((p, k) => others.includes(p) || parts.indexOf(p) !== k)
    if (dup.length) setMsg(`이미 있는 이름이라 넣지 않았어요: ${[...new Set(dup)].join(', ')}. 같은 이름이 둘이면 "김민지(3학년)"처럼 구분해 적어 주세요.`)
    const next = [...names]
    next.splice(i, i < names.length ? 1 : 0, ...parts.filter(p => !dup.includes(p)))
    setNames(next)
    setVer(v => v + 1)
    return parts.length - dup.length
  }
  const focusCell = (i: number) => setTimeout(() => {
    const el = paper.current?.querySelector<HTMLElement>(`[data-name="${i}"]`)
    if (!el) return
    el.focus()
    getSelection()?.selectAllChildren(el); getSelection()?.collapseToEnd()
  }, 30)
  // 고칠 수 있는 성명 칸. 서명 받는 동안에는 잠근다. 칸은 값이 바뀌면 새로 그려서(key) 손으로 고친 글과 어긋나지 않게 한다
  const nameCell = (i: number) => {
    const name = names[i] ?? ''
    if (live) return name
    return (
      <span key={`n${i}-${name}-${names.length}-${ver}`} className="bx-e" data-name={i} data-ask="이름 쓰기"
        contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} role="textbox" aria-label={i < names.length ? `${i + 1}번 이름` : '새 이름'}
        onBlur={(e: FocusEvent<HTMLElement>) => { const t = (e.currentTarget.textContent ?? '').trim(); if (t !== name) commit(i, t) }}
        onKeyDown={(e: ReactKey<HTMLElement>) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return // 한글 조합 중 Enter는 글자 확정이다
          e.preventDefault()
          const t = (e.currentTarget.textContent ?? '').trim()
          const n = t === name ? 1 : commit(i, t)
          focusCell(i + n) // 비운 줄이면(n=0) 올라온 다음 사람 칸에 그대로 머문다
        }}
        onPaste={(e: ClipboardEvent<HTMLElement>) => {
          const t = e.clipboardData.getData('text')
          if (!/[\n\t,]/.test(t.trim())) return // 한 낱말은 그냥 붙인다
          e.preventDefault(); e.stopPropagation()
          const cur = e.currentTarget.textContent ?? ''
          const whole = !cur.trim() || getSelection()?.toString().trim() === cur.trim() // 칸 글자를 다 골랐으면 바꾸기
          focusCell(i + commit(i, whole ? t : `${cur}\n${t}`))
        }}
      >{name}</span>
    )
  }
  const drop = (to: number) => {
    const from = dragFrom.current
    dragFrom.current = null
    if (from === null || from === to) return
    const next = [...names]
    next.splice(to, 0, next.splice(from, 1)[0])
    setNames(next)
  }
  useDrop(fs => importFile(fs[0]))
  // 성명 칸 밖에 붙여넣은 명단도 받는다 (칸 안에서는 그 칸이 받는다)
  usePasteAll(t => {
    if (live || !isTable(t) || (document.activeElement as HTMLElement | null)?.dataset?.name !== undefined) return false
    const got = clean(namesFromRows(t.replace(/\r/g, '').split('\n').map(l => l.split('\t')))).filter(n => !names.includes(n)), was = s.names
    if (!got.length) return setMsg('이름을 찾지 못했어요. 이름 열이 있는 명단을 붙여넣어 주세요.')
    setNames([...names, ...got]); setMsg({ text: `${got.length}명을 넣었어요.`, undo: () => upd({ names: was }) })
  })
  const swap = (list: string[], text: string) => { const was = s.names; setNames(list); setMsg({ text, undo: () => upd({ names: was }) }) }
  // 받을 칸 이름: 쓰는 도중에 칸이 사라지지 않게, 칸을 벗어날 때 바꾼다
  const setField = (i: number, v: string) => { const t = v.replace(/,/g, ' ').trim().slice(0, 12); if (t && !fields.some((f, k) => k !== i && f === t)) upd({ fields: fields.map((f, k) => (k === i ? t : f)).join(', ') }); setVer(x => x + 1) }
  const addField = () => {
    const f = ['연락처', '직위', '소속', '비고', '학년'].find(x => !fields.includes(x))!
    upd({ fields: [...fields, f].join(', ') })
    setTimeout(() => { const el = paper.current?.querySelector<HTMLElement>(`[data-col="${fields.length}"]`); el?.focus(); if (el) getSelection()?.selectAllChildren(el) }, 30)
  }
  const cutField = (i: number) => { const was = s.fields; upd({ fields: fields.filter((_, k) => k !== i).join(', ') }); setMsg({ text: `${fields[i]} 칸을 뺐어요.`, undo: () => upd({ fields: was }) }) }

  // 서류에 들어갈 줄: 명단 순서(안 한 사람은 빈칸), 그 뒤에 명단에 없던 사람
  const by = new Map(s.entries.map(e => [e.name, e]))
  const extra = s.entries.filter(e => !names.includes(e.name))
  const signedCount = s.entries.length
  const waiting = names.filter(n => !by.has(n))
  const tpl = TPLS[s.tpl], two = s.tpl === 'minutes'
  const cols = two ? [] : fields
  const heading = two ? `${s.title || '협의회'} ${tpl.heading}` : tpl.heading
  const { saveHwpx, copy: copyDoc } = useExport(out, `${s.title || '서명부'} ${tpl.heading}`, setMsg)
  const cutSign = (e: Entry) => {
    if (live) { if (confirm(`${e.name} 님의 서명을 지우고 다시 받을까요? 되돌릴 수 없어요.`)) redo(e.name); return }
    const was = s.entries
    redo(e.name); setMsg({ text: `${e.name} 님의 서명을 뺐어요.`, undo: () => upd({ entries: was }) })
  }
  type Row = { i?: number; e?: Entry } // i: 명단의 몇 번째 (names.length면 새 이름 칸)
  const rows: Row[] = [...names.map((n, i) => ({ i, e: by.get(n) })), ...(live ? [] : [{ i: names.length }]), ...extra.map(e => ({ e }))]
  const nm = (x: Row) => (x.i === undefined ? x.e?.name : nameCell(x.i))
  const sg = (x: Row) => {
    const n = x.e?.name ?? (x.i !== undefined ? names[x.i] : '')
    return <>{x.e && <img src={x.e.image} alt={`${x.e.name} 서명`} className={seen.current.has(x.e.name) ? undefined : 'ink-in'} />}
      {x.e ? <button className={bd('x')} aria-label={`${n} 서명 지우기`} title="서명 지우기" onClick={() => cutSign(x.e!)}>×</button>
        : !live && n && <button className={bd('x')} aria-label={`${n} 빼기`} onClick={() => swap(names.filter((_, k) => k !== x.i), `${n} 줄을 뺐어요.`)}>×</button>}</>
  }

  // 내보내는 서류. 명단도 서명도 없으면 손으로 쓰는 빈 줄을 넣는다
  const lines: Row[] = names.length + extra.length ? [...names.map((n, i) => ({ i, e: by.get(n) })), ...extra.map(e => ({ e }))] : Array.from({ length: two ? 12 : 15 }, () => ({}))
  const mid = { ...S.cell, ...S.center, verticalAlign: 'middle' as const }, box = { ...mid, height: '30pt', padding: '2pt 4pt' }
  const who = (x?: Row) => (x?.i !== undefined ? names[x.i] : x?.e?.name) ?? ''
  const ink = (x?: Row) => x?.e && <img src={x.e.image} alt={`${x.e.name} 서명`} style={{ height: '24pt', width: 'auto', display: 'block', margin: '0 auto' }} />

  return (
    <>
      <div className="bench solo rd bd no-print">
        <section className={`book ${bd('sg')}`} ref={paper} data-paper>
          <div className="rd-segs">{(Object.keys(TPLS) as Tpl[]).map(k => <button key={k} aria-pressed={s.tpl === k} onClick={() => upd(live || s.entries.length ? { tpl: k } : { tpl: k, fields: TPLS[k].fields })}>{TPLS[k].name}</button>)}</div>
          <div className={bd('doc-h')}>{two ? tpl.heading : heading}</div>
          <table className={bd('dt')}><tbody>
            <tr><th style={{ width: '16%' }}>{s.tpl === 'edu' ? '교육명' : two ? '회의명' : '제목'}</th><td colSpan={3}><Edit className="bx-e" value={s.title} ask="제목 쓰기" label="제목" onChange={v => upd({ title: v.slice(0, 100) })} /></td></tr>
            <tr><th>일시</th><td><Edit className="bx-e" value={s.date} ask="일시 쓰기" label="일시" onChange={v => upd({ date: v })} /></td><th style={{ width: '14%' }}>장소</th><td><Edit className="bx-e" value={s.place} ask="장소 쓰기" label="장소" onChange={v => upd({ place: v })} /></td></tr>
          </tbody></table>
          <div className={bd('sg-add')}><small>{live ? '받는 동안에는 이름과 칸을 바꿀 수 없어요.' : names.length ? `${names.length}명. Enter로 다음 줄, 엑셀 명단은 붙여넣으세요.` : '이름을 쓰거나 붙여넣으세요. 비워 두면 오는 사람이 직접 적어요.'}</small>
            {!live && <>{!two && fields.length < 5 && <button className="cp dash" onClick={addField}>+ 받을 칸</button>}
              {past.length > 0 && <select className="cp" aria-label="지난 명단" value="" onChange={e => { const p = past[Number(e.target.value)]; if (p) swap(p.names, `${p.title} 명단 ${p.names.length}명으로 바꿨어요.`) }}><option value="">지난 명단</option>{past.map((p, i) => <option key={i} value={i}>{p.title} ({p.names.length}명)</option>)}</select>}
              {names.length > 0 && <button className="cp" onClick={() => swap([], '명단을 비웠어요.')}>비우기</button>}</>}</div>
          {two ? (
            <table className={bd('dt sg-n')}><tbody>
              <tr>{[0, 1].map(k => [<th key={`a${k}`} style={{ width: '18%' }}>성명</th>, <th key={`b${k}`}>서명</th>])}</tr>
              {Array.from({ length: Math.ceil(rows.length / 2) }, (_, r) => <tr key={r}>{[rows[r * 2], rows[r * 2 + 1]].map((x, k) => x ? [<td key={`a${k}`} className={bd('c')}>{nm(x)}</td>, <td key={`b${k}`} className={bd('sgn')}>{sg(x)}</td>] : [<td key={`a${k}`} />, <td key={`b${k}`} />])}</tr>)}
            </tbody></table>
          ) : (
            <table className={bd('dt sg-n')}><tbody>
              <tr><th className={bd('no1')}>연번</th>{cols.map((x, i) => <th key={`${x}-${ver}`}>{live ? x : <><span className="bx-e" data-col={i} data-ask="칸 이름" contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} role="textbox" aria-label={`${i + 1}번째 받을 칸`}
                onBlur={e => { const t = e.currentTarget.textContent ?? ''; if (t.trim() !== x) setField(i, t) }} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur() } }}>{x}</span><button className={bd('cx')} aria-label={`${x} 칸 빼기`} onClick={() => cutField(i)}>×</button></>}</th>)}
                <th style={{ width: '20%' }}>성명</th><th style={{ width: '26%' }}>서명</th></tr>
              {rows.map((x, r) => {
                const fresh = x.i === names.length && !live, n = x.i !== undefined ? names[x.i] : undefined
                return <tr key={x.e?.name ?? `r${x.i}`} className={fresh ? bd('new') : x.e && !seen.current.has(x.e.name) ? bd('nw') : ''} onDragOver={e => { if (dragFrom.current !== null) e.preventDefault() }} onDrop={() => { if (n) drop(x.i!) }}>
                  <td className={bd('c')}>{!live && n && <span className={bd('grip')} draggable aria-hidden="true" title="끌어서 순서 바꾸기" onDragStart={() => { dragFrom.current = x.i! }} onDragEnd={() => { dragFrom.current = null }}>⠿</span>}{fresh ? '+' : x.i === undefined ? r + (live ? 1 : 0) : r + 1}</td>
                  {cols.map(f => <td key={f} className={bd('c')}>{x.e?.info[f]}</td>)}<td className={bd('c')}>{nm(x)}</td><td className={bd('sgn')}>{sg(x)}</td></tr>
              })}
            </tbody></table>
          )}
          <div className={bd('doc-h end')}>{loadSchool().name}</div>
        </section>

        <aside className="bx-rail">
          <div className={bd('qr')}>
            {live ? <>
              <div className={bd('cnt')}>{signedCount}<small>{names.length ? `/ ${names.length}명 서명` : '명 서명'}</small></div>
              <Qr text={link} />
              <div className={bd('wait')}>{waiting.length ? <>{waiting.slice(0, 12).map(n => <span key={n}>{n}</span>)}{waiting.length > 12 && <span>외 {waiting.length - 12}명</span>}</> : <b>{names.length ? '모두 서명했어요.' : '서명이 오면 종이에 채워져요.'}</b>}</div>
              <div className={bd('two')}><button onClick={() => setBig(true)}>크게 띄우기</button><button onClick={copy}>{copied ? '복사했어요' : '링크 복사'}</button></div>
              {ending ? <><p>서버의 서명을 지우고 링크를 닫아요. 받은 서명은 이 브라우저에 남아요.</p><div className={bd('two')}><button onClick={() => setEnding(false)}>계속 받기</button><button disabled={busy} onClick={end}>{busy ? '지우는 중…' : '끝내고 지우기'}</button></div></>
                : <button className={bd('big')} style={{ marginTop: 8 }} onClick={() => setEnding(true)}>서명 받기 끝내기</button>}</>
              : <><h2>{signedCount ? `서명 ${signedCount}명 받음` : '서명 받기'}</h2>
                <p>{signedCount ? '서버에 있던 서명은 지웠어요. 받은 서명은 이 종이에 남아 있어요.' : '시작하면 QR이 나와요. 참석자가 폰으로 서명하면 종이의 자기 칸에 채워져요.'}</p>
                <button className={bd('big')} disabled={busy} onClick={start}>{busy ? '만드는 중…' : signedCount ? '새로 서명 받기' : '서명 받기 시작'}</button>
                <p style={{ marginBottom: 0 }}>받는 동안에는 <b>제목, 명단, 적은 항목, 서명</b>이 서버(서울)에 저장되고, 끝내면 바로 지워져요. 끝내지 않아도 7일 뒤 지워져요.</p></>}
          </div>
          <div className="bx-out"><button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button><button onClick={saveHwpx}>한글로 저장</button><button onClick={copyDoc}>글 복사</button>
            {!live && <PickFiles className={bd('wide')} accept=".xlsx,.xls,.csv,.hwp,.hwpx" multiple={false} onFiles={fs => importFile(fs[0])}>명단 파일 넣기</PickFiles>}</div>
          <SayLine say={msg} setSay={setMsg} />
        </aside>
        <div className="bx-dock">{live ? <button className="n ok" onClick={() => setBig(true)}>QR 띄우기 ({signedCount}명)</button> : <button className="n ok" disabled={busy} onClick={start}>서명 받기 시작</button>}<button className="main" onClick={() => print()}>인쇄 · PDF</button></div>
        {big && live && <SignWall title={s.title} link={link} entries={s.entries} total={names.length} onClose={closeBig} />}
      </div>

      <div className="bx-print" ref={out} aria-hidden="true"><div style={S.doc}>
        <div style={S.title}>{heading}</div>
        <table style={S.table}><tbody>
          {!two && <tr><th style={{ ...S.head, width: '16%' }}>{s.tpl === 'edu' ? '교육명' : '제목'}</th><td style={S.cell} colSpan={3}>{s.title}</td></tr>}
          <tr><th style={{ ...S.head, width: '16%' }}>일시</th><td style={S.cell}>{s.date}</td><th style={{ ...S.head, width: '16%' }}>장소</th><td style={S.cell}>{s.place}</td></tr>
        </tbody></table>
        {two ? <table style={S.table}><tbody>
          <tr>{['성명', '서명', '성명', '서명'].map((h, i) => <th key={i} style={{ ...S.head, width: i % 2 ? '32%' : '18%' }}>{h}</th>)}</tr>
          {Array.from({ length: Math.ceil(lines.length / 2) }, (_, r) => <tr key={r}>{[lines[r * 2], lines[r * 2 + 1]].map((x, k) => [<td key={`a${k}`} style={mid}>{who(x)}</td>, <td key={`b${k}`} style={box}>{ink(x)}</td>])}</tr>)}
        </tbody></table> : <table style={S.table}><tbody>
          <tr><th style={{ ...S.head, width: '9%' }}>연번</th>{fields.map(f => <th key={f} style={S.head}>{f}</th>)}<th style={{ ...S.head, width: '18%' }}>성명</th><th style={{ ...S.head, width: '24%' }}>서명</th></tr>
          {lines.map((x, r) => <tr key={r}><td style={mid}>{r + 1}</td>{fields.map(f => <td key={f} style={mid}>{x.e?.info[f] ?? ''}</td>)}<td style={mid}>{who(x)}</td><td style={box}>{ink(x)}</td></tr>)}
        </tbody></table>}
        <div style={{ ...S.center, fontSize: '14pt', fontWeight: 700, marginTop: '14pt' }}>{loadSchool().name}</div>
      </div></div>
    </>
  )
}
