import { useEffect, useMemo, useRef, useState } from 'react'
import { SayLine, useExport, type Say } from '../../components/Rail'
import { Tip } from '../../components/Read'
import { Edit } from '../../job/Edit'
import { bd } from '../../lib/bd'
import { still } from '../../lib/paper'
import { loadRoster } from '../../lib/roster'
import { loadSchool, renameSchool, saveSchool } from '../../lib/school'
import { DAY_KO, daysBetween, fmt, fromIso, HOLIDAY_YEARS, HOLIDAYS, iso, parseOffDays } from './days'
import '../../ledger.css'
import '../../read.css'
import '../../board.css'

interface Form {
  school: string; grade: string; cls: string; no: string; name: string
  start: string; end: string
  kind: string; place: string; purpose: string
  guardian: string; relation: string; phone: string; companions: string
  plans: Record<string, string>
  review: string
  applyDate: string
}
interface Rules { maxDays: number; used: number; leadDays: number; offText: string }

const KINDS = ['가족 동반 여행', '친인척 방문', '견학 활동', '체험 활동', '기타']
const STORE_RULES = 'ssamtool.fieldtrip.rules.v1'
const RULES: Rules = { maxDays: 20, used: 0, leadDays: 3, offText: '' }

const plus = (s: string, days: number) => { const d = fromIso(s); d.setDate(d.getDate() + days); return iso(d) }
const today = () => iso(new Date())
const wed = () => { let d = plus(today(), 9); while (fromIso(d).getDay() !== 3) d = plus(d, 1); return d }
const short = (s: string) => fmt(s).replace(/^\d{4}\. /, '')

const sample = (): Form => {
  const start = wed()
  return {
    school: loadSchool().name, grade: '4', cls: '2', no: '7', name: '조서아', start, end: plus(start, 2),
    kind: '가족 동반 여행', place: '경상북도 경주시 일원',
    purpose: '불국사·석굴암과 국립경주박물관을 둘러보며 사회 시간에 배운 신라 문화를 직접 보고 느낀다.',
    guardian: '조○○', relation: '부', phone: '010-0000-0000', companions: '어머니, 동생',
    plans: { [start]: '경주로 이동, 첨성대 관람', [plus(start, 1)]: '불국사, 석굴암 답사', [plus(start, 2)]: '국립경주박물관 신라실 관람' }, review: '', applyDate: today(),
  }
}

function loadRules(): Rules {
  try { return { ...RULES, ...JSON.parse(localStorage.getItem(STORE_RULES) ?? '{}') } } catch { return RULES }
}

const cell = { border: '1px solid #555', padding: '5pt 8pt', verticalAlign: 'top' as const }
const head = { ...cell, background: '#f0f0f0', fontWeight: 700, textAlign: 'center' as const, width: '18%', verticalAlign: 'middle' as const }
const docStyle = { fontFamily: '"맑은 고딕", "Malgun Gothic", sans-serif', fontSize: '10.5pt', lineHeight: 1.6, color: '#111' }
const titleStyle = { fontSize: '19pt', fontWeight: 700, textAlign: 'center' as const, margin: '0 0 14pt', letterSpacing: '1pt' }
const table = { width: '100%', borderCollapse: 'collapse' as const }

