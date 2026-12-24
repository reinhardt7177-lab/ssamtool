import { useCallback, useState } from 'react'
import { Bench, Chip, X, type Paper, type Say } from '../../components/Bench'
import { S } from '../../components/docStyle'
import { items, listsOf } from '../../lib/paper'
import { useSaved } from '../../lib/saved'
import { useSchoolName } from '../../lib/school'
import { fmt, iso } from '../fieldTrip/days'
import { day } from '../newsletter/templates'
import { check, type MinutesForm } from './check'

const sample = (): MinutesForm => ({
  title: '4학년 학년 협의회', date: `${fmt(iso(new Date()))} 15:00~16:00`, place: '4학년 연구실', people: '4학년 담임 5명, 교무부장',
  agenda: '현장체험학습 사후 지도\n2학기 평가 일정', talk: '체험학습 소감문은 국어 시간에 함께 쓰기로 함\n평가 일정은 한 주에 몰리지 않게 나누자는 의견이 많았음',
  decide: `소감문 제출: ${day(1, 5)}까지\n수행평가 계획 공유: ${day(2, 3)}까지`, writer: '',
})

function Doc({ f, school, on }: { f: MinutesForm; school: string; on?: Paper }) {
  const t = (p: string, v: string, ask: string) => on?.slot(p, v, ask) ?? v
  const list = (k: 'agenda' | 'talk' | 'decide', ask: string) => {
    const a = items(f[k]), rows = on ? (a.length ? a : ['']) : a.filter(Boolean)
    return <>
      {rows.map((l, i) => <div key={i} className="bx-field">{i + 1}. {t(`${k}.${i}`, on ? l : l.trim(), ask)}{on && rows.length > 1 && <X what={l} onClick={() => on.drop(k, i)} />}</div>)}
      {on && <Chip className="more" onClick={() => on.add(k)}>+ 줄</Chip>}
    </>
  }
  const row = (name: string, cell: React.ReactNode, style = {}) => <tr><th style={{ ...S.head, width: '18%' }}>{name}</th><td style={{ ...S.cell, ...style }}>{cell}</td></tr>
  return (
    <div style={S.doc}>
      <div style={S.title}>{on ? t('title', f.title, '회의 이름') : f.title || '협의회'} 협의록</div>
      <table style={S.table}><tbody>
        {row('일시', t('date', f.date, '일시'))}
        {row('장소', t('place', f.place, '장소'))}
        {row('참석자', t('people', f.people, '참석자'))}
        {row('안건', list('agenda', '안건'))}
        {row('협의 내용', list('talk', '협의 내용'), { height: '120pt' })}
        {row('결정 사항', list('decide', '결정 사항'))}
      </tbody></table>
      <p style={S.right}>작성자: {on ? <span className="bx-maybe">{t('writer', f.writer, '이름')}</span> : f.writer || '　　　　'} (서명)</p>
      <p style={{ ...S.center, fontWeight: 700, fontSize: '13pt' }}>{t('school.name', school, '학교 이름')}</p>
    </div>
  )
}

export function Minutes() {
  const [f, setF] = useSaved('minutes/f', sample)
  const [school, setSchool] = useSchoolName()
  const [say, setSay] = useState<Say>('')
  const look = useCallback((tall: boolean) => check(f, school, tall), [f, school])
  return (
    <Bench name="협의록" fileName={`${f.title} 협의록`} check={look} say={say} setSay={setSay} lists={listsOf(f, setF)}
      put={(p, v) => { if (p === 'school.name') setSchool(v); else setF(o => ({ ...o, [p]: v })) }}
      draw={on => <Doc f={f} school={school} on={on} />} />
  )
}
