// 업무 종류와 그 업무에 필요한 서류. 서류 글은 여기서 고친다.
// 서류는 c(칸 만드는 도구)를 받아 그리는 함수라서, 어떤 값이 어느 서류에 들어가는지도 이 함수에서 알아낸다.
import type { ReactNode } from 'react'
import { S } from '../components/docStyle'
import { TAX_NAME, type Tax } from '../tools/allowance/calc'
import { moneyText, won } from '../tools/pumui/items'
import { BLANK, FIELDS, fee, itemDone, schoolYear, sumOf, whenText, type Job, type JobItem, type KindId } from './model'

export interface C {
  get: (k: string) => string
  items: JobItem[]
  f: (k: string, ask?: string) => ReactNode          // 고칠 수 있는 칸
  long: (k: string, ask: string) => ReactNode        // 여러 줄 칸
  pick: (slip: SlipId) => ReactNode                  // 누르면 고르는 쪽지가 뜨는 칸
  calc: (text: string, deps: string[]) => ReactNode  // 계산해서 들어가는 값
  j: (k: string, a: string, b: string) => string     // 받침에 맞는 조사
  table: (checkOnly?: boolean) => ReactNode          // 품목 표
  people: () => ReactNode                            // 명단·서명 표
}
export type SlipId = 'when' | 'due' | 'got' | 'tax'
export const SLIPS: Record<SlipId, string[]> = { when: ['date', 'from', 'to'], due: ['due'], got: ['got'], tax: ['tax'] }

export interface Doc { id: string; name: string; sign?: boolean; body: (c: C) => ReactNode }
export interface Kind {
  id: KindId; name: string; color: string; ink: string
  head: (get: (k: string) => string) => string
  fresh: () => Pick<Job, 'v' | 'items'>
  docs: Doc[]
}

const P = ({ i = 0, a, b, children }: { i?: number; a?: 'right' | 'center'; b?: boolean; children: ReactNode }) =>
  <p style={{ margin: '0 0 6pt', paddingLeft: i ? `${i * 13}pt` : undefined, textAlign: a, fontWeight: b ? 700 : undefined }}>{children}</p>
const Gap = () => <p style={{ margin: 0 }}>&nbsp;</p>
const Th = ({ children, w }: { children: ReactNode; w?: string }) => <th style={{ ...S.head, width: w }}>{children}</th>
const Td = ({ children, r }: { children: ReactNode; r?: boolean }) => <td style={{ ...S.cell, ...(r ? S.right : {}) }}>{children}</td>
const Title = ({ children }: { children: ReactNode }) => <p style={{ ...S.title, letterSpacing: 0 }}>{children}</p>
const Rows = ({ rows }: { rows: [string, ReactNode][] }) => <table style={S.table}><tbody>{rows.map(([h, v]) => <tr key={h}><Th w="22%">{h}</Th><Td>{v}</Td></tr>)}</tbody></table>

const year = (c: C) => c.calc(schoolYear(c.get('date')), ['date'])
const cash = (n: number) => (n ? moneyText(n) : '') // 아직 계산할 값이 없으면 "금0원" 대신 비워 둔다
const money = (c: C, checkOnly = false) => c.calc(cash(sumOf(checkOnly ? c.items.filter(i => i.check) : c.items)), ['items'])
const tripName = (c: C) => <>{c.f('grade')}학년 {c.f('name')}</>
const plainName = (c: C) => c.f('name')
type Name = (c: C) => ReactNode

const buy = (name: Name, when = true): Doc => ({
  id: 'buy', name: '품의서', body: c => <>
    <Title>{name(c)} 품의</Title>
    <P>1. {name(c)}에 필요한 경비를 다음과 같이 집행하고자 합니다.</P>
    {when && <P i={1}>가. 사용일: {c.pick('when')}</P>}
    <P i={1}>{when ? '나' : '가'}. 소요 예산: {money(c)}</P>
    {c.table()}
    <P>붙임&nbsp; 견적서 1부.&nbsp; 끝.</P>
  </>,
})
const inspect = (name: Name): Doc => ({
  id: 'check', name: '검수조서', body: c => <>
    <Title>검 수 조 서</Title>
    <Rows rows={[['건명', <>{name(c)} 물품 구입</>], ['납품 업체', c.f('vendor')], ['검수일', c.pick('got')], ['금액', money(c, true)]]} />
    {c.table(true)}
    <P>위 물품을 검수한 결과 규격·수량·품질에 이상이 없음을 확인합니다.</P>
    <Gap />
    <P a="right">검수자: ______________ (인)</P>
    <P a="right">입회자: ______________ (인)</P>
    <P a="center" b>{c.f('school')}장 귀하</P>
  </>,
})
const report = (name: Name, facts: (c: C) => ReactNode[], ask: string): Doc => ({
  id: 'report', name: '결과보고서', body: c => <>
    <Title>{year(c)}학년도 {name(c)} 결과보고</Title>
    <P b>1. 개요</P>
    {facts(c).map((x, i) => <P key={i} i={1}>{'가나다라마바'[i]}. {x}</P>)}
    <P b>2. 운영 내용</P>{c.long('did', ask)}
    <P b>3. 성과</P>{c.long('good', ask)}
    <P b>4. 개선할 점</P>{c.long('next', ask)}
    <P a="center" b>{c.f('school')}</P>
  </>,
})

