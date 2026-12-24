import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { SEASON_GREETING, TEMPLATES, upgrade, type Letter, type Row } from './templates'
import { check, issueDate, type Mark } from './check'
import { Edit } from '../../job/Edit'
import { fmt, iso } from '../fieldTrip/days'
import { loadSchool, saveSchool, type School } from '../../lib/school'
import { htmlToHwpx } from '../../lib/hwp'
import { downloadBlob } from '../../lib/files'
import { peekSaved, useSaved, writeSaved } from '../../lib/saved'

const today = () => fmt(iso(new Date()))
const template = (id: string) => (TEMPLATES.find(t => t.id === id) ?? TEMPLATES[0]).letter

// 쓰는 종이, 인쇄, '한글에 붙여넣기'가 같은 모양이 되도록 서식은 모두 인라인 스타일로 둔다
const S = {
  doc: { fontFamily: '"맑은 고딕", "Malgun Gothic", sans-serif', fontSize: '11pt', lineHeight: 1.6, color: '#111' },
  top: { display: 'flex', alignItems: 'center', gap: '8pt', fontSize: '10pt', color: '#333' },
  title: { fontSize: '20pt', fontWeight: 700, textAlign: 'center' as const, margin: '8pt 0 4pt', letterSpacing: '-0.5pt' },
  meta: { fontSize: '9.5pt', color: '#333', textAlign: 'right' as const, borderBottom: '2pt solid #111', paddingBottom: '5pt', marginBottom: '12pt' },
  p: { margin: '0 0 6pt', textIndent: '10pt' },
  below: { textAlign: 'center' as const, margin: '8pt 0 6pt' },
  table: { width: '100%', borderCollapse: 'collapse' as const, margin: '0 0 12pt', fontSize: '10.5pt' },
  th: { width: '22%', border: '1px solid #555', background: '#f0f0f0', padding: '3pt 8pt', fontWeight: 700, textAlign: 'center' as const },
  td: { border: '1px solid #555', padding: '3pt 10pt' },
  sign: { textAlign: 'center' as const, margin: '12pt 0 0' },
  signName: { textAlign: 'center' as const, fontSize: '15pt', fontWeight: 700, letterSpacing: '2pt', margin: '6pt 0 0' },
  cut: { borderTop: '1.5pt dashed #555', margin: '20pt 0 10pt', textAlign: 'center' as const, fontSize: '9pt', color: '#555', lineHeight: 0 },
  cutLabel: { background: '#fff', padding: '0 8pt' },
  replyTitle: { fontSize: '15pt', fontWeight: 700, textAlign: 'center' as const, margin: '10pt 0 8pt' },
  line: { borderBottom: '1px solid #555', display: 'inline-block', minWidth: '120pt' },
}

// 쓰는 종이에만 있는 것: 고치는 칸과 작은 단추. 없으면 글만 그린다 (인쇄·저장·작은 종이)
interface Tools {
  slot: (p: string, value: string, ask: string, multi?: boolean) => ReactNode
  logo: ReactNode
  hi: () => void; row: () => void; rowX: (i: number) => void
  opt: () => void; optX: (i: number) => void; field: () => void; fieldX: (i: number) => void
  tear: () => void; attach: () => void
}
interface DocProps { school: School; letter: Letter; date: string; greeting: boolean; on?: Tools }

const Chip = ({ onClick, className = '', children }: { onClick: () => void; className?: string; children: ReactNode }) =>
  <button className={`bx-chip ${className}`} onClick={onClick}>{children}</button>
const X = ({ what, onClick }: { what: string; onClick: () => void }) =>
  <button className="bx-x" aria-label={`${what || '빈칸'} 빼기`} title="빼기" onClick={onClick}>×</button>

