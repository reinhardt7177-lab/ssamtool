import { flushSync } from 'react-dom'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Chip, X } from '../components/Bench'
import { Cols, G } from '../components/official'
import { Qr, SignWall } from '../components/SignQr'
import { downloadBlob } from '../lib/files'
import { docToHwp } from '../lib/hwp'
import { bare, goTo, items as linesOf, join, paperKeys, type Lists } from '../lib/paper'
import { loadSchool, saveSchool } from '../lib/school'
import { signLink } from '../lib/sign'
import { TAX_NAME } from '../tools/allowance/calc'
import { mark as ga } from '../tools/gongmunDraft/draft'
import { parseItems, won } from '../tools/pumui/items'
import { Edit } from './Edit'
import { KINDS, SLIPS, docsOf, getter, missing, taxName, usedKeys, type C, type Doc, type SlipId } from './kinds'
import { BLANK, FIELDS, amount, cleanNum, dayText, deleteJob, josa, loadJob, num, saveJob, showNum, sumOf, whenText, type Job, type JobItem } from './model'
import { useSigning } from './useSigning'

const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, '_')
const eul = (w: string) => w + josa(w, '을', '를')
const signCell = { ...G.mid, height: '40px', padding: '2px 5px' }

// 화면 밖에 제 크기로 그려 모양 그대로 한글 파일로 만든다 (옆의 작은 서류는 줄여 놓은 것이라 바로 잴 수 없다)
async function toHwp(sheet: Element) {
  const box = document.createElement('div')
  box.className = 'bx-print official'; box.append(...plain(sheet).childNodes)
  document.body.append(box)
  try {
    await Promise.all([...box.querySelectorAll('img')].map(i => i.decode().catch(() => {})))
    return await docToHwp(box, true)
  } finally { box.remove() }
}
// 저장·복사용으로 서류 글만 남긴다: 형광펜 껍데기를 벗기고 화면 단추를 뺀다
function plain(sheet: Element) {
  const doc = sheet.cloneNode(true) as HTMLElement
  doc.querySelectorAll('.no-print').forEach(el => el.remove())
  doc.querySelectorAll('.f').forEach(el => el.replaceWith(...el.childNodes))
  doc.normalize()
  return doc
}
function plainText(sheet: Element) {
  return [...plain(sheet).querySelectorAll('p, tr')].map(el => el.tagName === 'TR'
    ? [...el.children].map(c => (c.textContent ?? '').trim()).join('\t')
    : ' '.repeat((+((el as HTMLElement).dataset.i ?? 0)) * 2) + (el.textContent ?? '').replace(/\u00a0/g, ' ').trimEnd()).join('\n')
}

export function JobScreen({ id }: { id: string }) {
  const [first] = useState(() => loadJob(id))
  if (!first) return (
    <div className="case">
      <h1 className="case-title job-title">없는 업무예요</h1>
      <p className="job-say">지웠거나 다른 브라우저에서 만든 업무예요. 업무는 만든 브라우저에만 저장돼요. <a href="#">전체 파일철로 가기</a></p>
    </div>
  )
  return <Screen first={first} />
}