const trip: Kind = {
  id: 'trip', name: '현장체험학습', color: '#1e4bd7', ink: '#ffffff',
  head: get => `${get('grade') ? `${get('grade')}학년 ` : ''}${get('name') || '현장체험학습'}`,
  fresh: () => ({
    v: { name: '현장체험학습' },
    items: [{ ...BLANK, name: '전세버스 임차', spec: '45인승', unit: '대', check: false }, { ...BLANK, name: '구급약품', spec: '휴대용', unit: '세트' }],
  }),
  docs: [
    { id: 'plan', name: '운영 계획', body: c => <>
      <P>수신&nbsp; 내부결재</P>
      <P b>제목&nbsp; {year(c)}학년도 {tripName(c)} 실시 계획</P>
      <Gap />
      <P>1. {tripName(c)}{c.j('name', '을', '를')} 다음과 같이 실시하고자 합니다.</P>
      <P i={1}>가. 일시: {c.pick('when')}</P>
      <P i={1}>나. 장소: {c.f('place')}</P>
      <P i={1}>다. 대상: {c.f('grade')}학년 학생 {c.f('students')}명, 인솔 교사 {c.f('teachers')}명</P>
      <P i={1}>라. 소요 예산: {money(c)}</P>
      <P i={1}>마. 참가 동의서 회신 기한: {c.pick('due')}</P>
      <P>2. 출발 전 학생과 인솔 교사를 대상으로 안전교육을 실시합니다.</P>
      <Gap />
      <P>붙임&nbsp; 1. 소요 예산 내역 1부.</P>
      <P i={2}>2. 가정통신문 1부.&nbsp; 끝.</P>
    </> },
    { id: 'letter', name: '가정통신문', body: c => <>
      <P>{c.f('school')} 가정통신문</P>
      <Title>{tripName(c)} 안내</Title>
      <P>학부모님, 안녕하십니까? 교실에서 배운 내용을 직접 보고 체험하는 {c.f('name')}{c.j('name', '을', '를')} 아래와 같이 실시합니다. 안내를 읽고 참가 동의서를 보내 주시기 바랍니다.</P>
      <P a="center">- 아 래 -</P>
      <Rows rows={[['일시', c.pick('when')], ['장소', c.f('place')], ['대상', <>{c.f('grade')}학년 학생 {c.f('students')}명</>], ['교통편', c.f('ride')]]} />
      <P a="center" b>{c.f('principal')}</P>
      <p style={{ borderTop: '1.5pt dashed #555', margin: '18pt 0 10pt', textAlign: 'center', fontSize: '9pt', color: '#555' }}>자르는 선</p>
      <p style={{ ...S.title, fontSize: '15pt', letterSpacing: 0 }}>{c.f('name')} 참가 동의서</p>
      <P>{c.f('name')}에&nbsp;&nbsp; □ 참가합니다&nbsp;&nbsp; □ 참가하지 않습니다</P>
      <P a="right">(&nbsp;&nbsp;&nbsp;)반 (&nbsp;&nbsp;&nbsp;)번&nbsp; 학생 이름: ______________</P>
      <P a="right">보호자: ______________ (서명)</P>
      <P a="center">{c.pick('due')}까지 담임 선생님께 보내 주세요.</P>
    </> },
    buy(tripName), inspect(tripName),
    { id: 'sign', name: '안전교육 등록부', sign: true, body: c => <>
      <Title>인솔 교사 안전교육 등록부</Title>
      <Rows rows={[['교육 내용', <>{tripName(c)} 인솔 안전</>], ['체험 일시', c.pick('when')], ['체험 장소', c.f('place')]]} />
      {c.people()}
    </> },
    report(tripName, c => [<>일시: {c.pick('when')}</>, <>장소: {c.f('place')}</>, <>대상: {c.f('grade')}학년 학생 {c.f('students')}명, 인솔 교사 {c.f('teachers')}명</>, <>집행액: {money(c)}</>], '다녀와서 쓰는 칸'),
  ],
}

