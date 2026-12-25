import { Fragment, useCallback, useMemo, useState } from 'react'
import { Bench, Chip, X, type Paper, type Say } from '../../components/Bench'
import { Cols, Cover, G } from '../../components/official'
import { items, listsOf } from '../../lib/paper'
import { useSaved } from '../../lib/saved'
import { useSchoolName } from '../../lib/school'
import { parseFile } from '../../lib/table'
import { fmt, iso } from '../fieldTrip/days'
import { mark } from '../gongmunDraft/draft'
import { soon } from '../newsletter/templates'
import { check, type ReportForm } from './check'
import { surveyStats, type Stat } from './survey'

const sample = (): ReportForm => ({
  title: '4학년 현장체험학습 결과보고', period: `${fmt(iso(soon(-1, 5)))} 09:00~15:00`, target: '4학년 학생 112명, 인솔 교사 6명',
  did: '국립중앙과학관 상설 전시관 모둠별 탐구\n천체관 관람 및 과학 원리 체험\n사후 소감문 쓰기(국어 연계)',
  good: '교과서에서 배운 에너지·자석 단원을 직접 체험해 이해가 깊어짐\n모둠 활동으로 협력하는 태도가 길러짐',
  next: '이동 시간이 길어 체험 시간이 부족함 → 내년에는 가까운 장소도 검토',
  survey: '학년\t만족도\t다시 가고 싶은가요\n4\t매우 만족\t예\n4\t만족\t예\n4\t매우 만족\t예\n4\t보통\t아니요\n4\t만족\t예\n4\t매우 만족\t예',
})
interface Survey { open: boolean; setOpen: (b: boolean) => void; take: (s: string) => void; file: (f: File) => void; drop: () => void }

function Doc({ f, stats, school, on, sv }: { f: ReportForm; stats: Stat[]; school: string; on?: Paper; sv?: Survey }) {
  const t = (p: string, v: string, ask: string) => on?.slot(p, v, ask) ?? v
  const pad = G.a, head = G.h
  let n = 1
  const section = (k: 'did' | 'good' | 'next', name: string) => {
    const a = items(f[k]), rows = on ? a : a.filter(Boolean)
    if (!rows.length) return on && <p className="bx-adds"><Chip onClick={() => on.add(k)}>+ {name}</Chip></p>
    return <>
      <p className="bx-rel" style={head}>{n++}. {name}{on && <Chip className="right" onClick={() => on.add(k)}>+ 줄</Chip>}</p>
      {rows.map((l, i) => <div key={i} className="bx-field" style={pad}>{mark(i)}. {t(`${k}.${i}`, on ? l : l.trim(), name)}{on && <X what={l} onClick={() => on.drop(k, i)} />}</div>)}
    </>
  }
  const drop = sv?.open && (
    <div className="bx-paste">
      <textarea aria-label="설문 응답 붙여넣기" autoFocus value="" onChange={e => sv.take(e.target.value)} placeholder="구글 시트나 엑셀에서 문항이 있는 첫 줄까지 복사해 여기에 Ctrl+V" />
      <label className="bx-chip">엑셀·CSV 고르기<input type="file" accept=".xlsx,.xls,.csv" onChange={e => { const x = e.target.files?.[0]; e.target.value = ''; if (x) sv.file(x) }} /></label>
      <Chip onClick={() => sv.setOpen(false)}>닫기</Chip>
      <small>답이 2~8가지로 나뉘는 문항만 세고, 이름·번호·시간 열은 빼요.</small>
    </div>
  )
  return (
    <div style={G.doc}>
      <Cover title={on ? t('title', f.title, '제목을 쓰세요') : f.title || '결과보고서'} by={t('school.name', school, '학교 이름')} />
      <p style={head}>{n++}. 개요</p>
      <div style={pad}>가. 기간: {t('period', f.period, '기간')}</div>
      <div style={pad}>나. 대상: {t('target', f.target, '대상')}</div>
      {section('did', '운영 내용')}
      {stats.length > 0 && <>
        <p className="bx-rel" style={head}>{n++}. 설문 결과{sv && <span className="bx-two"><Chip onClick={() => sv.setOpen(true)}>설문 바꾸기</Chip><Chip onClick={sv.drop}>빼기</Chip></span>}</p>
        {drop}
        {stats.map((s, i) => <Fragment key={s.q}>
          <p style={{ ...pad, breakAfter: 'avoid', marginTop: i ? '10px' : 0 }}>{mark(i)}. {s.q} (응답 {s.total}명)</p>
          <table className="bx-grid" style={G.table}><Cols w={[86, ...s.answers.map(() => 0), 60]} /><tbody>
            <tr><th style={G.head}>구분</th>{s.answers.map(([a]) => <th key={a} style={G.head}>{a}</th>)}<th style={G.head}>계</th></tr>
            <tr><td style={G.mid}>인원(명)</td>{s.answers.map(([a, c]) => <td key={a} style={G.mid}>{c}</td>)}<td style={G.mid}>{s.total}</td></tr>
            <tr><td style={G.mid}>비율(%)</td>{s.answers.map(([a, c]) => <td key={a} style={G.mid}>{((c / s.total) * 100).toFixed(1)}</td>)}<td style={G.mid}>100</td></tr>
          </tbody></table>
        </Fragment>)}
      </>}
      {sv && !stats.length && (drop || <p className="bx-adds"><Chip onClick={() => sv.setOpen(true)}>+ 설문 결과</Chip></p>)}
      {section('good', '성과')}
      {section('next', '개선할 점')}
    </div>
  )
}

export function Report() {
  const [f, setF] = useSaved('report/f', sample)
  const [school, setSchool] = useSchoolName()
  const [say, setSay] = useState<Say>('')
  const [open, setOpen] = useState(false)
  const stats = useMemo(() => surveyStats(f.survey), [f.survey])
  const look = useCallback((tall: boolean) => check(f, school, tall), [f, school])
  const swap = (survey: string, text: string) => {
    const was = f.survey
    setF(o => ({ ...o, survey })); setOpen(false)
    setSay({ text, undo: () => setF(o => ({ ...o, survey: was })) })
  }
  const take = (s: string) => {
    if (!s.trim()) return
    const got = surveyStats(s)
    if (got.length) swap(s, `문항 ${got.length}개를 셌어요.`)
    else setSay('셀 수 있는 문항이 없어요. 문항이 적힌 첫 줄까지 복사했는지 봐 주세요.')
  }
  const file = async (x: File) => {
    try {
      const t = await parseFile(x, true)
      take([t.headers, ...t.rows].map(r => r.map(c => c.replace(/\s+/g, ' ')).join('\t')).join('\n'))
    } catch { setSay('파일을 읽지 못했어요. 엑셀이나 CSV 파일인지 봐 주세요.') }
  }
  const sv: Survey = { open, setOpen, take, file, drop: () => swap('', '설문 결과를 뺐어요.') }
  return (
    <Bench exact="official" name="결과보고서" fileName={f.title || '결과보고서'} check={look} say={say} setSay={setSay} lists={listsOf(f, setF)}
      put={(p, v) => { if (p === 'school.name') setSchool(v); else setF(o => ({ ...o, [p]: v })) }}
      draw={on => <Doc f={f} stats={stats} school={school} on={on} sv={on && sv} />} />
  )
}