function Doc({ school, letter: l, date, greeting, on }: DocProps) {
  const t: Tools['slot'] = on?.slot ?? ((_, v) => v)
  const hi = l.greet ?? SEASON_GREETING[issueDate(date).getMonth() + 1]
  const rows = on ? l.rows : l.rows.filter(r => r.label.trim() || r.value.trim())
  return (
    <div style={S.doc}>
      <div style={S.top} className="bx-rel">
        {school.logo && <img src={school.logo} alt="" style={{ height: '26pt', width: 'auto' }} />}
        <span>{t('school.name', school.name, '학교 이름')} 가정통신문</span>
        {on?.logo}
      </div>
      <div style={S.title}>{on ? t('title', l.title, '제목을 쓰세요') : l.title || '제목을 입력하세요'}</div>
      <div style={S.meta} className="bx-meta">{t('date', date, '발행일')}{(on || school.contact) && <><span className="bx-bar"> &nbsp;|&nbsp; </span>{t('school.contact', school.contact, '담당·연락처')}</>}</div>

      <p className="bx-rel" style={{ ...S.p, textIndent: 0 }}>학부모님, 안녕하십니까?{on && <Chip className="right" onClick={on.hi}>{greeting ? '계절 인사 빼기' : '+ 계절 인사'}</Chip>}</p>
      {greeting && (on || hi) && <p style={S.p}>{t('greet', hi, '계절 인사')}</p>}
      {on ? <div style={S.p}>{t('body', l.body, '알리는 글을 쓰세요', true)}</div>
        : l.body.split('\n').map(s => s.trim()).filter(Boolean).map((s, i) => <p key={i} style={S.p}>{s}</p>)}

      {(on || rows.length > 0) && (
        <>
          <div style={S.below}>- 아 래 -</div>
          <div className="bx-table">
            <table style={S.table}>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    <th style={S.th}>{t(`rows.${i}.label`, row.label, '항목')}</th>
                    <td style={S.td}>{t(`rows.${i}.value`, row.value, '내용')}{on && <X what={row.label} onClick={() => on.rowX(i)} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {on && <Chip onClick={on.row}>+ 줄</Chip>}
          </div>
        </>
      )}
      {(on || l.closing) && <p style={S.p}>{t('closing', l.closing, '맺음말')}</p>}

      <div style={S.sign}>{date.replace(/\(.\)$/, '')}</div>
      <div style={S.signName}>{t('school.principal', school.principal, '발행 명의')}</div>

      {l.reply.enabled ? <Slip principal={school.principal} reply={l.reply} on={on} />
        : on && !l.reply.title && <p style={{ textAlign: 'center', margin: '22pt 0 0' }}><Chip onClick={on.attach}>+ 회신서 붙이기</Chip></p>}
    </div>
  )
}

function Slip({ principal, reply: r, on }: { principal: string; reply: Letter['reply']; on?: Tools }) {
  const t: Tools['slot'] = on?.slot ?? ((_, v) => v)
  const options = on ? r.options : r.options.filter(o => o.trim()), fields = on ? r.fields : r.fields.filter(f => f.trim())
  return (
    <div className="bx-slip" style={{ breakInside: 'avoid' }}>
      <div style={S.cut} className="bx-rel bx-cut"><span style={S.cutLabel}>자르는 선</span>{on && <Chip className="right" onClick={on.tear}>회신서 떼기</Chip>}</div>
      <div style={S.replyTitle}>{on ? t('reply.title', r.title, '회신서 제목') : r.title || '회신서'}</div>
      {(on || options.length > 0) && (
        <p style={{ margin: '0 0 8pt' }}>
          {(on || r.question) && <>{t('reply.question', r.question, '묻는 말')} &nbsp;</>}
          {options.map((o, i) => <span key={i} className="bx-opt" style={{ marginRight: '18pt', whiteSpace: 'nowrap' }}>□ {t(`reply.options.${i}`, o, '고를 것')}{on && <X what={o} onClick={() => on.optX(i)} />}</span>)}
          {on && <Chip onClick={on.opt}>+ 고를 것</Chip>}
        </p>
      )}
      {fields.map((f, i) => (
        <p key={i} className="bx-field" style={{ margin: '0 0 8pt' }}>{t(`reply.fields.${i}`, f, '적을 칸')}: <span className="bx-line" style={{ ...S.line, minWidth: '300pt' }}>&nbsp;</span>{on && <X what={f} onClick={() => on.fieldX(i)} />}</p>
      ))}
      <p className="bx-rel bx-kid" style={{ margin: '12pt 0 4pt', textAlign: 'right' }}>
        {on && <Chip onClick={on.field}>+ 적을 칸</Chip>}
        (&nbsp;&nbsp;&nbsp;)학년 (&nbsp;&nbsp;&nbsp;)반 (&nbsp;&nbsp;&nbsp;)번 &nbsp; 학생 이름: <span className="bx-line" style={S.line}>&nbsp;</span>
      </p>
      <p style={{ margin: '0 0 12pt', textAlign: 'right' }}>보호자: <span className="bx-line" style={S.line}>&nbsp;</span> (서명)</p>
      {(on || r.due) && <p style={{ margin: '0', fontSize: '10pt' }}>※ {t('reply.due', r.due, '회신 기한')}까지 담임 선생님께 보내 주세요.</p>}
      <div style={{ ...S.signName, fontSize: '12pt', marginTop: '12pt' }}>{principal} 귀하</div>
    </div>
  )
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
// 회신서가 종이와 쪽지 사이를 실제로 옮겨 간다
function fly(from: DOMRect, html: string, width: number, to?: DOMRect) {
  if (still() || !to?.width || !from.width) return
  const el = document.createElement('div')
  el.className = 'bx-fly no-print'
  el.innerHTML = html
  const a = from.width / width, b = to.width / width
  Object.assign(el.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${width}px`, height: `${from.height / a}px` })
  document.body.append(el)
  const done = () => el.remove()
  const run = el.animate([
    { transform: `scale(${a})` },
    { transform: `translate(0, 18px) scale(${a}) rotate(1.6deg)`, offset: .28, easing: 'cubic-bezier(.5, 0, .2, 1)' },
    { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${b}) rotate(-1.2deg)` },
  ], { duration: 620 })
  run.onfinish = run.oncancel = done
}