const feeText = (c: C) => c.calc(cash(fee(c.get).amount), ['hours', 'rate'])
const training: Kind = {
  id: 'training', name: '교직원 연수', color: '#ff8fb3', ink: '#000000',
  head: get => get('name') || '교직원 연수',
  fresh: () => ({ v: { target: '전 교직원', tax: 'other' }, items: [] }),
  docs: [
    { id: 'plan', name: '운영 계획', body: c => <>
      <P>수신&nbsp; 내부결재</P>
      <P b>제목&nbsp; {year(c)}학년도 {c.f('name', '연수 이름')} 운영 계획</P>
      <Gap />
      <P>1. {c.f('name', '연수 이름')}{c.j('name', '을', '를')} 다음과 같이 운영하고자 합니다.</P>
      <P i={1}>가. 일시: {c.pick('when')}</P>
      <P i={1}>나. 장소: {c.f('place')}</P>
      <P i={1}>다. 대상: {c.f('target')} {c.f('count')}명</P>
      <P i={1}>라. 강사: {c.f('lecturer')}</P>
      <P i={1}>마. 소요 예산: 강사 수당 {feeText(c)}&nbsp; 끝.</P>
    </> },
    { id: 'sign', name: '참석자 출석부', sign: true, body: c => <>
      <Title>참석자 출석부</Title>
      <Rows rows={[['연수', c.f('name', '연수 이름')], ['일시', c.pick('when')], ['장소', c.f('place')]]} />
      {c.people()}
    </> },
    { id: 'pay', name: '수당 지급 내역', body: c => {
      const t = fee(c.get), D = ['hours', 'rate', 'tax']
      return <>
        <Title>강사 수당 지급 내역</Title>
        <Rows rows={[['연수', c.f('name', '연수 이름')], ['일시', c.pick('when')], ['강사', c.f('lecturer')]]} />
        <table style={S.table}><tbody>
          <tr><Th>산출 내역</Th><Th>세금 구분</Th></tr>
          <tr><Td>{c.f('rate')}원 × {c.f('hours')}시간</Td><Td>{c.pick('tax')}</Td></tr>
        </tbody></table>
        <table style={S.table}><tbody>
          <tr><Th>지급액</Th><Th>소득세</Th><Th>지방소득세</Th><Th>실지급액</Th></tr>
          <tr><Td r>{c.calc(won(t.amount), ['hours', 'rate'])}</Td><Td r>{c.calc(won(t.income), D)}</Td><Td r>{c.calc(won(t.local), D)}</Td><Td r>{c.calc(won(t.pay), D)}</Td></tr>
        </tbody></table>
        <P>소요 예산: {feeText(c)}</P>
      </>
    } },
    report(c => c.f('name', '연수 이름'), c => [<>일시: {c.pick('when')}</>, <>장소: {c.f('place')}</>, <>대상: {c.f('target')} {c.f('count')}명</>, <>강사: {c.f('lecturer')}</>, <>집행액: {feeText(c)}</>], '마치고 쓰는 칸'),
  ],
}

const buyName: Name = c => c.f('name', '쓸 곳')
const purchase: Kind = {
  id: 'purchase', name: '물품 구입', color: '#ffe927', ink: '#000000',
  head: get => get('name') || '물품 구입',
  fresh: () => ({ v: {}, items: [{ ...BLANK }] }),
  docs: [
    { id: 'buy', name: '품의서', body: c => <>
      <Title>{buyName(c)} 물품 구입 품의</Title>
      <P>1. {buyName(c)}에 필요한 물품을 다음과 같이 구입하고자 합니다.</P>
      <P i={1}>가. 쓰는 까닭: {c.f('reason')}</P>
      <P i={1}>나. 소요 예산: {money(c)}</P>
      {c.table()}
      <P>붙임&nbsp; 견적서 1부.&nbsp; 끝.</P>
    </> },
    inspect(buyName),
  ],
}

