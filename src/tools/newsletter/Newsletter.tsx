import { Fragment, useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { HEADS, SEASON_GREETING, TEMPLATES, upgrade, type Letter, type Row } from './templates'
import { check } from './check'
import { Bench, Chip, X, type Paper, type Say } from '../../components/Bench'
import { fmt, iso } from '../fieldTrip/days'
import { goTo, items, join, still, type Lists } from '../../lib/paper'
import { dateIn } from '../../lib/pen'
import { loadSchool, renameSchool, saveSchool, type School } from '../../lib/school'
import { peekSaved, useSaved, writeSaved } from '../../lib/saved'

const today = () => fmt(iso(new Date()))
const template = (id: string) => (TEMPLATES.find(t => t.id === id) ?? TEMPLATES[0]).letter

const NAVY = '#1d3a6e', HEAD = '"HY헤드라인M", "Malgun Gothic", sans-serif', SANS = '"맑은 고딕", "Malgun Gothic", sans-serif', DASH = '1.3px dashed #555'
// 쓰는 종이, 인쇄, 한글 파일이 같은 모양이 되도록 서식은 모두 인라인 스타일로 두고, 문단과 표로만 짠다 (lib/hwpDoc.ts가 화면을 재서 옮긴다)
const S = {
  doc: { fontFamily: '"함초롬바탕", "HCR Batang", "Batang", serif', fontSize: '14.4px', lineHeight: 1.55, color: '#111' },
  mast: { width: '100%', borderCollapse: 'collapse' as const, tableLayout: 'fixed' as const, fontFamily: SANS },
  logo: { border: `2.6px solid ${NAVY}`, borderRight: `1px solid ${NAVY}`, padding: '6px 4px', textAlign: 'center' as const, verticalAlign: 'middle' as const },
  band: { border: `2.6px solid ${NAVY}`, borderWidth: '2.6px 1px 0', background: NAVY, color: '#fff', padding: '4px 6px', textAlign: 'center' as const, fontSize: '13.4px', lineHeight: 1.4, fontWeight: 700 },
  flag: { border: `2.6px solid ${NAVY}`, borderWidth: '0 1px 2.6px', padding: '6px 0', textAlign: 'center' as const, fontFamily: HEAD, fontSize: '32px', lineHeight: 1.3, letterSpacing: '7px', color: '#14284d' },
  info: { border: `2.6px solid ${NAVY}`, borderLeft: `1px solid ${NAVY}`, padding: '4px 6px 4px 10px', fontSize: '11.6px', lineHeight: 1.6, verticalAlign: 'middle' as const },
  title: { margin: '15px 0 9px', textAlign: 'center' as const, fontFamily: HEAD, fontSize: '23px', lineHeight: 1.4 },
  p: { margin: 0, textIndent: '14px', textAlign: 'justify' as const },
  head: { margin: '11px 0 4px', fontFamily: SANS, fontSize: '14.8px', lineHeight: 1.5, fontWeight: 700 },
  below: { margin: '11px 0 7px', textAlign: 'center' as const, fontFamily: SANS, fontWeight: 700 },
  table: { width: '100%', borderCollapse: 'collapse' as const, tableLayout: 'fixed' as const, fontFamily: SANS, fontSize: '13.4px', lineHeight: 1.45 },
  th: { border: '1px solid #6b7686', background: '#e6ecf5', padding: '3px 6px', fontWeight: 700, textAlign: 'center' as const },
  td: { border: '1px solid #6b7686', padding: '3px 8px' },
  mid: { border: '1px solid #6b7686', padding: '3px 6px', textAlign: 'center' as const },
  tip: { margin: 0, paddingLeft: '16px' },
  date: { margin: '11px 0 0', textAlign: 'center' as const },
  sign: { margin: '2px 0 0', textAlign: 'center' as const, fontFamily: HEAD, fontSize: '21px', lineHeight: 1.4, letterSpacing: '4px' },
  seal: { fontFamily: SANS, fontSize: '12px', letterSpacing: 0 },
  cut: { width: '100%', borderCollapse: 'collapse' as const, tableLayout: 'fixed' as const, margin: '10px 0 7px', fontSize: '4px', lineHeight: 1 },
  cutLabel: { padding: 0, textAlign: 'center' as const, verticalAlign: 'middle' as const, fontFamily: SANS, fontSize: '11.5px', lineHeight: 1.3, color: '#444' },
  replyTitle: { margin: '0 0 7px', textAlign: 'center' as const, fontFamily: HEAD, fontSize: '18.4px', lineHeight: 1.4 },
  fth: { border: '1px solid #222', background: '#eee', padding: '5px 6px', fontWeight: 700, textAlign: 'center' as const },
  ftd: { border: '1px solid #222', padding: '5px 9px' },
  due: { margin: '7px 0 0', textAlign: 'center' as const, fontFamily: SANS, fontSize: '12.8px' },
}
const GANA = '가나다라마바사아자차카타파하'
const NB = '\u00a0'

// 쓰는 종이에만 있는 것: 고치는 칸과 작은 단추. 없으면 글만 그린다 (인쇄·저장·작은 종이)
interface Tools {
  slot: (p: string, value: string, ask: string) => ReactNode
  logo: ReactNode
  hi: () => void; row: () => void; rowX: (i: number) => void
  plan: () => void; planX: (i: number) => void; planOff: () => void; tip: () => void; tipX: (i: number) => void
  opt: () => void; optX: (i: number) => void; field: () => void; fieldX: (i: number) => void
  tear: () => void; attach: () => void
}
interface DocProps { school: School; letter: Letter; date: string; greeting: boolean; on?: Tools }

// 짧은 항목은 한 줄에 둘씩 놓는다. 한글 한 글자를 1로 본 너비가 칸(16.5자)에 드는 것끼리만
const short = (r: Row) => [...r.value].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2000 ? 1 : .56), 0) <= 16.5
type At = [Row, number]
function pack(rows: At[]): At[][] {
  const out: At[][] = []
  for (const r of rows) {
    const last = out[out.length - 1]
    if (last?.length === 1 && short(last[0][0]) && short(r[0])) last.push(r); else out.push([r])
  }
  return out
}