export function FieldTrip() {
  // 보호자 연락처가 있어서 쓴 내용은 저장하지 않는다. 학교 이름과 규정만 기억한다
  const [f, setF] = useState<Form>(sample)
  const [isSample, setIsSample] = useState(true)
  const [rules, setRules] = useState<Rules>(loadRules)
  const [doc, setDoc] = useState<'apply' | 'report'>('apply')
  const [half, setHalf] = useState(false) // 첫날만 고른 상태
  const [mon, setMon] = useState(() => f.start.slice(0, 7))
  const [say, setSay] = useState<Say>('')
  const out = useRef<HTMLDivElement>(null), cal = useRef<HTMLDivElement>(null)
  const roster = useMemo(loadRoster, [])
  useEffect(() => { try { localStorage.setItem(STORE_RULES, JSON.stringify(rules)) } catch { /* 저장 못 해도 동작에는 문제 없음 */ } }, [rules])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF(p => ({ ...p, [k]: v })); setIsSample(false) }
  const rule = (p: Partial<Rules>) => setRules(r => ({ ...r, ...p }))
  const off = useMemo(() => parseOffDays(rules.offText), [rules.offText])
  const days = useMemo(() => daysBetween(f.start, f.end, off), [f.start, f.end, off])
  const schoolDays = days.filter(d => d.kind === 'school').length
  const left = rules.maxDays - rules.used - schoolDays
  const lead = f.start && f.applyDate ? Math.round((fromIso(f.start).getTime() - fromIso(f.applyDate).getTime()) / 86400000) : 0
  const late = !!f.start && lead < rules.leadDays
  const stu = `${f.grade}학년 ${f.cls}반 ${f.no}번`
  const period = days.length ? `${fmt(f.start)} ~ ${fmt(f.end)}` : ''
  const periodLine = days.length ? `${period}  (수업일 ${schoolDays}일${days.length > schoolDays ? `, 전체 ${days.length}일` : ''})` : ''
  const docName = doc === 'apply' ? '신청서' : '결과보고서'
  const { saveHwpx, copy } = useExport(out, `교외체험학습_${docName}_${f.name || '학생'}`, setSay)

  const blank = () => {
    const was = f, wasSample = isSample
    setF({ ...f, no: '', name: '', place: '', purpose: '', guardian: '', relation: '', phone: '', companions: '', plans: {}, review: '', applyDate: today() }); setIsSample(false)
    setSay({ text: '학교와 기간만 남기고 비웠어요.', undo: () => { setF(was); setIsSample(wasSample) } })
  }
  const pick = (d: string) => {
    if (half && d >= f.start) { set('end', d); setHalf(false) } else { setF(p => ({ ...p, start: d, end: d })); setIsSample(false); setHalf(true) }
  }
  const E = (k: Exclude<keyof Form, 'plans'>, ask: string, multi = false) => <Edit className="bx-e" value={f[k]} ask={ask} label={ask} multi={multi} onChange={v => set(k, v)} />
  const [yy, mm] = mon.split('-').map(Number), pad = new Date(yy, mm - 1, 1).getDay(), last = new Date(yy, mm, 0).getDate()
  const move = (n: number) => setMon(iso(new Date(yy, mm - 1 + n, 1)).slice(0, 7))
  const toCal = () => { setMon(f.start.slice(0, 7)); cal.current?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }) }
  const unknown = [f.start, f.end].some(d => d && !HOLIDAY_YEARS.includes(Number(d.slice(0, 4))))

  const Signature = ({ who }: { who: string }) => (
    <div style={{ marginTop: '14pt', textAlign: 'right' as const, lineHeight: 2.2 }}>
      <div>{f.applyDate ? fmt(f.applyDate).replace(/\(.\)$/, '') : '　'}</div>
      <div>{who}: {f.guardian || '　　　　'} (서명)</div>
    </div>
  )

  return (
    <>
    <div className="bench solo rd bd no-print">
      <section className={`book ${bd('ft')}`} data-paper>
        <div className="rd-segs">{(['apply', 'report'] as const).map(d => <button key={d} aria-pressed={doc === d} onClick={() => setDoc(d)}>{d === 'apply' ? '신청서' : '결과보고서'}</button>)}
          <button className="cp rd-r" onClick={blank}>비우고 새로 쓰기</button>
          {roster.length > 0 && <select className="cp" aria-label="우리 반에서 고르기" value="" onChange={e => { const x = roster[Number(e.target.value)]; if (x) { setF(p => ({ ...p, no: String(x.no), name: x.name })); setIsSample(false); setSay(`${x.name} 학생으로 바꿨어요.`) } }}>
            <option value="">우리 반에서 고르기</option>{roster.map((x, k) => <option key={k} value={k}>{x.no}. {x.name}</option>)}</select>}</div>
        <div className={bd('doc-h')}>교외체험학습 {docName}</div>
        <table className={bd('dt')}><tbody>
          <tr><th>학생</th><td colSpan={3}><span className={bd('inl')}>{E('grade', '학년')}학년 {E('cls', '반')}반 {E('no', '번호')}번 &nbsp;{E('name', '이름')}</span></td></tr>
          <tr><th>기간</th><td colSpan={3}><button className={bd('per')} onClick={toCal}>{period || '달력에서 고르기'} <b>수업일 {schoolDays}일</b></button></td></tr>
          <tr><th>형태</th><td colSpan={3} className={bd('opts')}>{KINDS.map(k => <button key={k} aria-pressed={f.kind === k} onClick={() => set('kind', k)}>{f.kind === k ? '■' : '□'} {k}</button>)}</td></tr>
          <tr><th>장소</th><td colSpan={3}>{E('place', '장소 쓰기')}</td></tr>
          {doc === 'apply' && <>
            <tr><th>목적</th><td colSpan={3}>{E('purpose', '목적 쓰기', true)}</td></tr>
            <tr><th>보호자</th><td><span className={bd('inl')}>{E('guardian', '이름')} <span style={{ whiteSpace: 'nowrap' }}>({E('relation', '관계')})</span></span></td><th>연락처</th><td>{E('phone', '연락처 쓰기')}</td></tr>
            <tr><th>동행자</th><td colSpan={3} className={bd('opt')}>{E('companions', '없으면 비워 두세요')}</td></tr></>}
        </tbody></table>
        <table className={bd('dt days')}><tbody>
          <tr><th>날짜</th><th>{doc === 'apply' ? '체험 내용' : '한 일'}</th></tr>
          {days.map(d => <tr key={d.date} className={d.kind === 'school' ? '' : bd('rest')}><td>{short(d.date)}</td><td><Edit className="bx-e" value={f.plans[d.date] ?? ''} ask={d.kind === 'school' ? (doc === 'apply' ? '이날 할 일 쓰기' : '이날 한 일 쓰기') : `${d.note}, 비워도 돼요`} label={`${short(d.date)} 내용`} onChange={v => set('plans', { ...f.plans, [d.date]: v })} /></td></tr>)}
        </tbody></table>
        {doc === 'report' && <table className={bd('dt')}><tbody>
          <tr><th>배우고<br />느낀 점</th><td className={bd('opt')}><Edit className={`bx-e ${bd('long')}`} value={f.review} ask="비워 두면 학생이 손으로 쓰는 칸이 돼요" label="배우고 느낀 점" multi onChange={v => set('review', v)} /></td></tr>
          <tr><th>사진</th><td className={bd('photo')}>인쇄한 뒤 체험 사진을 붙이세요</td></tr></tbody></table>}
        <p className={bd('sure')}>{doc === 'apply' ? '위와 같이 교외체험학습을 신청합니다. 체험학습 기간 동안 학생의 안전은 보호자가 책임지며, 다녀온 뒤 7일 안에 결과보고서를 내겠습니다.' : '위와 같이 교외체험학습 결과를 보고합니다.'}</p>
        <div className={bd('sgl')}><input type="date" aria-label={doc === 'apply' ? '신청한 날' : '보고한 날'} value={f.applyDate} onChange={e => set('applyDate', e.target.value)} /><br />보호자: {f.guardian || '　　　'} (서명)</div>
        <p className={bd('to')}><Edit className="bx-e" value={f.school} ask="학교 이름" label="학교 이름" onChange={v => { set('school', v); if (v) saveSchool(renameSchool(loadSchool(), v)) }} />장 귀하</p>
        {isSample && <p className="rd-foot"><span className="rd-sample">예시 내용이에요. 종이의 글자를 눌러 바꾸거나 "비우고 새로 쓰기"를 누르세요.</span></p>}
      </section>

      <aside className="bx-rail">
        <div className={`rd-who ${bd('cal')}`} ref={cal}>
          <div className={bd('cal-h')}><button aria-label="앞 달" onClick={() => move(-1)}>‹</button><h2>{yy}. {mm}.</h2><button aria-label="다음 달" onClick={() => move(1)}>›</button></div>
          <div className={bd('cal-g')}>{[...DAY_KO].map(d => <small key={d}>{d}</small>)}{Array.from({ length: pad }, (_, i) => <span key={i} />)}
            {Array.from({ length: last }, (_, i) => {
              const k = `${mon}-${String(i + 1).padStart(2, '0')}`, w = (pad + i) % 7, h = off[k] ?? HOLIDAYS[k]
              return <button key={k} className={bd(`${h || w === 0 ? 'hol' : w === 6 ? 'off' : ''}${k >= f.start && k <= f.end ? ' in' : ''}${k === f.start ? ' st' : ''}${k === f.end ? ' en' : ''}`)} data-tip={h ? `${h}|수업일에서 빠져요` : undefined} aria-label={`${mm}월 ${i + 1}일${h ? ` ${h}` : ''}`} aria-pressed={k >= f.start && k <= f.end} onClick={() => pick(k)}>{i + 1}</button>
            })}</div>
          <p>{half ? <b>끝나는 날을 누르세요. 하루면 그대로 두세요.</b> : `수업일 ${schoolDays}일${days.length > schoolDays ? `, 쉬는 날 ${days.length - schoolDays}일은 빼고 셌어요.` : '이에요.'}`}</p>
          {late && doc === 'apply' && <p className={bd('warn')}>신청일이 {lead > 0 ? `시작 ${lead}일 전이에요` : '시작한 뒤예요'}. 규정은 {rules.leadDays}일 전까지예요.</p>}
          {unknown && <p className={bd('warn')}>{HOLIDAY_YEARS.join('·')}년 밖의 공휴일은 몰라요. 아래 휴업일에 적어 주세요.</p>}
        </div>
        <div className={`rd-who ${bd('quota')}`}>
          <h2>{left < 0 ? `${-left}일 넘어요` : `${left}일 남아요`}</h2>
          <div className={bd('q20')}>{Array.from({ length: Math.min(80, Math.max(rules.maxDays, rules.used + schoolDays)) }, (_, i) =>
            <button key={i} className={bd(i < rules.used ? 'u' : i < rules.used + schoolDays ? (i >= rules.maxDays ? 'o' : 't') : '')} aria-label={`이미 쓴 날을 ${i + 1}일로`} onClick={() => rule({ used: i + 1 === rules.used ? i : i + 1 })} />)}</div>
          <p>이미 쓴 날 {rules.used}일, 이번 {schoolDays}일이에요. 칸을 누르면 이미 쓴 날수가 바뀌어요.</p>
          <div className={bd('rule')}>한 해 <input inputMode="numeric" aria-label="연간 허용 일수" value={rules.maxDays} onChange={e => rule({ maxDays: Math.min(80, Number(e.target.value.replace(/\D/g, ''))) })} />일까지, <input inputMode="numeric" aria-label="신청 기한" value={rules.leadDays} onChange={e => rule({ leadDays: Number(e.target.value.replace(/\D/g, '')) })} />일 전까지 신청
            <label>학교 휴업일<textarea rows={2} value={rules.offText} placeholder="2027-05-04 재량휴업일" onChange={e => rule({ offText: e.target.value })} /></label></div>
        </div>
        <div className="bx-out"><button className="main" onClick={() => print()}>인쇄 · PDF로 저장</button><button onClick={saveHwpx}>한글로 저장</button><button onClick={copy}>글 복사</button></div>
        <SayLine say={say} setSay={setSay} />
      </aside>
      <div className="bx-dock"><button className={`n${left >= 0 ? ' ok' : ''}`} onClick={toCal}>기간 고르기 ({schoolDays}일)</button><button className="main" onClick={() => print()}>인쇄 · PDF</button></div>
      <Tip />
    </div>

    <div className="bx-print" ref={out} aria-hidden="true">
    {doc === 'apply' ? (
        <div style={docStyle}>
          <div style={titleStyle}>교외체험학습 신청서</div>
          <table style={table}><tbody>
            <tr><th style={head}>학생</th><td style={cell}>{stu} &nbsp; 이름: {f.name}</td></tr>
            <tr><th style={head}>기간</th><td style={cell}>{periodLine || '　'}</td></tr>
            <tr><th style={head}>형태</th><td style={cell}>{KINDS.map(k => <span key={k} style={{ marginRight: '10pt', whiteSpace: 'nowrap' }}>{k === f.kind ? '■' : '□'} {k}</span>)}</td></tr>
            <tr><th style={head}>장소</th><td style={cell}>{f.place}</td></tr>
            <tr><th style={head}>목적</th><td style={{ ...cell, height: '40pt' }}>{f.purpose}</td></tr>
            <tr><th style={head}>보호자<br />(인솔자)</th><td style={cell}>이름: {f.guardian} &nbsp; (관계: {f.relation}) &nbsp; 연락처: {f.phone}</td></tr>
            <tr><th style={head}>동행자</th><td style={cell}>{f.companions || '　'}</td></tr>
          </tbody></table>
          <div style={{ fontWeight: 700, margin: '12pt 0 4pt' }}>일정별 계획</div>
          <table style={table}><tbody>
            <tr><th style={{ ...head, width: '28%' }}>날짜</th><th style={{ ...head, width: 'auto' }}>체험 내용</th></tr>
            {(days.length ? days : [{ date: '', kind: 'school', note: '' }]).map((d, i) => (
              <tr key={i}><td style={{ ...cell, textAlign: 'center' }}>{d.date ? fmt(d.date) : '　'}</td><td style={{ ...cell, height: '18pt' }}>{d.date ? f.plans[d.date] ?? '' : ''}</td></tr>
            ))}
          </tbody></table>
          <p style={{ margin: '12pt 0 0' }}>위와 같이 교외체험학습을 신청합니다. 체험학습 기간 동안 학생의 안전은 보호자가 책임지며, 다녀온 뒤 7일 안에 결과보고서를 내겠습니다.</p>
          <Signature who="보호자" />
          <div style={{ textAlign: 'center', fontSize: '14pt', fontWeight: 700, margin: '16pt 0 12pt', letterSpacing: '2pt' }}>{f.school}장 귀하</div>
          <table style={table}><tbody>
            <tr><th style={head}>담임 확인</th><td style={cell}>□ 승인 &nbsp; □ 불허 &nbsp;&nbsp; 담임: <span style={{ display: 'inline-block', minWidth: '80pt', borderBottom: '1px solid #555' }}>&nbsp;</span> (인)</td></tr>
          </tbody></table>
        </div>
      ) : (
        <div style={docStyle}>
          <div style={titleStyle}>교외체험학습 결과보고서</div>
          <table style={table}><tbody>
            <tr><th style={head}>학생</th><td style={cell}>{stu} &nbsp; 이름: {f.name}</td></tr>
            <tr><th style={head}>기간</th><td style={cell}>{periodLine || '　'}</td></tr>
            <tr><th style={head}>장소</th><td style={cell}>{f.place}</td></tr>
            <tr><th style={head}>형태</th><td style={cell}>{f.kind}</td></tr>
            <tr><th style={head}>날짜별로<br />한 일</th><td style={cell}>{days.filter(d => d.kind === 'school' || f.plans[d.date]).map(d => <div key={d.date}>{short(d.date)} {f.plans[d.date]}</div>)}</td></tr>
            <tr><th style={head}>배우고<br />느낀 점</th><td style={{ ...cell, height: '170pt', whiteSpace: 'pre-wrap' }}>{f.review}</td></tr>
            <tr><th style={head}>사진</th><td style={{ ...cell, height: '170pt', color: '#999', textAlign: 'center', verticalAlign: 'middle' }}>(체험 사진을 붙이세요)</td></tr>
          </tbody></table>
          <p style={{ margin: '12pt 0 0' }}>위와 같이 교외체험학습 결과를 보고합니다.</p>
          <Signature who="보호자" />
          <div style={{ textAlign: 'center', fontSize: '14pt', fontWeight: 700, margin: '16pt 0 12pt', letterSpacing: '2pt' }}>{f.school}장 귀하</div>
          <table style={table}><tbody>
            <tr><th style={head}>담임 확인</th><td style={cell}>출석 인정 일수: {schoolDays}일 &nbsp;&nbsp; 담임: <span style={{ display: 'inline-block', minWidth: '80pt', borderBottom: '1px solid #555' }}>&nbsp;</span> (인)</td></tr>
          </tbody></table>
        </div>
      )}
    </div>
    </>
  )
}
