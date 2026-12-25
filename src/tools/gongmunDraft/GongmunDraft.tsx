import { useCallback, useState, type CSSProperties, type ReactNode } from 'react'
import { Bench, Chip, X, type Paper, type Say } from '../../components/Bench'
import { G } from '../../components/official'
import { items, listsOf } from '../../lib/paper'
import { useSaved } from '../../lib/saved'
import { day } from '../newsletter/templates'
import { attachName, check, tidy, type Gongmun } from './check'
import { draftText, mark } from './draft'

const sample = (): Gongmun => ({
  to: '내부결재', title: '4학년 현장체험학습 실시 계획', related: '○○초등학교-1234(2026. 12. 1.)',
  purpose: '4학년 교육과정과 연계한 현장체험학습을 다음과 같이 실시하고자 합니다.',
  items: `일시: ${day(3, 5)} 09:00~15:00\n장소: 국립중앙과학관(대전)\n대상: 4학년 학생 112명, 인솔 교사 6명\n소요 예산: 금1,680,000원(금일백육십팔만원)`,
  more: '', attach: '현장체험학습 운영 계획서\n안전 교육 자료',
})
const line: CSSProperties = { margin: 0 }, num: CSSProperties = G.in, sub: CSSProperties = G.a
const UNDER = '45px' // '붙임  ' 너비: 둘째 붙임이 첫째 번호 아래에 온다

// 쓰는 종이. 내보내는 글은 draftText로 만든다: 번호와 '끝.' 자리는 둘이 같아야 한다 (e2e에서 견준다)
function Sheet({ f, on }: { f: Gongmun; on: Paper }) {
  const related = items(f.related), its = items(f.items), more = items(f.more), attach = items(f.attach)
  let n = 1
  const row = (k: string, i: number, v: string, ask: string, head: string, tail: ReactNode = '', style = line, show = tidy) =>
    <p key={`${k}${i}`} className="bx-field" style={style}>{head}{on.slot(`${k}.${i}`, show(v), ask)}{tail}<X what={v} onClick={() => on.drop(k, i)} /></p>
  const end = <span>&nbsp; 끝.</span>
  return (
    <div style={G.doc} className="bx-gm">
      <p style={line}>수신&nbsp; {on.slot('to', f.to, '받는 곳')}</p>
      <p style={{ ...line, fontWeight: 700 }}>제목&nbsp; {on.slot('title', tidy(f.title), '제목을 쓰세요')}</p>
      <p style={line}>&nbsp;</p>
      {related.length === 1 && row('related', 0, related[0], '관련 문서', `${n++}. 관련: `, '', num)}
      {related.length > 1 && <><p style={line}>{n++}. 관련</p>{related.map((r, i) => row('related', i, r, '관련 문서', `${mark(i)}. `, '', sub))}</>}
      <p style={num}>{n++}. {on.slot('purpose', tidy(f.purpose), '목적 문장 (~하고자 합니다.)')}{!its.length && !more.length && !attach.length && end}</p>
      {its.map((t, i) => row('items', i, t, '항목 (일시: …)', `${mark(i)}. `, i === its.length - 1 && !more.length && !attach.length && end, sub))}
      {more.map((t, i) => row('more', i, t, '덧붙일 문장', `${n++}. `, i === more.length - 1 && !attach.length && end, num))}
      {attach.length > 0 && <p style={line}>&nbsp;</p>}
      {attach.map((t, i) => row('attach', i, t, '붙임 문서 이름', `${i ? '' : '붙임\u00a0 '}${attach.length > 1 ? `${i + 1}. ` : ''}`, ` 1부.${i === attach.length - 1 ? '\u00a0 끝.' : ''}`, i ? { ...line, paddingLeft: UNDER } : line, attachName))}
      <div className="bx-adds">
        <Chip onClick={() => on.add('related')}>+ 관련</Chip><Chip onClick={() => on.add('items')}>+ 항목</Chip><Chip onClick={() => on.add('more')}>+ 문장</Chip><Chip onClick={() => on.add('attach')}>+ 붙임</Chip>
      </div>
    </div>
  )
}

export function GongmunDraft() {
  const [f, setF] = useSaved('gongmun-draft/f', sample)
  const [say, setSay] = useState<Say>('')
  const full = (s: string) => items(s).map(x => tidy(x.trim())).filter(Boolean)
  const text = draftText({ to: f.to.trim(), title: f.title.trim(), related: full(f.related), purpose: f.purpose.trim(), items: full(f.items), more: full(f.more), attach: items(f.attach).map(x => attachName(x.trim())).filter(Boolean) })
  const look = useCallback((tall: boolean) => check(f, new Date(), tall), [f])
  return (
    <Bench exact="official" name="공문" fileName={f.title || '공문 초안'} check={look} say={say} setSay={setSay} copyText={text}
      lists={listsOf(f, setF)} put={(p, v) => setF(o => ({ ...o, [p]: v }))}
      draw={on => (on ? <Sheet f={f} on={on} /> : (
        <div style={G.doc}>{text.split('\n').map((l, i) => {
          const pad = l.match(/^ */)![0].length
          return <p key={i} style={{ ...(pad === 6 ? { ...line, paddingLeft: UNDER } : pad ? sub : /^\d+\. /.test(l) ? num : line), ...(l.startsWith('제목') && { fontWeight: 700 }) }}>{l.trim().replace(/ {2}/g, '\u00a0 ') || '\u00a0'}</p>
        })}</div>
      ))} />
  )
}