function Doc({ school, letter: l, date, greeting, on }: DocProps) {
  const t: Tools['slot'] = on?.slot ?? ((_, v) => v)
  const hi = l.greet ?? SEASON_GREETING[dateIn(date).getMonth() + 1]
  const rows = l.rows.map((r, i): At => [r, i]).filter(([r]) => on || r.label.trim() || r.value.trim())
  const plan = (l.plan ?? []).map((r, i) => [r, i] as const).filter(([r]) => on || r.time.trim() || r.what.trim() || r.where.trim())
  const tips = items(l.tips ?? '').map((s, i) => [s, i] as const).filter(([s]) => on || s.trim())
  // 덩어리가 하나면 '- 아 래 -', 둘 이상이면 번호를 붙인 제목 (항목이 하나일 때는 번호를 붙이지 않는다)
  const parts = (['rows', 'plan', 'tips'] as const).filter(k => ({ rows, plan, tips })[k].length > 0)
  const head = (k: keyof typeof HEADS, extra?: ReactNode) => (parts.length > 1
    ? <p className="bx-rel" style={S.head}>{parts.indexOf(k) + 1}. {t(`heads.${k}`, l.heads?.[k] ?? HEADS[k], '작은 제목')}{extra}</p>
    : <p className="bx-rel" style={S.below}>{k === 'rows' ? `- 아${NB}래 -` : t(`heads.${k}`, l.heads?.[k] ?? HEADS[k], '작은 제목')}{extra}</p>)
  const mark = !!on || !!school.logo
  return (
    <div style={S.doc}>
      <table className="bx-mast" style={S.mast}>
        <colgroup>{mark && <col style={{ width: '92px' }} />}<col /><col style={{ width: '214px' }} /></colgroup>
        <tbody>
          <tr>
            {mark && <td rowSpan={2} style={S.logo}>{school.logo && <img src={school.logo} alt="" style={{ maxWidth: '76px', maxHeight: '64px', verticalAlign: 'middle' }} />}{on?.logo}</td>}
            <td style={mark ? S.band : { ...S.band, borderWidth: '2.6px 1px 0 2.6px' }}><span>{t('school.name', school.name, '학교 이름')}{(on || school.slogan) && <>{school.slogan ? ` ${NB}|${NB} ` : `${NB}${NB}`}<span className="bx-maybe">{t('school.slogan', school.slogan ?? '', '학교 표어')}</span></>}</span></td>
            <td className="bx-info" rowSpan={2} style={S.info}>
              {(on || l.no) && <p className="bx-maybe" style={{ margin: 0, fontWeight: 700 }}>{t('no', l.no ?? '', '문서 번호')}</p>}
              <p style={{ margin: 0 }}>발행일 {t('date', date, '발행일')}</p>
              {(on || school.contact) && <p style={{ margin: 0 }}>{t('school.contact', school.contact, '담당·연락처')}</p>}
            </td>
          </tr>
          <tr><td style={mark ? S.flag : { ...S.flag, borderWidth: '0 1px 2.6px 2.6px' }}>가정통신문</td></tr>
        </tbody>
      </table>
      <p style={S.title}>{on ? t('title', l.title, '제목을 쓰세요') : l.title || '제목을 입력하세요'}</p>

      <p className="bx-rel" style={S.p}>학부모님, 안녕하십니까? {greeting && (on || hi) && t('greet', hi, '계절 인사')}{on && <Chip className="right hi" onClick={on.hi}>{greeting ? '계절 인사 빼기' : '+ 계절 인사'}</Chip>}</p>
      {(on ? (items(l.body).length ? items(l.body) : ['']) : items(l.body).map(s => s.trim()).filter(Boolean)).map((s, i) => <p key={i} style={S.p}>{t(`body.${i}`, s, '알리는 글을 쓰세요')}</p>)}

      {(on || rows.length > 0) && (
        <>
          {head('rows')}
          <div className="bx-table">
            <table className="bx-pairs" style={S.table}>
              <colgroup><col style={{ width: '84px' }} /><col /><col style={{ width: '84px' }} /><col /></colgroup>
              <tbody>
                {pack(rows).map(line => (
                  <tr key={line[0][1]}>
                    {line.map(([r, i]) => (
                      <Fragment key={i}>
                        <th style={S.th}>{t(`rows.${i}.label`, r.label, '항목')}</th>
                        <td style={S.td} colSpan={line.length === 1 ? 3 : 1}>{t(`rows.${i}.value`, r.value, '내용')}{on && <X what={r.label} onClick={() => on.rowX(i)} />}</td>
                      </Fragment>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {on && <Chip onClick={on.row}>+ 줄</Chip>}
          </div>
        </>
      )}
      {plan.length > 0 && (
        <>
          {head('plan', on && <Chip className="by" onClick={on.planOff}>일정표 빼기</Chip>)}
          <div className="bx-table">
            <table className="bx-plan" style={S.table}>
              <colgroup><col style={{ width: '124px' }} /><col /><col style={{ width: '156px' }} /></colgroup>
              <tbody>
                <tr><th style={S.th}>시간</th><th style={S.th}>활동 내용</th><th style={S.th}>장소</th></tr>
                {plan.map(([r, i]) => (
                  <tr key={i}>
                    <td style={S.mid}>{t(`plan.${i}.time`, r.time, '시간')}</td>
                    <td style={S.td}>{t(`plan.${i}.what`, r.what, '활동')}</td>
                    <td style={S.mid}>{t(`plan.${i}.where`, r.where, '장소')}{on && <X what={r.what} onClick={() => on.planX(i)} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {on && <Chip onClick={on.plan}>+ 줄</Chip>}
          </div>
        </>
      )}
      {tips.length > 0 && head('tips')}
      {tips.map(([s, i], n) => <p key={i} className="bx-field" style={S.tip}>{tips.length > 1 ? `${GANA[n] ?? '-'}. ` : ''}{t(`tips.${i}`, s, '부탁할 말')}{on && <X what={s} onClick={() => on.tipX(i)} />}</p>)}
      {on && <div className="bx-adds">{!plan.length && <Chip onClick={on.plan}>+ 일정표</Chip>}<Chip onClick={on.tip}>+ 부탁할 말</Chip></div>}
      {(on || l.closing) && <p className="bx-maybe" style={{ ...S.p, marginTop: '9px' }}>{t('closing', l.closing, '맺음말')}</p>}

      <p style={S.date}>{date.replace(/\(.\)$/, '')}</p>
      <p style={S.sign}>{t('school.principal', school.principal, '발행 명의')} <span style={S.seal}>[직인생략]</span></p>

      {l.reply.enabled ? <Slip principal={school.principal} reply={l.reply} on={on} />
        : on && !l.reply.title && <p style={{ textAlign: 'center', margin: '26px 0 0' }}><Chip onClick={on.attach}>+ 회신서 붙이기</Chip></p>}
    </div>
  )
}

function Slip({ principal, reply: r, on }: { principal: string; reply: Letter['reply']; on?: Tools }) {
  const t: Tools['slot'] = on?.slot ?? ((_, v) => v)
  const options = on ? r.options : r.options.filter(o => o.trim()), fields = on ? r.fields : r.fields.filter(f => f.trim())
  return (
    <div className="bx-slip bx-rel" style={{ breakInside: 'avoid' }}>
      <table className="bx-cut" style={S.cut}>
        <colgroup><col /><col style={{ width: '92px' }} /><col /></colgroup>
        <tbody>
          <tr><td style={{ borderBottom: DASH, height: '9px', padding: 0 }} /><td rowSpan={2} style={S.cutLabel}>자르는 선</td><td style={{ borderBottom: DASH, padding: 0 }} /></tr>
          <tr><td style={{ height: '9px', padding: 0 }} /><td style={{ padding: 0 }} /></tr>
        </tbody>
      </table>
      {on && <Chip className="right tear" onClick={on.tear}>회신서 떼기</Chip>}
      <p style={S.replyTitle}>{on ? t('reply.title', r.title, '회신서 제목') : r.title || '회신서'}</p>
      <div className="bx-table">
        <table className="bx-pairs" style={S.table}>
          <colgroup><col style={{ width: '150px' }} /><col /><col style={{ width: '72px' }} /><col style={{ width: '168px' }} /></colgroup>
          <tbody>
            <tr><th style={S.fth}>학생</th><td style={S.ftd}>{`${NB.repeat(4)}학년 ${NB.repeat(4)}반 ${NB.repeat(4)}번 ${NB}이름:`}</td><th style={S.fth}>보호자</th><td style={{ ...S.ftd, textAlign: 'right' }}>(서명)</td></tr>
            {fields.map((f, i) => (
              <tr key={i}><th style={S.fth}>{t(`reply.fields.${i}`, f, '적을 칸')}</th><td style={S.ftd} colSpan={3}>{NB}{on && <X what={f} onClick={() => on.fieldX(i)} />}</td></tr>
            ))}
            {(on || options.length > 0) && (
              <tr><td style={{ ...S.ftd, padding: '7px 9px', textAlign: 'center' }} colSpan={4}>
                {(on || r.question) && <><span>{t('reply.question', r.question, '묻는 말')}</span>{NB.repeat(4)}</>}
                {options.map((o, i) => <Fragment key={i}>{i > 0 && ` ${NB.repeat(4)}`}<span className="bx-opt" style={{ whiteSpace: 'nowrap' }}>□{NB}{t(`reply.options.${i}`, o, '고를 것')}{on && <X what={o} onClick={() => on.optX(i)} />}</span></Fragment>)}
              </td></tr>
            )}
          </tbody>
        </table>
        {on && <span className="bx-two low"><Chip onClick={on.field}>+ 적을 칸</Chip><Chip onClick={on.opt}>+ 고를 것</Chip></span>}
      </div>
      {(on || r.due) && <p style={S.due}>※ {t('reply.due', r.due, '회신 기한')}까지 담임 선생님께 보내 주세요.</p>}
      <p style={{ ...S.sign, fontSize: '16px', letterSpacing: '2px', marginTop: '6px' }}>{principal} 귀하</p>
    </div>
  )
}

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
  const [say, setSay] = useState<Say>('')
  const letter = drafts[id] ?? template(id)
  const [deal, setDeal] = useState(0)
  const forms = useRef<HTMLDivElement>(null)

  useEffect(() => saveSchool(school), [school])

  const look = useCallback((tall: boolean) => check(letter, school, date, tall), [letter, school, date])
  useEffect(() => {
    const box = forms.current!, now = box.querySelector<HTMLElement>('.on')
    if (now) box.scrollLeft = now.offsetLeft - (box.clientWidth - now.offsetWidth) / 2
  }, [id])

  const edit = (fn: (l: Letter) => void) => setDrafts(d => { const l = structuredClone(d[id] ?? template(id)); fn(l); return { ...d, [id]: l } })
  const put = (p: string, v: string) => {
    if (p === 'date') return setDate(v)
    if (p.startsWith('school.')) {
      setSchool(s => (p === 'school.name' ? renameSchool(s, v) : { ...s, [p.slice(7)]: v }))
      return setSay('학교 정보는 다른 도구와 다음 가정통신문에도 들어가요.')
    }
    edit(l => {
      if (p.startsWith('heads.')) l.heads ??= {}
      const ks = p.split('.'), last = ks.pop()!
      const o = ks.reduce<Record<string, unknown>>((x, k) => x[k] as Record<string, unknown>, l as unknown as Record<string, unknown>)
      o[last] = v
    })
  }

  const many = (k: string) => (k === 'tips' ? 'tips' : 'body')
  const lists: Lists = { get: k => items(letter[many(k)] ?? ''), edit: (k, fn) => edit(l => { const a = items(l[many(k)] ?? ''); fn(a); l[many(k)] = join(a) }) }
  const addAndGo = (fn: (l: Letter) => void, p: string) => { flushSync(() => edit(fn)); goTo(p) }
  const addRow = () => addAndGo(l => l.rows.push({ label: '', value: '' }), `rows.${letter.rows.length}.label`)
  const addPlan = () => addAndGo(l => { (l.plan ??= []).push({ time: '', what: '', where: '' }) }, `plan.${letter.plan?.length ?? 0}.time`)
  const pastePlan = (i: number, text: string) => {
    const got = text.trim().split(/\r?\n/).filter(s => s.trim()).map(s => { const [time, what = '', where = ''] = s.split('\t').map(x => x.trim()); return { time, what, where } })
    edit(l => l.plan!.splice(i, got.length, ...got))
    ;(document.activeElement as HTMLElement | null)?.blur()
    setSay(`붙여넣은 ${got.length}줄을 일정표에 넣었어요.`)
  }
  const pasteRows = (i: number, text: string) => {
    const got: Row[] = text.trim().split(/\r?\n/).filter(s => s.trim()).map(s => { const [label, ...rest] = s.split('\t'); return { label: label.trim(), value: rest.join(' ').trim() } })
    edit(l => l.rows.splice(i, got.length, ...got))
    ;(document.activeElement as HTMLElement | null)?.blur()
    setSay(`붙여넣은 ${got.length}줄을 표에 넣었어요.`)
  }

  const attach = () => {
    const from = document.querySelector('.bx-tray .bx-crop')?.getBoundingClientRect()
    const due = new Date(); due.setDate(due.getDate() + 14)
    while (due.getDay() % 6 === 0) due.setDate(due.getDate() + 1)
    flushSync(() => edit(l => {
      if (!l.reply.title) l.reply = { enabled: true, title: '회신서', question: '참가에', options: ['동의합니다', '동의하지 않습니다'], fields: [], due: fmt(iso(due)) }
      l.reply.enabled = true
    }))
    const el = document.querySelector<HTMLElement>('.bx-sheet .bx-slip')
    if (from && el) fly(from, el.innerHTML, el.offsetWidth, el.getBoundingClientRect())
    setSay('회신서를 붙였어요.')
  }
  const tear = () => {
    const el = document.querySelector<HTMLElement>('.bx-sheet .bx-slip')!
    const from = el.getBoundingClientRect(), html = el.innerHTML, w = el.offsetWidth
    flushSync(() => edit(l => { l.reply.enabled = false; l.reply.title ||= '회신서' }))
    fly(from, html, w, document.querySelector('.bx-tray .bx-crop')?.getBoundingClientRect())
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

  const tools = (paper: Paper): Tools => ({
    slot: (p, v, ask) => { const m = p.match(/^(rows|plan)\.(\d+)\.(?:label|time)$/); return paper.slot(p, v, ask, m ? s => (m[1] === 'rows' ? pasteRows : pastePlan)(+m[2], s) : undefined) },
    logo: school.logo ? <Chip className="off" onClick={() => setSchool(s => ({ ...s, logo: null }))}>마크 빼기</Chip>
      : <label className="bx-chip">+ 학교 마크<input type="file" accept="image/*" onChange={e => pickLogo(e.currentTarget)} /></label>,
    hi: () => setGreeting(g => !g),
    row: addRow,
    rowX: i => { const was = letter.rows[i]; edit(l => l.rows.splice(i, 1)); setSay({ text: `‘${was.label || '빈 줄'}’ 줄을 뺐어요.`, undo: () => edit(l => l.rows.splice(i, 0, was)) }) },
    plan: addPlan,
    planX: i => { const was = letter.plan![i]; edit(l => l.plan!.splice(i, 1)); setSay({ text: `‘${was.what || '빈 줄'}’ 줄을 뺐어요.`, undo: () => edit(l => (l.plan ??= []).splice(i, 0, was)) }) },
    planOff: () => { const was = letter.plan; edit(l => { l.plan = [] }); setSay({ text: '일정표를 뺐어요.', undo: () => edit(l => { l.plan = was }) }) },
    tip: () => paper.add('tips'), tipX: i => paper.drop('tips', i),
    opt: () => addAndGo(l => l.reply.options.push(''), `reply.options.${letter.reply.options.length}`),
    optX: i => edit(l => l.reply.options.splice(i, 1)),
    field: () => addAndGo(l => l.reply.fields.push(''), `reply.fields.${letter.reply.fields.length}`),
    fieldX: i => edit(l => l.reply.fields.splice(i, 1)),
    tear, attach,
  })
  // 표의 마지막 칸에서 Enter: 새 줄
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    const k = (e.target as HTMLElement).dataset.k, add = k === `rows.${letter.rows.length - 1}.value` ? addRow : k === `plan.${(letter.plan?.length ?? 0) - 1}.where` ? addPlan : null
    if (add) { e.preventDefault(); e.stopPropagation(); add() }
  }

  const pick = (next: string) => {
    if (next === id) return
    setId(next); setDeal(n => n + 1)
    setSay(drafts[id] ? '쓰던 글은 그 틀에 그대로 남아 있어요.' : '')
  }

  const doc = { school, date, greeting }
  const formsCol = (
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
  )
  return (
    <Bench name="가정통신문" fileName={letter.title || '가정통신문'} check={look} put={put} lists={lists} say={say} setSay={setSay}
      exact page={`${id}${deal}`} deal={deal > 0} onKey={onKey} forms={formsCol}
      draw={paper => <Doc {...doc} letter={letter} on={paper && tools(paper)} />}
      tray={!letter.reply.enabled && letter.reply.title && (
            <div className="bx-tray">
              <div className="bx-crop" inert><div className="bx-mini"><div style={S.doc}><Slip principal={school.principal} reply={letter.reply} /></div></div></div>
              <button onClick={attach}>떼어 둔 회신서 다시 붙이기</button>
            </div>
      )} />
  )
}
