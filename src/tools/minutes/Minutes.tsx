import { Fragment, useCallback, useState, type ReactNode } from 'react'
import { Bench, Chip, X, type Paper, type Say } from '../../components/Bench'
import { Approve, Cols, G } from '../../components/official'
import { items, listsOf } from '../../lib/paper'
import { peekSaved, useSaved } from '../../lib/saved'
import { useSchoolName } from '../../lib/school'
import { fmt, iso } from '../fieldTrip/days'
import { day } from '../newsletter/templates'
import { check, type MinutesForm } from './check'

const BOXES = '담당\n부장\n교감\n교장'
const sample = (): MinutesForm => ({
  title: '4학년 학년 협의회', date: `${fmt(iso(new Date()))} 15:00~16:00`, place: '4학년 연구실', people: '4학년 담임 5명, 교무부장',
  agenda: '현장체험학습 사후 지도\n2학기 평가 일정', talk: '체험학습 소감문은 국어 시간에 함께 쓰기로 함\n평가 일정은 한 주에 몰리지 않게 나누자는 의견이 많았음',
  decide: `소감문 제출: ${day(1, 5)}까지\n수행평가 계획 공유: ${day(2, 3)}까지`, writer: '',
  appr: BOXES, names: peekSaved('minutes/f') ? '' : '김가나\n이다라\n박마바\n최사아\n정자차\n한카타', // 전부터 쓰던 글에는 예시 이름을 넣지 않는다
})

function Doc({ f, school, on, drop }: { f: MinutesForm; school: string; on?: Paper; drop?: (k: 'appr' | 'names') => void }) {
  const t = (p: string, v: string, ask: string) => on?.slot(p, v, ask) ?? v
  const list = (k: 'agenda' | 'talk' | 'decide', ask: string) => {
    const a = items(f[k]), rows = on ? (a.length ? a : ['']) : a.filter(Boolean)
    return <>
      {rows.map((l, i) => <div key={i} className="bx-field" style={G.in}>{i + 1}. {t(`${k}.${i}`, on ? l : l.trim(), ask)}{on && rows.length > 1 && <X what={l} onClick={() => on.drop(k, i)} />}</div>)}
      {on && <Chip className="more" onClick={() => on.add(k)}>+ 줄</Chip>}
    </>
  }
  const th = { ...G.head, ...G.roomy, borderStyle: 'solid', borderWidth: '1px' }, td = { ...G.td, ...G.roomy }
  const row = (name: string, cell: ReactNode, high?: string) => <tr><th style={th}>{name}</th><td colSpan={3} style={high ? { ...td, height: high, verticalAlign: 'top' } : td}>{cell}</td></tr>
  const appr = items(f.appr), all = items(f.names), names = on ? all : all.filter(Boolean), half = Math.ceil(names.length / 2)
  const who = (i: number) => i < names.length
    ? <><td style={G.mid}>{i + 1}</td><td style={G.mid}>{t(`names.${i}`, names[i], '이름')}{on && <X what={names[i]} onClick={() => on.drop('names', i)} />}</td><td style={{ ...G.mid, height: '34px' }} /></>
    : <><td style={G.mid} /><td style={G.mid} /><td style={G.mid} /></>
  return (
    <div style={G.doc}>
      <div style={G.title}>{on ? t('title', f.title, '회의 이름') : f.title || '협의회'} 협의록</div>
      {appr.length > 0 && <Approve names={appr.map((n, i) => ({ key: String(i), name: t(`appr.${i}`, n, '직책') }))} off={drop && <Chip onClick={() => drop('appr')}>결재란 빼기</Chip>} />}
      <table className="bx-pairs" style={{ ...G.table, margin: '12px 0 0' }}><Cols w={[96, 0, 80, 194]} /><tbody>
        <tr><th style={th}>일시</th><td style={{ ...td, textAlign: 'center' }}>{t('date', f.date, '일시')}</td><th style={th}>장소</th><td style={{ ...td, textAlign: 'center' }}>{t('place', f.place, '장소')}</td></tr>
        {row('참석자', t('people', f.people, '참석자'))}
        {row('안건', list('agenda', '안건'))}
        {row('협의 내용', list('talk', '협의 내용'), '200px')}
        {row('결정 사항', list('decide', '결정 사항'), '100px')}
      </tbody></table>
      {names.length > 0 && <>
        <p className="bx-rel" style={{ margin: '16px 0 0', fontSize: '16px', fontWeight: 700 }}>※ 참석자 확인{on && drop && <span className="bx-two"><Chip onClick={() => on.add('names')}>+ 이름</Chip><Chip onClick={() => drop('names')}>서명표 빼기</Chip></span>}</p>
        <table className="bx-grid bx-sign" style={{ ...G.table, margin: '4px 0 0' }}><Cols w={[48, 0, 106, 48, 0, 106]} /><tbody>
          <tr>{[0, 1].map(n => <Fragment key={n}><th style={G.head}>순</th><th style={G.head}>성명</th><th style={G.head}>서명</th></Fragment>)}</tr>
          {Array.from({ length: half }, (_, i) => <tr key={i}>{who(i)}{who(i + half)}</tr>)}
        </tbody></table>
      </>}
      {on && (!appr.length || !names.length) && <p className="bx-adds">{!appr.length && <Chip onClick={() => drop!('appr')}>+ 결재란</Chip>}{!names.length && <Chip onClick={() => on.add('names')}>+ 참석자 서명표</Chip>}</p>}
      <p style={{ margin: '14px 0 0', textAlign: 'right' }}>작성자: {on ? <span className="bx-maybe">{t('writer', f.writer, '이름')}</span> : f.writer || '　　　　'} (서명)</p>
      <p style={{ ...G.school, margin: '18px 0 0' }}>{t('school.name', school, '학교 이름')}</p>
    </div>
  )
}

export function Minutes() {
  const [f, setF] = useSaved('minutes/f', sample)
  const [school, setSchool] = useSchoolName()
  const [say, setSay] = useState<Say>('')
  const look = useCallback((tall: boolean) => check(f, school, tall), [f, school])
  // 통째로 빼고 넣기 (결재란은 뺀 자리에서 다시 넣는다)
  const drop = (k: 'appr' | 'names') => {
    const was = f[k]
    setF(o => ({ ...o, [k]: k === 'appr' && !was ? BOXES : '' }))
    if (was) setSay({ text: k === 'appr' ? '결재란을 뺐어요.' : '서명표를 뺐어요.', undo: () => setF(o => ({ ...o, [k]: was })) })
  }
  return (
    <Bench exact="official" name="협의록" fileName={`${f.title} 협의록`} check={look} say={say} setSay={setSay} lists={listsOf(f, setF)}
      put={(p, v) => { if (p === 'school.name') setSchool(v); else setF(o => ({ ...o, [p]: v })) }}
      draw={on => <Doc f={f} school={school} on={on} drop={on && drop} />} />
  )
}