const event: Kind = {
  id: 'event', name: '학교 행사', color: '#0c7866', ink: '#ffffff',
  head: get => get('name') || '학교 행사',
  fresh: () => ({ v: { target: '전교생 및 학부모' }, items: [{ ...BLANK }] }),
  docs: [
    { id: 'plan', name: '운영 계획', body: c => <>
      <P>수신&nbsp; 내부결재</P>
      <P b>제목&nbsp; {year(c)}학년도 {c.f('name')} 운영 계획</P>
      <Gap />
      <P>1. {c.f('name')}{c.j('name', '을', '를')} 다음과 같이 운영하고자 합니다.</P>
      <P i={1}>가. 일시: {c.pick('when')}</P>
      <P i={1}>나. 장소: {c.f('place')}</P>
      <P i={1}>다. 대상: {c.f('target')}</P>
      <P i={1}>라. 소요 예산: {money(c)}</P>
      <Gap />
      <P>붙임&nbsp; 1. 소요 예산 내역 1부.</P>
      <P i={2}>2. 가정통신문 1부.&nbsp; 끝.</P>
    </> },
    { id: 'letter', name: '가정통신문', body: c => <>
      <P>{c.f('school')} 가정통신문</P>
      <Title>{c.f('name')} 안내</Title>
      <P>학부모님, 안녕하십니까? 우리 학교에서 {c.f('name')}{c.j('name', '을', '를')} 아래와 같이 엽니다. 아이들이 준비한 자리에 함께해 주시기 바랍니다.</P>
      <P a="center">- 아 래 -</P>
      <Rows rows={[['일시', c.pick('when')], ['장소', c.f('place')], ['대상', c.f('target')]]} />
      <P a="center" b>{c.f('principal')}</P>
    </> },
    buy(plainName), inspect(plainName),
    report(plainName, c => [<>일시: {c.pick('when')}</>, <>장소: {c.f('place')}</>, <>대상: {c.f('target')}</>, <>집행액: {money(c)}</>], '마치고 쓰는 칸'),
  ],
}

export const KINDS: Record<KindId, Kind> = { trip, training, purchase, event }
export const taxName = (t: string) => TAX_NAME[(t || 'other') as Tax]

export const newId = () => Math.random().toString(36).slice(2, 10)
export const newJob = (kind: KindId): Job => ({ id: newId(), kind, at: Date.now(), own: {}, names: [], skip: [], sign: null, signs: [], ...KINDS[kind].fresh() })
export const exampleJob = (): Job => ({
  ...newJob('trip'),
  v: { name: '현장체험학습', grade: '4', date: '2027-04-23', from: '09:00', to: '15:00', place: '국립중앙과학관(대전)', students: '112', teachers: '6', due: '2027-04-09', ride: '전세버스 3대' },
  items: [
    { name: '전세버스 임차', spec: '45인승', unit: '대', qty: '3', price: '450000', check: false },
    { name: '구급약품', spec: '휴대용', unit: '세트', qty: '2', price: '35000', check: true },
    { name: '이름표 목걸이', spec: '방수', unit: '개', qty: '112', price: '1500', check: true },
  ],
})

export const docsOf = (job: Job) => KINDS[job.kind].docs.filter(d => !job.skip.includes(d.id))
export const getter = (job: Job, docId: string, school: Record<string, string>) => (k: string) => job.own[docId]?.[k] ?? school[k] ?? job.v[k] ?? ''

// 서류를 한 번 그려 보며 어떤 값을 쓰는지 적는다
export function usedKeys(job: Job, doc: Doc): Set<string> {
  const used = new Set<string>()
  const add = (...k: string[]) => { k.forEach(x => used.add(x)); return null }
  doc.body({
    get: getter(job, doc.id, {}), items: job.items, j: () => '',
    f: k => add(k), long: k => add(k), pick: s => add(...SLIPS[s]), calc: (_, deps) => add(...deps), table: () => add('items'), people: () => add('names'),
  })
  return used
}
// 아직 안 채운 칸 수. 품목은 덜 쓴 줄이 있으면 한 칸으로 센다
export function missing(job: Job, doc: Doc): number {
  const get = getter(job, doc.id, { school: '-', principal: '-' })
  return [...usedKeys(job, doc)].filter(k =>
    k === 'items' ? !job.items.length || job.items.some(i => !itemDone(i)) : k === 'names' ? false : !FIELDS[k].free && !get(k).trim()).length
}
export const jobWhen = (job: Job) => whenText(job.v.date ?? '', job.v.from ?? '', job.v.to ?? '')