// 틀마다 쓰던 글을 따로 둔다. 예전에는 한 벌만 저장했으므로 그 글을 그때의 틀에 넣어 준다.
// 처음 한 번 바로 저장해 둔다: 미루면 틀을 바꾼 뒤에 옮겨져 엉뚱한 틀로 들어간다
function firstDrafts(): Record<string, Letter> {
  const old = peekSaved<Parameters<typeof upgrade>[0]>('newsletter/letter')
  if (!old || peekSaved('newsletter/drafts')) return {}
  try {
    const moved = { [peekSaved<string>('newsletter/tplId') ?? 'field-trip']: upgrade(old) }
    writeSaved('newsletter/drafts', moved)
    return moved
  } catch { return {} }
}

export function Newsletter() {
  const [school, setSchool] = useState<School>(loadSchool)
  const [id, setId] = useSaved('newsletter/tplId', 'field-trip')
  const [drafts, setDrafts] = useSaved<Record<string, Letter>>('newsletter/drafts', firstDrafts)
  const [date, setDate] = useState(today)
  const [greeting, setGreeting] = useSaved('newsletter/greeting', true)
  const [say, setSay] = useState('')
  const [okay, setOkay] = useState<string[]>([]) // 그대로 두기로 한 빨간펜
  const letter = drafts[id] ?? template(id)
  const [marks, setMarks] = useState<Mark[]>(() => check(letter, school, date))
  const [deal, setDeal] = useState(0)
  const mid = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const out = useRef<HTMLDivElement>(null) // 내보내는 글: 화면 밖에 그려 두고 인쇄·저장·복사에 쓴다
  const tray = useRef<HTMLDivElement>(null)
  const forms = useRef<HTMLDivElement>(null)

  useEffect(() => saveSchool(school), [school])

  // 쓰는 도중에는 빨간펜이 깜박이지 않게 잠깐 기다렸다가 본다
  const lastId = useRef(id)
  useEffect(() => {
    const run = () => {
      const el = out.current
      setMarks(check(letter, school, date, !!el && el.offsetHeight > el.offsetWidth / 174 * 267)) // A4에서 여백을 뺀 174×267mm
    }
    const wait = window.setTimeout(run, lastId.current === id ? 300 : 0)
    lastId.current = id
    return () => clearTimeout(wait)
  }, [letter, school, date, greeting, id])
  const list = marks.filter(m => !okay.includes(m.p + m.text))

  // 종이를 가운데 칸 너비에 맞춘다 (폰에서는 줄이지 않고 글을 다시 흘린다: bench.css)
  useLayoutEffect(() => {
    const el = mid.current!
    const fit = () => el.style.setProperty('--zs', String(Math.min(1.24, el.clientWidth / 794)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const box = forms.current!, now = box.querySelector<HTMLElement>('.on')
    if (now) box.scrollLeft = now.offsetLeft - (box.clientWidth - now.offsetWidth) / 2
  }, [id])

  const edit = (fn: (l: Letter) => void) => setDrafts(d => { const l = structuredClone(d[id] ?? template(id)); fn(l); return { ...d, [id]: l } })
  const put = (p: string, v: string) => {
    if (p === 'date') return setDate(v)
    if (p.startsWith('school.')) {
      const k = p.slice(7) as 'name' | 'principal' | 'contact'
      setSchool(s => ({ ...s, [k]: v, ...(k === 'name' && s.principal === `${s.name}장` ? { principal: `${v}장` } : {}) }))
      return setSay('학교 정보는 다른 도구와 다음 가정통신문에도 들어가요.')
    }
    edit(l => {
      const ks = p.split('.'), last = ks.pop()!
      const o = ks.reduce<Record<string, unknown>>((x, k) => x[k] as Record<string, unknown>, l as unknown as Record<string, unknown>)
      o[last] = v
    })
  }

  const go = (p: string) => {
    const el = sheet.current?.querySelector<HTMLElement>(`[data-k="${p}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' })
    el.focus({ preventScroll: true })
    const s = getSelection()
    s?.selectAllChildren(el); s?.collapseToEnd()
  }
  const addAndGo = (fn: (l: Letter) => void, p: string) => { flushSync(() => edit(fn)); go(p) }
  const addRow = () => addAndGo(l => l.rows.push({ label: '', value: '' }), `rows.${letter.rows.length}.label`)
  const pasteRows = (i: number, text: string) => {
    const got: Row[] = text.trim().split(/\r?\n/).filter(s => s.trim()).map(s => { const [label, ...rest] = s.split('\t'); return { label: label.trim(), value: rest.join(' ').trim() } })
    edit(l => l.rows.splice(i, got.length, ...got))
    ;(document.activeElement as HTMLElement | null)?.blur()
    setSay(`붙여넣은 ${got.length}줄을 표에 넣었어요.`)
  }

  const attach = () => {
    const from = tray.current?.querySelector('.bx-crop')?.getBoundingClientRect()
    const due = new Date(); due.setDate(due.getDate() + 14)
    while (due.getDay() % 6 === 0) due.setDate(due.getDate() + 1)
    flushSync(() => edit(l => {
      if (!l.reply.title) l.reply = { enabled: true, title: '회신서', question: '참가에', options: ['동의합니다', '동의하지 않습니다'], fields: [], due: fmt(iso(due)) }
      l.reply.enabled = true
    }))
    const el = sheet.current?.querySelector<HTMLElement>('.bx-slip')
    if (from && el) fly(from, el.innerHTML, el.offsetWidth, el.getBoundingClientRect())
    setSay('회신서를 붙였어요.')
  }
  const tear = () => {
    const el = sheet.current!.querySelector<HTMLElement>('.bx-slip')!
    const from = el.getBoundingClientRect(), html = el.innerHTML, w = el.offsetWidth
    flushSync(() => edit(l => { l.reply.enabled = false; l.reply.title ||= '회신서' }))
    fly(from, html, w, tray.current?.querySelector('.bx-crop')?.getBoundingClientRect())
    setSay('회신서를 뗐어요. 쓴 내용은 그대로 있어요.')
  }

  const pickLogo = (input: HTMLInputElement) => {
    const f = input.files?.[0]
    input.value = ''
    if (!f) return
    // 로고는 학교 정보와 함께 브라우저에 저장하는데, 크면 저장 한도를 넘어 다른 정보까지 저장이 안 된다
    if (f.size > 300_000) return setSay('로고는 300KB 이하 그림으로 넣어 주세요.')
    const rd = new FileReader()
    rd.onload = () => setSchool(s => ({ ...s, logo: String(rd.result) }))
    rd.readAsDataURL(f)
  }

  const tools: Tools = {
    slot: (p, v, ask, multi) => {
      const n = list.findIndex(m => m.p === p) + 1
      const row = p.match(/^rows\.(\d+)\.label$/)
      return <Edit value={v} onChange={s => put(p, s)} ask={ask} label={n ? `${ask} (빨간펜: ${list[n - 1].text})` : ask} dataKey={p} multi={multi}
        className={`bx-e${multi ? ' multi' : ''}${n ? ' pen' : ''}`} style={n ? { '--n': `"${n}"` } as CSSProperties : undefined}
        onPasteLines={row ? s => pasteRows(+row[1], s) : undefined} />
    },
    logo: school.logo ? <Chip className="right" onClick={() => setSchool(s => ({ ...s, logo: null }))}>로고 빼기</Chip>
      : <label className="bx-chip right">+ 학교 로고<input type="file" accept="image/*" onChange={e => pickLogo(e.currentTarget)} /></label>,
    hi: () => setGreeting(g => !g),
    row: addRow,
    rowX: i => { edit(l => l.rows.splice(i, 1)); setSay(`‘${letter.rows[i].label || '빈 줄'}’ 줄을 뺐어요.`) },
    opt: () => addAndGo(l => l.reply.options.push(''), `reply.options.${letter.reply.options.length}`),
    optX: i => edit(l => l.reply.options.splice(i, 1)),
    field: () => addAndGo(l => l.reply.fields.push(''), `reply.fields.${letter.reply.fields.length}`),
    fieldX: i => edit(l => l.reply.fields.splice(i, 1)),
    tear, attach,
  }
  // 표의 마지막 칸에서 Enter: 새 줄
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || (e.target as HTMLElement).dataset.k !== `rows.${letter.rows.length - 1}.value`) return
    e.preventDefault(); e.stopPropagation(); addRow()
  }

  const saveHwpx = async () => {
    setSay('한글 파일 만드는 중… (처음 한 번은 한글 엔진을 받아요)')
    try {
      downloadBlob(await htmlToHwpx(out.current!.innerHTML), `${(letter.title || '가정통신문').replace(/[\\/:*?"<>|]/g, '_')}.hwpx`)
      setSay('한글 파일로 저장했어요.')
    } catch (e) { setSay(`한글 파일을 만들지 못했어요: ${(e as Error).message ?? e}`) }
  }
  const copy = async () => {
    const node = out.current!
    const done = '복사했어요. 한글에서 Ctrl+V로 붙여넣으세요.'
    try {
      await navigator.clipboard.write([new ClipboardItem({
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
  const pick = (next: string) => {
    if (next === id) return
    setId(next); setDeal(n => n + 1)
    setSay(drafts[id] ? '쓰던 글은 그 틀에 그대로 남아 있어요.' : '')
  }

  const doc = { school, date, greeting }
  return (
    <>
      <div className="bench no-print">
        <section className="bx-forms-col" aria-label="틀 고르기">
          <h2>틀 고르기</h2>
          <div className="bx-forms" ref={forms}>
            {TEMPLATES.map(t => (
              <div key={t.id} className={`bx-form${t.id === id ? ' on' : ''}`}>
                <div className="bx-crop" inert><div className="bx-mini"><Doc {...doc} letter={drafts[t.id] ?? t.letter} /></div></div>
                <button aria-pressed={t.id === id} onClick={() => pick(t.id)}>{t.name}</button>
              </div>
            ))}
          </div>
        </section>

        <section className="bx-mid" ref={mid}>
          <article key={`${id}${deal}`} className={`bx-sheet${deal ? ' deal' : ''}`} ref={sheet} aria-label="가정통신문 종이" onKeyDownCapture={onKey}>
            <Doc {...doc} letter={letter} on={tools} />
          </article>
        </section>

        <aside className="bx-rail">
          <div className="bx-note" aria-live="polite">
            {list.length ? (
              <>
                <h2>빨간펜 <em>{list.length}곳</em></h2>
                <p>누르면 그 자리로 가요.</p>
                <ol>
                  {list.map((m, i) => (
                    <li key={m.p}><i>{i + 1}</i><button className="go" onClick={() => go(m.p)}>{m.text}</button>
                      {m.fix && <button className="fix" onClick={() => { put(m.p, m.fix!.value); setSay('고쳤어요.') }}>{m.fix.label}</button>}
                      {m.soft && <button className="keep" onClick={() => setOkay(o => [...o, m.p + m.text])}>그대로 두기</button>}
                    </li>
                  ))}
                </ol>
              </>
            ) : <><h2>빨간펜 없음</h2><p>날짜와 요일, 빈칸, 쪽수를 봤어요. 이제 내보내도 돼요.</p></>}
          </div>
          <div className="bx-out">
            <button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button>
            <button onClick={saveHwpx}>한글로 저장</button>
            <button onClick={copy}>한글에 붙일 복사</button>
          </div>
          <p className="bx-say" role="status">{say}</p>
          {!letter.reply.enabled && letter.reply.title && (
            <div className="bx-tray" ref={tray}>
              <div className="bx-crop" inert><div className="bx-mini"><div style={S.doc}><Slip principal={school.principal} reply={letter.reply} /></div></div></div>
              <button onClick={attach}>떼어 둔 회신서 다시 붙이기</button>
            </div>
          )}
        </aside>

        <div className="bx-dock">
          <button className={`n${list.length ? '' : ' ok'}`} onClick={() => (list[0] ? go(list[0].p) : setSay('고칠 곳이 없어요.'))}>{list.length ? `빨간펜 ${list.length}곳` : '빨간펜 없음'}</button>
          <button onClick={saveHwpx}>한글로 저장</button>
          <button className="main" onClick={() => print()}>인쇄 · PDF</button>
        </div>
      </div>
      <div className="bx-print" ref={out} aria-hidden="true"><Doc {...doc} letter={letter} /></div>
    </>
  )
}
