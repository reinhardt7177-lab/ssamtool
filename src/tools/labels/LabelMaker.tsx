import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { PickFiles, SayLine, useDrop, type Say } from '../../components/Rail'
import { isTable, readTable, TABLES, usePasteAll } from '../../components/Read'
import { bd } from '../../lib/bd'
import { baseName } from '../../lib/files'
import { loadRoster, saveRoster } from '../../lib/roster'
import type { Table } from '../../lib/table'
import { addRow, fillLine, fitSize, readList } from './face'
import { margins, PAGE_H, PAGE_W, SHEETS, type Sheet } from './sheets'
import '../../ledger.css'
import '../../read.css'
import '../../board.css'

type Layout = 'text' | 'number' | 'band' | 'photo-left' | 'photo-top'
interface Line { text: string; size: number; bold: boolean }
interface Settings {
  sheetId: string; custom: Sheet; layout: Layout; lines: Line[]
  auto: boolean // 글자 크기를 칸에 맞춘다. 끄면 줄마다 정한 크기(pt)를 쓴다
  imageMode: 'none' | 'match' | 'common'; matchColumn: string
  border: boolean; font: string; align: 'center' | 'left'; copies: number; offsetX: number; offsetY: number
}
const OLD_LINES: Line[] = [{ text: '{학년}학년 {반}반 {번호}번', size: 12, bold: false }, { text: '{이름}', size: 26, bold: true }, { text: '', size: 10, bold: false }]
const DEFAULTS: Settings = {
  sheetId: 's10', custom: { id: 'custom', name: '직접 입력', cols: 2, rows: 5, w: 99.1, h: 57, hgap: 2.5, vgap: 0 },
  layout: 'text', lines: OLD_LINES, auto: true, imageMode: 'match', matchColumn: '이름',
  border: true, font: 'Malgun Gothic', align: 'center', copies: 1, offsetX: 0, offsetY: 0,
}
const FONTS = [['Malgun Gothic', '맑은 고딕'], ['NanumGothic', '나눔고딕 (설치된 경우)'], ['NanumSquare', '나눔스퀘어 (설치된 경우)'], ['Batang', '바탕'], ['Gulim', '굴림']]
const LOOKS: [Layout, string][] = [['text', '가운데'], ['number', '번호 크게'], ['band', '머리띠'], ['photo-left', '사진 왼쪽'], ['photo-top', '사진 위']]
const SAMPLE: Table = { headers: ['이름', '학년', '반', '번호'], rows: '김하늘 이도윤 박서연 최지호 정하은'.split(' ').map((n, i) => [n, '4', '2', String(i + 1)]) }
const STORE = 'ssamtool.labels.v1'

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (!s) return DEFAULTS
    if (s.auto !== undefined) return { ...DEFAULTS, ...s }
    // 예전 설정: 글자 크기를 손본 적이 없으면 자동 맞춤으로, 손봤으면 그 크기 그대로
    const same = JSON.stringify(s.lines) === JSON.stringify(OLD_LINES)
    return { ...DEFAULTS, ...s, auto: same, layout: same && s.layout === 'photo-left' ? 'text' : s.layout }
  } catch { return DEFAULTS }
}

// 라벨 한 칸 속. 화면과 인쇄가 같은 것을 쓴다. 크기는 모두 mm라서 칸이 바뀌면 글자도 따라 맞춰진다
function Face({ s, sheet, table, row, photo }: { s: Settings; sheet: Sheet; table: Table; row: string[]; photo: string | null }) {
  const { w, h } = sheet, L = s.layout, texts = s.lines.map(l => fillLine(l.text, table, row))
  const main = s.lines.findIndex(l => l.text.includes('{이름}')) >= 0 ? s.lines.findIndex(l => l.text.includes('{이름}')) : s.lines.findIndex(l => l.bold)
  const no = row[table.headers.indexOf('번호')] ?? '', pic = L.startsWith('photo')
  const room = L === 'photo-left' ? w - h * .75 - 9 : L === 'number' ? w * .62 : w * .88 // 글자가 쓸 수 있는 너비
  const style = (i: number) => {
    const l = s.lines[i], k = i === main ? { text: [.34, .2], number: [.29, .16], band: [.36, .2], 'photo-left': [.26, .2], 'photo-top': [.14, .2] }[L] : { text: [.13, .07], number: [.13, .07], band: [.17, .07], 'photo-left': [.12, .07], 'photo-top': [.075, .08] }[L]
    return { fontWeight: l.bold || (L === 'band' && i === 0) ? 700 : 400, fontSize: s.auto ? `${fitSize(texts[i], room, Math.min(k[0] * h, k[1] * w)).toFixed(2)}mm` : `${l.size}pt` }
  }
  const line = (i: number) => texts[i] && <div key={i} style={style(i)}>{texts[i]}</div>
  const rest = s.lines.map((_, i) => i).filter(i => !(L === 'band' && i === 0))
  return <>
    {L === 'band' && texts[0] && <div className="lab-band" style={{ height: `${h * .3}mm` }}>{line(0)}</div>}
    <div className={`lab-in look-${L}`} style={{ textAlign: L === 'number' ? 'left' : s.align }}>
      {L === 'number' && no && <div className="lab-no" style={{ fontSize: `${fitSize(no, w * .24, h * .62).toFixed(2)}mm` }}>{no}</div>}
      {pic && s.imageMode !== 'none' && <div className="lab-pic">{photo ? <img src={photo} alt="" /> : <span className="no-print">사진</span>}</div>}
      <div className="lab-txt" style={{ alignItems: L !== 'number' && s.align === 'center' ? 'center' : 'flex-start' }}>{rest.map(line)}</div>
    </div></>
}