function Screen({ first }: { first: Job }) {
  const [job, setJob] = useState(first)
  const [school, setSchool] = useState(() => { const s = loadSchool(); return { school: s.name, principal: s.principal } as Record<string, string> })
  const kind = KINDS[job.kind]
  const docs = docsOf(job)
  const [curId, setCur] = useState(docs[0].id)
  const cur = docs.find(d => d.id === curId) ?? docs[0]
  const [say, setSay] = useState<ReactNode>(null)
  const [msg, setMsg] = useState('')
  const [slip, setSlip] = useState<{ id: SlipId; top: number; left: number } | null>(null)
  const [focus, setFocus] = useState<{ k: string; top: number } | null>(null)
  const [wall, setWall] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const big = useRef<HTMLElement>(null)
  const slipFrom = useRef<HTMLElement | null>(null)
  const head = kind.head(k => job.v[k] ?? '')
  const signing = useSigning(job, setJob, `${head} ${docs.find(d => d.sign)?.name ?? ''}`.trim())

  // 고칠 때만 저장한다 (열어 보기만 한 업무의 순서가 바뀌지 않게)
  const saved = useRef(first)
  useEffect(() => {
    if (job === saved.current) return
    saved.current = job
    try { saveJob({ ...job, at: Date.now() }) } catch { setMsg('브라우저 저장 공간이 가득 찼어요. 지금 한글로 저장해 두세요.') }
  }, [job])

  // 같은 업무를 다른 탭에서 고치면 따라간다 (묵은 탭이 받아 둔 서명을 덮어쓰지 않게)
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (!e.key?.endsWith(`.${first.id}`)) return
      const j = loadJob(first.id)
      if (j) { saved.current = j; setJob(j) }
    }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [first.id])

  // 바뀐 값이 들어간 작은 서류들을 들썩이고, 그 자리를 잠깐 분홍으로 칠한다
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const announce = (keys: string[], label: string) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      let n = 0
      root.current?.querySelectorAll('.mini').forEach(m => {
        let hit = false
        m.querySelectorAll<HTMLElement>('[data-k]').forEach(e => { const on = e.dataset.k!.split(' ').some(k => keys.includes(k)); e.classList.toggle('now', on); hit ||= on })
        m.classList.remove('hit')
        if (hit) { n++; void (m as HTMLElement).offsetWidth; m.classList.add('hit') }
      })
      setSay(n > 1 ? <>{eul(label)} 고쳤어요. <b>서류 {n}장</b>에 함께 들어갔어요.</> : <>{eul(label)} 고쳤어요. <b>이 서류</b>에만 들어가는 내용이에요.</>)
    }, 350)
  }
  const set = (k: string, val: string) => {
    if (k in school) {
      setSchool(s => ({ ...s, [k]: val })); saveSchool(k === 'school' ? { name: val } : { principal: val })
      announce([k], FIELDS[k].label); return
    }
    const mine = job.own[cur.id] && k in job.own[cur.id]
    setJob(j => mine ? { ...j, own: { ...j.own, [cur.id]: { ...j.own[cur.id], [k]: val } } } : { ...j, v: { ...j.v, [k]: val } })
    if (mine) { clearTimeout(timer.current); setSay(<>이 서류에서만 {eul(FIELDS[k].label)} 고쳤어요. 다른 서류는 그대로예요.</>) }
    else announce([k], FIELDS[k].label)
  }
  const isOwn = (keys: string[]) => keys.some(k => job.own[cur.id] && k in job.own[cur.id])
  const toggleOwn = (keys: string[]) => {
    const on = isOwn(keys), get = getter(job, cur.id, school)
    setJob(j => {
      const mine = { ...j.own[cur.id] }
      keys.forEach(k => { if (on) delete mine[k]; else mine[k] = get(k) })
      return { ...j, own: { ...j.own, [cur.id]: mine } }
    })
    setSay(on ? <>다른 서류와 <b>같은 내용</b>으로 되돌렸어요.</> : <>지금부터 이 칸은 <b>이 서류에서만</b> 바뀌어요.</>)
  }
  const setItems = (fn: (xs: JobItem[]) => JobItem[]) => { setJob(j => ({ ...j, items: fn(j.items) })); announce(['items'], '품목') }
  const setItem = (i: number, p: Partial<JobItem>) => setItems(xs => xs.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const setNames = (names: string[]) => { while (names.length && !names[names.length - 1].trim()) names.pop(); setJob(j => ({ ...j, names })) }

  // 어떤 값이 몇 장에 들어가는지
  const uses = useMemo(() => new Map(docsOf(job).map(d => [d.id, usedKeys(job, d)])), [job])
  const reach = (k: string) => docs.filter(d => uses.get(d.id)!.has(k) && !(job.own[d.id] && k in job.own[d.id])).length

  const live = !!job.sign
  const rowsOf = () => {
    const by = new Map(job.signs.map(e => [e.name, e]))
    const extra = job.signs.filter(e => !job.names.includes(e.name))
    const least = extra.length ? 0 : Math.max(num(job.v.teachers) || num(job.v.count) || 6, job.names.length + (live ? 0 : 1))
    const n = Math.min(300, Math.max(job.names.length, least))
    return [...Array.from({ length: n }, (_, i) => ({ i, name: job.names[i] ?? '', e: by.get(job.names[i] ?? '') })), ...extra.map(e => ({ i: -1, name: e.name, e }))]
  }

  // 지금 서류의 여러 줄 칸 (운영 내용, 목적, 일정 …). 한 줄이 문단 하나다
  const now = getter(job, cur.id, school)
  const lists: Lists = { get: k => linesOf(now(k)), edit: (k, fn) => { const a = linesOf(now(k)); fn(a); set(k, join(a)) } }
  const addLine = (k: string, text = '') => { const n = lists.get(k).length; flushSync(() => lists.edit(k, a => { a.push(text) })); goTo(`${k}.${n}`) }
  const calm = { onFocus: () => { setSlip(null); setFocus(null) } }

  // 서류를 그리는 도구. edit이면 고칠 수 있는 큰 서류, 아니면 작은 서류(저장도 이쪽 것으로 한다)
  const make = (doc: Doc, edit: boolean): C => {
    const get = getter(job, doc.id, school)
    const mark = (keys: string[]) => (keys.some(k => job.own[doc.id] && k in job.own[doc.id]) ? 'f mine' : 'f')
    const still = (text: string, keys: string[], ask: string) => <span className={mark(keys)} data-k={keys.join(' ')} data-ask={ask}>{text}</span>
    const cell = (value: string, onChange: (s: string) => void, label: string, ask = '', extra?: (t: string) => void) => edit
      ? <Edit className="f" value={value} onChange={onChange} label={label} ask={ask} onPasteLines={extra} onFocus={() => setFocus(null)} />
      : <span className="f" data-k="items" data-ask={ask}>{value}</span>
    return {
      get, items: job.items, j: (k, a, b) => josa(get(k) || '이름', a, b), // 빈칸이면 '○○ 이름' 안내 문구에 맞춘다
      f: (k, ask) => {
        const F = FIELDS[k], a = ask ?? F.label, text = F.num ? showNum(get(k)) : get(k)
        return edit
          ? <Edit className={mark([k])} value={text} ask={a} label={a} dataKey={k} onChange={s => set(k, F.num ? cleanNum(s) : s)}
              onFocus={el => { setSlip(null); setFocus({ k, top: el.getBoundingClientRect().top - big.current!.getBoundingClientRect().top }) }} />
          : still(text, [k], a)
      },
      long: (k, ask) => {
        const all = linesOf(get(k)), rows = edit ? all : all.map(x => x.trim()).filter(Boolean)
        return <>{(rows.length ? rows : ['']).map((r, i) => <p key={i} data-i={1} className="bx-field" style={G.a}>{ga(i)}. {edit
          ? <><Edit className="long" value={r} ask={ask} label={`${FIELDS[k].label} ${i + 1}번째 줄`} dataKey={`${k}.${i}`} {...calm} onChange={s => lists.edit(k, a => { a[i] = s })}
              onPasteLines={t => { const got = t.split(/\r?\n/).map(bare).filter(Boolean); (document.activeElement as HTMLElement | null)?.blur(); lists.edit(k, a => { a.splice(a[i] ? i + 1 : i, a[i] ? 0 : 1, ...got) }) }} />
              {rows.length > 1 && <span className="no-print"><X what={r} onClick={() => lists.edit(k, a => { a.splice(i, 1) })} /></span>}</>
          : r ? <span data-k={k}>{r}</span> : <span className="f" data-k={k} data-ask={ask} />}</p>)}
          {edit && <p className="job-line no-print"><Chip onClick={() => addLine(k)}>+ 줄</Chip></p>}</>
      },
      course: lead => {
        const k = 'course', all = linesOf(get(k)).map(l => l.split('|')), rows = edit ? all : all.filter(r => r.some(x => x.trim()))
        if (!rows.length) return edit && <p className="job-line no-print"><Chip onClick={() => addLine(k, '||')}>+ 일정표</Chip></p>
        const put = (i: number, n: number, v: string) => lists.edit(k, a => { const r = (a[i] ?? '').split('|'); while (r.length < 3) r.push(''); r[n] = v.replace(/\|/g, '/'); a[i] = r.join('|') })
        const paste = (i: number) => (t: string) => {
          const got = t.split(/\r?\n/).filter(x => x.trim()).map(l => l.split('\t').slice(0, 3).map(x => x.trim().replace(/\|/g, '/')).join('|'))
          ;(document.activeElement as HTMLElement | null)?.blur()
          lists.edit(k, a => { const empty = !a[i]?.replace(/\|/g, '').trim(); a.splice(empty ? i : i + 1, empty ? 1 : 0, ...got) })
        }
        return <>
          <p data-i={1} style={{ ...G.a, breakAfter: 'avoid' }}>{lead}</p>
          <table style={G.table} className="job-course"><Cols w={[130, 0, 170]} /><tbody>
            <tr>{['시간', '활동 내용', '장소'].map(h => <th key={h} style={G.head}>{h}</th>)}</tr>
            {rows.map((r, i) => <tr key={i}>{['시간', '활동 내용', '장소'].map((h, n) => (
              <td key={n} style={n === 1 ? G.td : G.mid}>{edit
                ? <Edit className="who" value={r[n] ?? ''} ask={h} label={`일정 ${i + 1}번째 줄 ${h}`} dataKey={n ? undefined : `${k}.${i}`} {...calm} onChange={v => put(i, n, v)} onPasteLines={paste(i)} />
                : <span data-k={k}>{r[n]}</span>}{edit && n === 2 && <span className="no-print"><X what={r[1] ?? ''} onClick={() => lists.edit(k, a => { a.splice(i, 1) })} /></span>}</td>
            ))}</tr>)}
          </tbody></table>
          {edit && <p className="job-line no-print"><Chip onClick={() => addLine(k, '||')}>+ 줄</Chip></p>}
        </>
      },
      pick: s => {
        const text = s === 'when' ? whenText(get('date'), get('from'), get('to')) : s === 'tax' ? taxName(get('tax')) : dayText(get(s))
        const ask = s === 'when' ? '날짜와 시간' : FIELDS[s].label
        return edit
          ? <button type="button" className={mark(SLIPS[s])} data-ask={ask} aria-label={`${ask} 고치기: ${text || '비어 있음'}`} onClick={e => {
              const r = e.currentTarget.getBoundingClientRect(), h = big.current!.getBoundingClientRect()
              slipFrom.current = e.currentTarget; setFocus(null)
              setSlip({ id: s, top: r.bottom - h.top + 8, left: Math.max(0, Math.min(r.left - h.left, h.width - 280)) })
            }}>{text}</button>
          : still(text, SLIPS[s], ask)
      },
      calc: (text, deps) => still(text, deps, '자동 계산'),
      table: part => {
        const checkOnly = part === 'check', tools = edit && !part
        const rows = job.items.map((x, i) => ({ x, i })).filter(r => !checkOnly || r.x.check)
        const paste = (i: number) => (t: string) => {
          const got = parseItems(t).items.map(g => ({ ...BLANK, name: g.name, spec: g.spec, unit: g.unit, qty: String(g.qty), price: String(g.price) }))
          if (!got.length) { setSay(<>붙인 글에서 품목을 찾지 못했어요. <b>품명·수량·단가</b>가 한 줄에 있어야 해요.</>); return }
          ;(document.activeElement as HTMLElement | null)?.blur()
          setItems(xs => { const next = [...xs]; next.splice(i, xs[i]?.name.trim() ? 0 : 1, ...got); return next })
        }
        return <>
          <table style={G.table} className="job-items"><Cols w={[0, 120, 86, 104, 118]} /><tbody>
            <tr>{['품명', '규격', '수량', '단가(원)', '금액(원)'].map(h => <th key={h} style={G.head}>{h}{tools && h === '금액(원)' && <span className="tool no-print"><small>검수</small></span>}</th>)}</tr>
            {rows.map(({ x, i }) => (
              <tr key={i}>
                <td style={G.td}>{cell(x.name, s => setItem(i, { name: s }), `${i + 1}번 품명`, '품명', paste(i))}</td>
                <td style={G.mid}>{cell(x.spec, s => setItem(i, { spec: s }), `${i + 1}번 규격`)}</td>
                <td style={G.mid}>{cell(showNum(x.qty), s => setItem(i, { qty: cleanNum(s) }), `${i + 1}번 수량`, '수량')}{cell(x.unit, s => setItem(i, { unit: s }), `${i + 1}번 단위`)}</td>
                <td style={G.right}>{cell(showNum(x.price), s => setItem(i, { price: cleanNum(s) }), `${i + 1}번 단가`, '단가')}</td>
                <td style={G.right}>{still(won(amount(x)), ['items'], '')}{tools && (
                  <span className="tool no-print">
                    <input type="checkbox" checked={x.check} aria-label={`${x.name || `${i + 1}번 품목`} 검수조서에 넣기`} onChange={e => setItem(i, { check: e.target.checked })} />
                    <button type="button" aria-label={`${x.name || `${i + 1}번 품목`} 빼기`} onClick={() => setItems(xs => xs.filter((_, k) => k !== i))}>×</button>
                  </span>
                )}</td>
              </tr>
            ))}
            <tr><th style={{ ...G.head, borderStyle: 'solid', borderWidth: '1px' }} colSpan={4}>합계</th><td style={{ ...G.right, fontWeight: 700 }}>{still(won(sumOf(rows.map(r => r.x))), ['items'], '')}</td></tr>
          </tbody></table>
          {tools && <div className="job-add no-print"><button type="button" className="btn small" onClick={() => setItems(xs => [...xs, { ...BLANK }])}>품목 더하기</button><span>엑셀 표는 품명 칸에 붙이세요. 검수에 표시한 것만 검수조서에 들어가요.</span></div>}
          {edit && checkOnly && <div className="job-add no-print"><span>품의서에서 검수에 표시한 품목이에요.</span></div>}
        </>
      },
      people: () => (
        <table style={{ ...G.table, margin: '14px 0 0' }}><Cols w={[70, 160, 180, 0]} /><tbody>
          <tr>{['연번', '소속', '성명', '서명'].map(h => <th key={h} style={G.head}>{h}</th>)}</tr>
          {rowsOf().map((r, i) => (
            <tr key={i}>
              <td style={G.mid}>{i + 1}</td><td style={G.mid}>{r.e?.info?.['소속'] ?? ''}</td>
              <td style={G.mid}>{edit && !live && r.i >= 0
                ? <Edit className={r.name ? 'who' : 'who none'} value={r.name} ask="이름 쓰기" label={`${i + 1}번 이름`} onFocus={() => { setFocus(null); setSlip(null) }}
                    onChange={s => { const n = [...job.names]; while (n.length <= i) n.push(''); n[i] = s.slice(0, 20); setNames(n) }}
                    onPasteLines={t => {
                      const got = t.split(/[\n\t,]/).map(x => x.trim().slice(0, 20)).filter(Boolean)
                      ;(document.activeElement as HTMLElement | null)?.blur()
                      const n = [...job.names]; while (n.length < i) n.push(''); n.splice(i, 1, ...got); setNames(n.slice(0, 300))
                    }} />
                : r.name}</td>
              <td style={signCell}>{r.e && <img src={r.e.image} alt={`${r.name} 서명`} style={{ height: '32px', width: 'auto', display: 'block', margin: '0 auto' }} />}</td>
            </tr>
          ))}
        </tbody></table>
      ),
    }
  }

  // A4(794px)로 그린 서류를 칸 폭에 맞게 키우고 줄인다
  useLayoutEffect(() => {
    const el = root.current!
    const fit = () => {
      const b = el.querySelector('.big .page')!.clientWidth, m = el.querySelector('.mini .page')?.clientWidth ?? 200
      el.style.setProperty('--zb', innerWidth <= 860 ? '1' : String(b / 794))
      el.style.setProperty('--zm', String(m / 794))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [docs.length])

  useEffect(() => {
    const close = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!t.closest('.slip, button.f')) setSlip(null); if (!t.closest('.own-chip, .f')) setFocus(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSlip(null); setFocus(null) } }
    addEventListener('pointerdown', close); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', esc) }
  }, [])

  const open = (d: string) => { setCur(d); setSlip(null); setFocus(null); setMsg('') }
  const sheetOf = (d: Doc) => root.current!.querySelector(`.mini[data-id="${d.id}"] .doc-sheet`)!
  const left = docs.reduce((n, d) => n + missing(job, d), 0)
  const [saving, setSaving] = useState(false)
  const save = async (list: Doc[]) => {
    setSaving(true); setMsg('한글 파일 만드는 중… (처음 한 번은 한글 엔진을 받아요)')
    try {
      const blobs: [string, Blob][] = []
      for (const d of list) blobs.push([`${safe(`${head} ${d.name}`)}.hwp`, await toHwp(sheetOf(d))])
      if (blobs.length === 1) downloadBlob(blobs[0][1], blobs[0][0])
      else {
        const zip = new (await import('jszip')).default()
        blobs.forEach(([n, b], i) => zip.file(`${i + 1}_${n}`, b))
        downloadBlob(await zip.generateAsync({ type: 'blob' }), `${safe(head)} 서류 ${blobs.length}장.zip`)
      }
      setMsg(list.length > 1 ? `서류 ${list.length}장을 압축 파일 하나로 저장했어요.${left ? ` 빈칸 ${left}개는 비어 있어요.` : ''}` : '한글 파일로 저장했어요.')
    } catch (e) { setMsg(`한글 파일을 만들지 못했어요: ${(e as Error).message ?? e}`) }
    setSaving(false)
  }
  const copy = async () => { try { await navigator.clipboard.writeText(plainText(sheetOf(cur))); setMsg('글을 복사했어요. 에듀파인 기안문에 붙여넣으세요.') } catch { setMsg('복사하지 못했어요.') } }
  const remove = () => {
    if (job.sign) { setMsg('서명을 받는 중이에요. 먼저 서명 받기를 끝내 주세요.'); return }
    if (!confirm(`"${head}" 업무와 서류 ${docs.length}장을 지울까요? 되돌릴 수 없어요.`)) return
    deleteJob(job.id); location.hash = ''
  }
  const closeWall = useCallback(() => setWall(false), [])
  const link = job.sign ? signLink(job.sign.id) : ''
  const names = job.names.filter(n => n.trim())
  const waiting = names.filter(n => !job.signs.some(e => e.name === n))
  const get = getter(job, cur.id, school)
  const slipKeys = slip ? SLIPS[slip.id] : []
  const field = (k: string, type: string) => <label key={k}>{FIELDS[k].label}<input type={type} value={get(k)} autoFocus={k === slipKeys[0]} onChange={e => set(k, e.target.value)} /></label>
  const ownable = (k: string) => !(k in school) && (reach(k) > 1 || isOwn([k]))
  const closeSlip = () => { setSlip(null); slipFrom.current?.focus() }

  return (
    <div className="case job-case" ref={root}>
      <h1 className="case-title job-title no-print">{head}</h1>
      <p className="job-say no-print" aria-live="polite">{say ?? <>형광펜 칠한 곳을 눌러 고치면 <b>서류 {docs.length}장</b>이 함께 바뀌어요.</>}</p>
      <div className="job-folder" style={{ '--c': kind.color, '--ci': kind.ink } as React.CSSProperties}>
        <section className="big" ref={big} aria-label={cur.name}>
          <svg className="paperclip no-print" viewBox="0 0 24 107" aria-hidden="true"><path d="M17 20v62a7 7 0 0 1-14 0V12a9 9 0 0 1 18 0v66a3.5 3.5 0 0 1-7 0V22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
          {cur.sign && (
            <div className="job-sign no-print">
              {!live ? <>
                <div><b>{job.signs.length ? `서명 ${job.signs.length}개를 받아 두었어요` : '폰으로 서명 받기'}</b><p>성명 칸에 이름을 쓰고 시작하세요. 비워 두면 오는 사람이 직접 적어요. 받는 동안 제목·명단·소속·서명이 서버(서울)에 저장되고, 끝내면 바로, 늦어도 7일 뒤 지워져요.</p></div>
                <button className="btn primary" disabled={signing.busy} onClick={signing.start}>{signing.busy ? '만드는 중…' : job.signs.length ? '새로 받기' : '서명 받기 시작'}</button>
              </> : <>
                <button className="sg-qr-btn" onClick={() => setWall(true)} aria-label="QR 크게 보기"><Qr text={link} /></button>
                <div><b className="num">{job.signs.length}{names.length ? ` / ${names.length}` : ''}명 서명</b>
                  <p>{waiting.length ? `아직: ${waiting.slice(0, 10).join(', ')}${waiting.length > 10 ? ` 외 ${waiting.length - 10}명` : ''}` : names.length ? '모두 서명했어요.' : '서명이 오면 서류에 채워져요.'}</p>
                  <div className="row"><button className="btn primary" onClick={() => setWall(true)}>QR 크게 띄우기</button>
                    <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(link); setMsg('서명 링크를 복사했어요.') } catch { setMsg(link) } }}>링크 복사</button>
                    <button className="btn" disabled={signing.busy} onClick={signing.end}>{signing.busy ? '지우는 중…' : '서명 받기 끝내기'}</button></div></div>
              </>}
              {job.signs.length > 0 && <details><summary>잘못 받은 서명 빼기</summary><div className="row">{job.signs.map(e => <button key={e.name} className="btn small" onClick={() => signing.redo(e.name)} aria-label={`${e.name} 서명 빼기`}>{e.name} ×</button>)}</div></details>}
              {signing.msg && <p className="wide" aria-live="polite">{signing.msg}</p>}
            </div>
          )}
          <div className="page" key={cur.id}><article className="doc-sheet" onKeyDownCapture={e => paperKeys(e, lists)}><div style={G.doc}>{cur.body(make(cur, true))}</div></article></div>
          <div className="bar no-print">
            {docs.length > 1 && <button className="btn primary" disabled={saving} onClick={() => save(docs)}>{docs.length}장 모두 한글로 저장</button>}
            <button className="btn" disabled={saving} onClick={() => save([cur])}>이 서류만 저장</button>
            <button className="btn" onClick={() => print()}>인쇄</button>
            <button className="btn" onClick={copy}>글 복사</button>
            <p aria-live="polite">{msg}</p>
          </div>
          <div className="bar quiet no-print">
            {docs.length > 1 && <button disabled={cur.sign && live} onClick={() => { setJob(j => ({ ...j, skip: [...j.skip, cur.id] })); setCur(docs.find(d => d.id !== cur.id)!.id) }}>{eul(cur.name)} 이 업무에서 빼기</button>}
            {job.skip.map(s => <button key={s} onClick={() => { setJob(j => ({ ...j, skip: j.skip.filter(x => x !== s) })); setCur(s) }}>{kind.docs.find(d => d.id === s)?.name} 다시 넣기</button>)}
            <button onClick={remove}>업무 지우기</button>
          </div>

          {focus && ownable(focus.k) && (
            <div className="own-chip no-print" style={{ top: focus.top }}>
              <span>{isOwn([focus.k]) ? '이 서류에서만 달라요' : `서류 ${reach(focus.k)}장에 함께`}</span>
              <button type="button" onPointerDown={e => e.preventDefault()} onClick={() => toggleOwn([focus.k])}>{isOwn([focus.k]) ? '다시 함께 쓰기' : '이 서류에서만 다르게'}</button>
            </div>
          )}
          {slip && (
            <form className="slip no-print" key={slip.id} style={{ top: slip.top, left: slip.left }} onSubmit={e => { e.preventDefault(); closeSlip() }}>
              {slip.id === 'when' ? <>{field('date', 'date')}<div className="two">{field('from', 'time')}{field('to', 'time')}</div></>
                : slip.id === 'tax' ? <label>세금<select autoFocus value={get('tax') || 'other'} onChange={e => set('tax', e.target.value)}>{Object.entries(TAX_NAME).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
                : field(slip.id, 'date')}
              <button className="btn primary">다 고쳤어요</button>
              {ownable(slipKeys[0]) && <button type="button" className="slip-own" onClick={() => toggleOwn(slipKeys)}>{isOwn(slipKeys) ? '다시 함께 쓰기' : '이 서류에서만 다르게'}</button>}
            </form>
          )}
        </section>

        <nav className={`minis no-print${docs.length < 3 ? ' few' : ''}`} aria-label="이 업무의 서류">
          {docs.map(d => {
            const n = missing(job, d)
            return (
              <div key={d.id} className="mini" data-id={d.id} role="button" tabIndex={0} aria-pressed={d.id === cur.id} aria-label={`${d.name}${n ? `, ${n}칸 남음` : ''}`}
                onClick={e => { open(d.id); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(d.id) } }}>
                <div className="page" aria-hidden="true"><article className="doc-sheet" inert><div style={G.doc}>{d.body(make(d, false))}</div></article></div>
                <div className="cap"><b>{d.name}</b>{n ? <span className="left">{n}칸 남음</span> : <span>{d.sign && job.signs.length ? `서명 ${job.signs.length}명` : '다 채움'}</span>}</div>
              </div>
            )
          })}
        </nav>
      </div>
      {wall && live && <SignWall title={head} link={link} entries={job.signs} total={names.length} onClose={closeWall} />}
    </div>
  )
}