export function LabelMaker() {
  const [s, setS] = useState<Settings>(loadSettings)
  const [table, setTable] = useState<Table>(SAMPLE)
  const [isSample, setIsSample] = useState(true)
  const [used, setUsed] = useState<number[]>([]) // 첫 장에서 이미 떼어 쓴 칸
  const [marking, setMarking] = useState(false)
  const [photos, setPhotos] = useState<Map<string, string>>(new Map())
  const [common, setCommon] = useState<string | null>(null)
  const [roster, setRoster] = useState(loadRoster)
  const [draft, setDraft] = useState('')
  const [just, setJust] = useState(-1)
  const [say, setSay] = useState<Say>('')
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null)
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(s)) } catch { /* 저장 못 해도 동작에는 문제 없음 */ } }, [s])
  useLayoutEffect(() => {
    const el = box.current!, ro = new ResizeObserver(() => el.style.setProperty('--z', String(el.clientWidth / (PAGE_W * 96 / 25.4))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS(p => ({ ...p, [k]: v }))
  const line = (i: number, p: Partial<Line>) => set('lines', s.lines.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const sheet = s.sheetId === 'custom' ? s.custom : SHEETS.find(x => x.id === s.sheetId) ?? SHEETS[2]
  const { left, top } = margins(sheet), plate = !!sheet.nameplate
  const per = Math.max(1, Math.floor(sheet.cols) * Math.floor(sheet.rows) || 1) // 칸 수를 지우는 동안(0)에도 쪽 나누기가 끝나게
  const nameAt = Math.max(0, table.headers.indexOf('이름'))

  // 칸 차례: 쓴 칸은 건너뛰고, 사람마다 정한 장수만큼. 명패는 한 사람이 위아래 두 칸
  const { pages, sheetsN } = useMemo(() => {
    const seq = table.rows.flatMap((_, r) => Array.from({ length: Math.max(1, s.copies) * (plate ? 2 : 1) }, () => r))
    const out: ({ r: number; k: number } | 'used' | 'next' | null)[][] = []
    let k = 0, asked = false, filled = 0
    do {
      const page = Array.from({ length: per }, (_, i) => {
        if (!plate && !out.length && used.includes(i)) return 'used' as const
        if (k < seq.length) { filled = out.length + 1; return { r: seq[k], k: k++ } }
        if (asked) return null
        asked = true
        return 'next' as const
      })
      out.push(page)
    } while (k < seq.length || !asked)
    return { pages: out, sheetsN: filled }
  }, [table, s.copies, plate, per, used])

  const matchAt = table.headers.indexOf(s.matchColumn)
  const photoOf = (row: string[]) => (s.imageMode === 'common' ? common : s.imageMode === 'match' && matchAt >= 0 ? photos.get(row[matchAt]?.trim()) ?? null : null)
  const matched = table.rows.filter(r => photos.has(r[matchAt]?.trim())).length

  const change = (t: Table, text: string) => {
    const was = { table, isSample }
    setTable(t); setIsSample(false); setJust(t.rows.length > was.table.rows.length ? t.rows.length - 1 : -1)
    setSay({ text, undo: () => { setTable(was.table); setIsSample(was.isSample) } })
  }
  const read = (t: string) => { const got = readList(t); if (got.rows.length) change(got, `${got.rows.length}명을 넣었어요. 쓸 수 있는 말: ${got.headers.map(h => `{${h}}`).join(' ')}`); else setSay('명단을 읽지 못했어요. 이름이 있는 표를 넣어 주세요.') }
  usePasteAll(t => (isTable(t) ? read(t) : false))
  const files = (fs: File[]) => {
    const pics = fs.filter(f => f.type.startsWith('image/'))
    if (!pics.length) return readTable(fs, read, setSay)
    setPhotos(p => { const n = new Map(p); pics.forEach(f => n.set(baseName(f.name).normalize('NFC').trim(), URL.createObjectURL(f))); return n })
    if (!s.layout.startsWith('photo')) set('layout', 'photo-left')
    if (s.imageMode === 'none') set('imageMode', 'match')
    setSay(`사진 ${pics.length}장을 넣었어요. 파일 이름이 학생 이름과 같으면 짝지어져요.`)
  }
  useDrop(files)
  const write = () => {
    const n = draft.trim()
    if (!n) return
    setDraft('')
    change(addRow(isSample ? { ...table, rows: [] } : table, n), isSample ? '예시를 지우고 첫 이름을 넣었어요.' : `${n} 라벨을 넣었어요.`)
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }))
  }
  const mine = () => change({ headers: ['번호', '이름'], rows: roster.map(x => [String(x.no), x.name]) }, `우리 반 ${roster.length}명을 넣었어요. 학년과 반은 "이름 위에 쓸 말"에 직접 쓰세요.`)
  const keep = () => { const n = table.headers.indexOf('번호'), list = table.rows.filter(r => r[nameAt]).map((r, k) => ({ no: Number(r[n]) || k + 1, name: r[nameAt] })), was = roster; saveRoster(list); setRoster(list); setSay({ text: '우리 반 명단으로 저장했어요. 다른 도구에서도 나와요.', undo: () => { if (was.length) saveRoster(was); else localStorage.removeItem('ssamtool.roster.v1'); setRoster(was) } }) }

  const pos = (i: number) => ({ left: `${left + (i % sheet.cols) * (sheet.w + sheet.hgap)}mm`, top: `${top + Math.floor(i / sheet.cols) * (sheet.h + sheet.vgap)}mm`, width: `${sheet.w}mm`, height: `${sheet.h}mm` })
  const mark = (i: number) => setUsed(u => (u.includes(i) ? u.filter(x => x !== i) : [...u, i]))
  const ex = table.rows[0] ?? table.headers.map(h => (h === '번호' ? '1' : h))
  const num = (v: string) => Number(v.replace(/[^\d.-]/g, '')) || 0
  const usedN = used.filter(i => i < per).length
  const [size, use] = sheet.id === 'custom' ? [`${sheet.w} × ${sheet.h}mm`, ''] : [sheet.name.match(/\(([^)]*)\)/)?.[1] ?? '', sheet.name.split('· ')[1] ?? '']

  return (
    <>
      <div className={`bench solo rd bd ${bd('label-maker')}`}>
        <section className={bd('lb')}>
          <div className={`${bd('lb-sh')} scroll-x no-print`} role="group" aria-label="라벨지 규격">
            {[...SHEETS, s.custom].map(x => {
              const q = margins(x), k = 65 / PAGE_W
              return <button key={x.id} aria-pressed={x.id === sheet.id} title={x.name} onClick={() => { setS(p => ({ ...p, sheetId: x.id })); setUsed([]); setMarking(false) }}><span>{Array.from({ length: Math.min(80, Math.max(0, Math.floor(x.rows) * Math.floor(x.cols) || 0)) }, (_, i) => <i key={i} style={{ left: (q.left + (i % x.cols) * (x.w + x.hgap)) * k, top: (q.top + Math.floor(i / x.cols) * (x.h + x.vgap)) * k, width: Math.max(2, x.w * k - 1), height: Math.max(2, x.h * k - 1) }} />)}</span>{x.id === 'custom' ? '직접 입력' : x.nameplate ? '명패' : `${x.rows * x.cols}칸`}</button>
            })}
          </div>
          {sheet.id === 'custom' && <div className={`${bd('size')} no-print`}>{([['cols', '가로 칸'], ['rows', '세로 칸'], ['w', '너비 mm'], ['h', '높이 mm'], ['hgap', '가로 사이'], ['vgap', '세로 사이']] as const).map(([k, n]) => <label key={k}>{n}<input type="number" min="0" step={k === 'cols' || k === 'rows' ? 1 : .1} value={s.custom[k]} onChange={e => set('custom', { ...s.custom, [k]: Math.min(k === 'cols' || k === 'rows' ? 20 : 297, Math.max(0, k === 'cols' || k === 'rows' ? Math.floor(Number(e.target.value)) : Number(e.target.value))) })} /></label>)}</div>}
          <div className={`${bd('lb-bar')} no-print`}><b>{marking ? '이미 떼어 쓴 칸을 누르세요.' : `${size}${use ? `, ${use}` : ''}. ${table.rows.length}명, A4 ${sheetsN}장`}</b>
            {!plate && <button className="cp" aria-pressed={marking} onClick={() => setMarking(m => !m)}>{marking ? '표시 끝내기' : usedN ? `쓴 칸 ${usedN}개` : '쓰던 라벨지예요'}</button>}
            {table.rows.length > 0 && <button className="cp" onClick={() => change({ ...table, rows: [] }, '이름을 모두 비웠어요.')}>비우기</button>}
            <PickFiles className="cp dash" accept={TABLES} multiple={false} onFiles={files}>엑셀 명단 넣기</PickFiles></div>
          <div className={`${bd('lb-a4')} lab-pages`} ref={box} style={{ '--dx': `${s.offsetX}mm`, '--dy': `${s.offsetY}mm` } as React.CSSProperties}>
            {pages.map((page, g) => (
              <div key={g} className={`lab-page${page.some(c => c && typeof c === 'object') ? '' : ' no-print'}`} style={{ width: `${PAGE_W}mm`, height: `${PAGE_H}mm`, fontFamily: `"${s.font}", "Malgun Gothic", sans-serif` }}>
                {page.map((c, i) => {
                  const hit = marking && g === 0 && !plate && <button className={`${bd('hit')} no-print`} aria-label={`${i + 1}번째 칸 ${c === 'used' ? '되돌리기' : '쓴 칸으로'}`} onClick={() => mark(i)}>{c === 'used' ? '되돌리기' : ''}</button>
                  if (c && typeof c === 'object') {
                    const row = table.rows[c.r], n = row[nameAt] || `${c.r + 1}번째`
                    return <div key={i} data-on className={`lab-cell${s.border ? ' bordered' : ''}${plate && i < sheet.cols ? ' flip' : ''}${just === c.r ? ` ${bd('just')}` : ''}`} style={pos(i)}><Face s={s} sheet={sheet} table={table} row={row} photo={photoOf(row)} />{hit || <button className="lab-x no-print" aria-label={`${n} 빼기`} onClick={() => change({ ...table, rows: table.rows.filter((_, k) => k !== c.r) }, `${n} 라벨을 뺐어요.`)}>×</button>}</div>
                  }
                  return <div key={i} className={`lab-cell no-print ${c === 'used' ? 'used' : 'empty'}`} style={pos(i)}>{hit || (c === 'next' && <input ref={input} value={draft} placeholder="이름 쓰기" aria-label="새 이름" onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) write() }} onBlur={write} />)}</div>
                })}
              </div>
            ))}
          </div>
        </section>

        <aside className="bx-rail no-print">
          <div className={`rd-who ${bd('one')}`}>
            <h2>한 장 크게 보기</h2>
            <div className={bd('big1')}><Zoom w={sheet.w} h={sheet.h}><div className="lab-cell" style={{ position: 'relative', width: `${sheet.w}mm`, height: `${sheet.h}mm`, fontFamily: `"${s.font}", "Malgun Gothic", sans-serif` }}><Face s={s} sheet={sheet} table={table} row={ex} photo={photoOf(ex)} /></div></Zoom></div>
            <div className={bd('looks')}>{LOOKS.map(([k, n]) => <button key={k} aria-pressed={s.layout === k} onClick={() => set('layout', k)}>{n}</button>)}</div>
            <label>{s.layout === 'band' ? '머리띠에 쓸 말' : '이름 위에 쓸 말'}<input value={s.lines[0].text} onChange={e => line(0, { text: e.target.value })} /></label>
            <p>{table.headers.map(h => `{${h}}`).join(' ')}는 사람마다 바뀌어요. 지우고 "사물함"처럼 써도 돼요.</p>
            {s.layout.startsWith('photo') && <div className={bd('pics')}>
              <label>사진<select value={s.imageMode} onChange={e => set('imageMode', e.target.value as Settings['imageMode'])}><option value="match">사람마다 다른 사진</option><option value="common">모두 같은 그림</option><option value="none">없음</option></select></label>
              {s.imageMode === 'match' && <><label>사진 파일 이름과 짝지을 열<select value={s.matchColumn} onChange={e => set('matchColumn', e.target.value)}>{[...new Set([s.matchColumn, ...table.headers])].map(h => <option key={h}>{h}</option>)}</select></label>
                <div className={bd('two')}><PickFiles accept="image/*" onFiles={files}>사진 여러 장 넣기</PickFiles>{photos.size > 0 && <button onClick={() => setPhotos(new Map())}>사진 비우기</button>}</div><p>사진 {photos.size}장, 짝지은 사람 {matched}/{table.rows.length}명. 파일 이름을 "김하늘.jpg"처럼 지으세요.</p></>}
              {s.imageMode === 'common' && <div className={bd('two')}><PickFiles accept="image/*" multiple={false} onFiles={f => setCommon(URL.createObjectURL(f[0]))}>{common ? '그림 바꾸기' : '로고, 아이콘 넣기'}</PickFiles></div>}</div>}
            <details className={bd('more')}><summary>더 꾸미기</summary>
              <label>글꼴<select value={s.font} onChange={e => set('font', e.target.value)}>{FONTS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
              <label>가운데 줄<input value={s.lines[1].text} onChange={e => line(1, { text: e.target.value })} /></label>
              <label>이름 아래 줄<input value={s.lines[2]?.text ?? ''} placeholder="비워 두면 나오지 않아요" onChange={e => line(2, { text: e.target.value })} /></label>
              <label className={bd('chk')}><input type="checkbox" checked={s.align === 'left'} onChange={e => set('align', e.target.checked ? 'left' : 'center')} />왼쪽으로 맞추기</label>
              <label className={bd('chk')}><input type="checkbox" checked={s.border} onChange={e => set('border', e.target.checked)} />자르는 선 인쇄 (일반 종이에 뽑을 때)</label>
              <label className={bd('chk')}><input type="checkbox" checked={s.auto} onChange={e => set('auto', e.target.checked)} />글자 크기를 칸에 맞추기</label>
              {!s.auto && <div className={bd('pts')}>{s.lines.map((l, i) => <label key={i}>{i + 1}째 줄 pt<input type="number" min="5" max="120" value={l.size} onChange={e => line(i, { size: Number(e.target.value) })} /></label>)}</div>}
            </details>
            <details className={bd('more')}><summary>인쇄 맞추기{s.copies > 1 ? ` (${s.copies}장씩)` : ''}</summary>
              <div className={bd('pts')}><label>한 명에 몇 장<input type="number" min="1" max="50" value={s.copies} onChange={e => set('copies', Math.min(50, Math.max(1, num(e.target.value))))} /></label><label>오른쪽으로 mm<input type="number" step=".5" value={s.offsetX} onChange={e => set('offsetX', num(e.target.value))} /></label><label>아래로 mm<input type="number" step=".5" value={s.offsetY} onChange={e => set('offsetY', num(e.target.value))} /></label></div>
              <p>먼저 일반 종이에 뽑아 라벨지와 겹쳐 보세요. 어긋난 만큼 숫자를 넣으면 돼요.</p></details>
          </div>
          <div className="bx-out"><button className="main" disabled={!table.rows.length} onClick={() => print()}>인쇄 · PDF로 저장</button><button disabled={!roster.length} title={roster.length ? undefined : '회신서 취합에서 우리 반 명단을 넣으면 나와요'} onClick={mine}>우리 반 {roster.length ? `${roster.length}명` : '명단'}</button><button disabled={isSample || !table.rows.length} onClick={keep}>우리 반으로 저장</button></div>
          <p className={bd('hint')}>인쇄 창에서 배율 100%, 여백 없음으로 뽑으세요.{isSample && ' 지금은 예시 이름이에요.'}</p>
          <SayLine say={say} setSay={setSay} />
        </aside>
        <div className="bx-dock no-print">{roster.length > 0 && <button onClick={mine}>우리 반 {roster.length}명</button>}<button className="main" disabled={!table.rows.length} onClick={() => print()}>인쇄 · PDF</button></div>
      </div>
    </>
  )
}

// 실제 크기(mm)로 그린 라벨을 칸 너비에 맞춰 보여 준다
function Zoom({ w, h, children }: { w: number; h: number; children: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = el.current!, fit = () => { (box.firstElementChild as HTMLElement).style.zoom = String(Math.min(box.clientWidth / Math.max(1, w), 260 / Math.max(1, h)) / (96 / 25.4)) }
    const ro = new ResizeObserver(fit)
    ro.observe(box); fit()
    return () => ro.disconnect()
  }, [w, h])
  return <div ref={el} className={bd('zoom')}>{children}</div>
}
