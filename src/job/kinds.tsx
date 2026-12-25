// 업무 종류와 그 업무에 필요한 서류. 서류 글은 여기서 고친다.
// 서류는 c(칸 만드는 도구)를 받아 그리는 함수라서, 어떤 값이 어느 서류에 들어가는지도 이 함수에서 알아낸다.
import type { ReactNode } from 'react'
import { Cols, Cover, Cut, G } from '../components/official'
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
  table: (part?: 'check' | 'plan') => ReactNode      // 품목 표 (check: 검수할 것만, plan: 품목 단추 없이)
  course: (lead: ReactNode) => ReactNode             // 일정표. 없으면 앞 글(lead)도 그리지 않는다
  people: () => ReactNode                            // 명단·서명 표
}
export type SlipId = 'when' | 'due' | 'got' | 'tax'
export const SLIPS: Record<SlipId, string[]> = { when: ['date', 'from', 'to'], due: ['due'], got: ['got'], tax: ['tax'] }

export interface Doc { id: string; name: string; sign?: boolean; body: (c: C) => ReactNode }
export interface Kind {
  id: KindId; name: string; color: string; ink: string
  head: (get: (k: string) => string) => string
  fresh: () => Pick<Job, 'v' | 'items'>
  base: Record<string, string>                       // 손대기 전의 기본 글
  docs: Doc[]
}

const LEVEL = [{ margin: 0 }, G.a, G.b]
const P = ({ i = 0, a, b, top, children }: { i?: number; a?: 'right' | 'center'; b?: boolean; top?: number; children: ReactNode }) =>
  <p data-i={i} style={{ ...LEVEL[i], ...(top && { marginTop: `${top}px` }), ...(a && { textAlign: a }), ...(b && { fontWeight: 700 }) }}>{children}</p>
const H = ({ children }: { children: ReactNode }) => <p style={G.h}>{children}</p>
const Gap = () => <p style={{ margin: 0 }}>&nbsp;</p>
const Th = ({ children }: { children: ReactNode }) => <th style={G.head}>{children}</th>
const Td = ({ children, r }: { children: ReactNode; r?: boolean }) => <td style={r ? G.right : G.mid}>{children}</td>
const Title = ({ children }: { children: ReactNode }) => <p style={{ ...G.title, margin: '0 0 14px' }}>{children}</p>
const Rows = ({ rows }: { rows: [string, ReactNode][] }) => <table style={G.table}><Cols w={[120, 0]} /><tbody>{rows.map(([h, v]) => <tr key={h}><th style={{ ...G.head, ...G.roomy, borderStyle: 'solid', borderWidth: '1px' }}>{h}</th><td style={{ ...G.td, ...G.roomy }}>{v}</td></tr>)}</tbody></table>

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
    <P top={14}>붙임&nbsp; 견적서 1부.&nbsp; 끝.</P>
  </>,
})
const inspect = (name: Name): Doc => ({
  id: 'check', name: '검수조서', body: c => <>
    <Title>검 수 조 서</Title>
    <Rows rows={[['건명', <>{name(c)} 물품 구입</>], ['납품 업체', c.f('vendor')], ['검수일', c.pick('got')], ['금액', money(c, true)]]} />
    {c.table('check')}
    <P top={18}>위 물품을 검수한 결과 규격·수량·품질에 이상이 없음을 확인합니다.</P>
    <Gap />
    <P a="right">검수자: ______________ (인)</P>
    <P a="right">입회자: ______________ (인)</P>
    <p style={G.school}>{c.f('school')}장 귀하</p>
  </>,
})
const report = (name: Name, facts: (c: C) => ReactNode[], ask: string): Doc => ({
  id: 'report', name: '결과보고서', body: c => <>
    <Cover title={<>{year(c)}학년도 {name(c)} 결과 보고</>} by={c.f('school')} />
    <H>1. 운영 개요</H>
    {facts(c).map((x, i) => <P key={i} i={1}>{'가나다라마바'[i]}. {x}</P>)}
    <H>2. 운영 내용</H>{c.long('did', ask)}
    <H>3. 성과</H>{c.long('good', ask)}
    <H>4. 개선할 점</H>{c.long('next', ask)}
  </>,
})

const trip: Kind = {
  id: 'trip', name: '현장체험학습', color: '#1e4bd7', ink: '#ffffff',
  head: get => `${get('grade') ? `${get('grade')}학년 ` : ''}${get('name') || '현장체험학습'}`,
  fresh: () => ({
    v: { name: '현장체험학습' },
    items: [{ ...BLANK, name: '전세버스 임차', spec: '45인승', unit: '대', check: false }, { ...BLANK, name: '구급약품', spec: '휴대용', unit: '세트' }],
  }),
  base: {
    aim: '교과서에서 배운 내용을 직접 보고 체험하며 이해의 폭을 넓힌다.\n모둠 활동을 통해 질서와 배려의 태도를 기른다.',
    rule: '교육과정과 연계하여 운영하며, 학생의 안전을 최우선으로 한다.\n보호자의 참가 동의를 받은 학생을 대상으로 실시한다.',
    safe: '학생과 인솔 교사를 대상으로 출발 전에 안전교육을 실시한다.\n학생의 건강 상태와 비상 연락처를 미리 확인한다.\n버스에 타고 내릴 때와 장소를 옮길 때마다 인원을 확인한다.',
    effect: '교과 학습과 체험을 연결하여 배움에 대한 흥미와 탐구력이 높아진다.\n함께 움직이고 돕는 경험을 통해 공동체 의식이 자란다.',
  },
  docs: [
    { id: 'plan', name: '운영 계획', body: c => <>
      <Cover title={<>{tripName(c)} 운영 계획</>} by={c.f('school')} />
      <H>1. 목적</H>{c.long('aim', '목적')}
      <H>2. 방침</H>{c.long('rule', '방침')}
      <H>3. 세부 추진 계획</H>
      <P i={1}>가. 일시: {c.pick('when')}</P>
      <P i={1}>나. 장소: {c.f('place')}</P>
      <P i={1}>다. 대상: {c.f('grade')}학년 학생 {c.f('students')}명, 인솔 교사 {c.f('teachers')}명</P>
      <P i={1}>라. 교통편: {c.f('ride')}</P>
      <P i={1}>마. 참가 동의서 회신 기한: {c.pick('due')}</P>
      {c.course('바. 일정')}
      <H>4. 안전 관리 계획</H>{c.long('safe', '안전 관리')}
      <H>5. 소요 예산</H>{c.table('plan')}
      <H>6. 기대 효과</H>{c.long('effect', '기대 효과')}
    </> },
    { id: 'draft', name: '기안문', body: c => <>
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
      <P>붙임&nbsp; 1. 운영 계획 1부.</P>
      <P i={2}>2. 가정통신문 1부.&nbsp; 끝.</P>
    </> },
    { id: 'letter', name: '가정통신문', body: c => <>
      <P>{c.f('school')} 가정통신문</P>
      <Title>{tripName(c)} 안내</Title>
      <P>학부모님, 안녕하십니까? 교실에서 배운 내용을 직접 보고 체험하는 {c.f('name')}{c.j('name', '을', '를')} 아래와 같이 실시합니다. 안내를 읽고 참가 동의서를 보내 주시기 바랍니다.</P>
      <P a="center">- 아 래 -</P>
      <Rows rows={[['일시', c.pick('when')], ['장소', c.f('place')], ['대상', <>{c.f('grade')}학년 학생 {c.f('students')}명</>], ['교통편', c.f('ride')]]} />
      <p style={G.school}>{c.f('principal')}</p>
      <Cut />
      <p style={{ ...G.title, margin: '0 0 8px', fontSize: '21px' }}>{c.f('name')} 참가 동의서</p>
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
  base: {
    aim: '교직원의 전문성을 높이고 학교 현장에 필요한 역량을 기른다.\n연수 내용을 함께 나누어 교육 활동에 활용한다.',
    rule: '수업과 업무에 바로 쓸 수 있는 내용으로 운영한다.\n연수에 참석한 교직원은 출석부에 서명한다.',
    effect: '연수에서 익힌 내용을 수업과 업무에 적용하여 교육의 질이 높아진다.',
  },
  docs: [
    { id: 'plan', name: '운영 계획', body: c => <>
      <Cover title={<>{c.f('name', '연수 이름')} 운영 계획</>} by={c.f('school')} />
      <H>1. 목적</H>{c.long('aim', '목적')}
      <H>2. 방침</H>{c.long('rule', '방침')}
      <H>3. 세부 추진 계획</H>
      <P i={1}>가. 일시: {c.pick('when')}</P>
      <P i={1}>나. 장소: {c.f('place')}</P>
      <P i={1}>다. 대상: {c.f('target')} {c.f('count')}명</P>
      <P i={1}>라. 강사: {c.f('lecturer')}</P>
      {c.course('마. 일정')}
      <H>4. 소요 예산</H>
      <P i={1}>가. 강사 수당: {c.f('rate')}원 × {c.f('hours')}시간 = {feeText(c)}</P>
      <H>5. 기대 효과</H>{c.long('effect', '기대 효과')}
    </> },
    { id: 'draft', name: '기안문', body: c => <>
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
        <table style={{ ...G.table, margin: '14px 0 0' }}><Cols w={[0, 0]} /><tbody>
          <tr><Th>산출 내역</Th><Th>세금 구분</Th></tr>
          <tr><Td>{c.f('rate')}원 × {c.f('hours')}시간</Td><Td>{c.pick('tax')}</Td></tr>
        </tbody></table>
        <table style={{ ...G.table, margin: '14px 0 0' }}><Cols w={[0, 0, 0, 0]} /><tbody>
          <tr><Th>지급액</Th><Th>소득세</Th><Th>지방소득세</Th><Th>실지급액</Th></tr>
          <tr><Td r>{c.calc(won(t.amount), ['hours', 'rate'])}</Td><Td r>{c.calc(won(t.income), D)}</Td><Td r>{c.calc(won(t.local), D)}</Td><Td r>{c.calc(won(t.pay), D)}</Td></tr>
        </tbody></table>
        <P top={14}>소요 예산: {feeText(c)}</P>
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
  base: {},
  docs: [
    { id: 'buy', name: '품의서', body: c => <>
      <Title>{buyName(c)} 물품 구입 품의</Title>
      <P>1. {buyName(c)}에 필요한 물품을 다음과 같이 구입하고자 합니다.</P>
      <P i={1}>가. 쓰는 까닭: {c.f('reason')}</P>
      <P i={1}>나. 소요 예산: {money(c)}</P>
      {c.table()}
      <P top={14}>붙임&nbsp; 견적서 1부.&nbsp; 끝.</P>
    </> },
    inspect(buyName),
  ],
}

const event: Kind = {
  id: 'event', name: '학교 행사', color: '#0c7866', ink: '#ffffff',
  head: get => get('name') || '학교 행사',
  fresh: () => ({ v: { target: '전교생 및 학부모' }, items: [{ ...BLANK }] }),
  base: {
    aim: '학생이 배우고 익힌 것을 함께 나누는 자리를 마련한다.\n학생, 학부모, 교직원이 함께하는 학교 문화를 만든다.',
    rule: '모든 학생이 참여할 수 있도록 계획하고 운영한다.\n학생의 안전을 최우선으로 한다.',
    safe: '행사 전에 시설과 이동 동선을 점검한다.\n학생을 대상으로 안전교육을 실시한다.',
    effect: '준비하고 발표하는 과정에서 자신감과 협동심이 자란다.',
  },
  docs: [
    { id: 'plan', name: '운영 계획', body: c => <>
      <Cover title={<>{c.f('name')} 운영 계획</>} by={c.f('school')} />
      <H>1. 목적</H>{c.long('aim', '목적')}
      <H>2. 방침</H>{c.long('rule', '방침')}
      <H>3. 세부 추진 계획</H>
      <P i={1}>가. 일시: {c.pick('when')}</P>
      <P i={1}>나. 장소: {c.f('place')}</P>
      <P i={1}>다. 대상: {c.f('target')}</P>
      {c.course('라. 일정')}
      <H>4. 안전 관리 계획</H>{c.long('safe', '안전 관리')}
      <H>5. 소요 예산</H>{c.table('plan')}
      <H>6. 기대 효과</H>{c.long('effect', '기대 효과')}
    </> },
    { id: 'draft', name: '기안문', body: c => <>
      <P>수신&nbsp; 내부결재</P>
      <P b>제목&nbsp; {year(c)}학년도 {c.f('name')} 운영 계획</P>
      <Gap />
      <P>1. {c.f('name')}{c.j('name', '을', '를')} 다음과 같이 운영하고자 합니다.</P>
      <P i={1}>가. 일시: {c.pick('when')}</P>
      <P i={1}>나. 장소: {c.f('place')}</P>
      <P i={1}>다. 대상: {c.f('target')}</P>
      <P i={1}>라. 소요 예산: {money(c)}</P>
      <Gap />
      <P>붙임&nbsp; 1. 운영 계획 1부.</P>
      <P i={2}>2. 가정통신문 1부.&nbsp; 끝.</P>
    </> },
    { id: 'letter', name: '가정통신문', body: c => <>
      <P>{c.f('school')} 가정통신문</P>
      <Title>{c.f('name')} 안내</Title>
      <P>학부모님, 안녕하십니까? 우리 학교에서 {c.f('name')}{c.j('name', '을', '를')} 아래와 같이 엽니다. 아이들이 준비한 자리에 함께해 주시기 바랍니다.</P>
      <P a="center">- 아 래 -</P>
      <Rows rows={[['일시', c.pick('when')], ['장소', c.f('place')], ['대상', c.f('target')]]} />
      <p style={G.school}>{c.f('principal')}</p>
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
  v: { name: '현장체험학습', grade: '4', date: '2027-04-23', from: '09:00', to: '15:00', place: '국립중앙과학관(대전)', students: '112', teachers: '6', due: '2027-04-09', ride: '전세버스 3대', course: '09:00~10:00|과학관으로 이동|전세버스\n10:00~12:00|모둠별 전시 관람, 활동지 해결|상설 전시관\n12:00~13:00|점심 식사|야외 쉼터\n13:00~14:00|천체관 관람|천체관\n14:00~15:00|학교로 이동, 인원 확인 후 귀가|학교 운동장' },
  items: [
    { name: '전세버스 임차', spec: '45인승', unit: '대', qty: '3', price: '450000', check: false },
    { name: '구급약품', spec: '휴대용', unit: '세트', qty: '2', price: '35000', check: true },
    { name: '이름표 목걸이', spec: '방수', unit: '개', qty: '112', price: '1500', check: true },
  ],
})

export const docsOf = (job: Job) => KINDS[job.kind].docs.filter(d => !job.skip.includes(d.id))
export const getter = (job: Job, docId: string, school: Record<string, string>) => (k: string) => job.own[docId]?.[k] ?? school[k] ?? job.v[k] ?? KINDS[job.kind].base[k] ?? ''

// 서류를 한 번 그려 보며 어떤 값을 쓰는지 적는다
export function usedKeys(job: Job, doc: Doc): Set<string> {
  const used = new Set<string>()
  const add = (...k: string[]) => { k.forEach(x => used.add(x)); return null }
  doc.body({
    get: getter(job, doc.id, {}), items: job.items, j: () => '',
    f: k => add(k), long: k => add(k), pick: s => add(...SLIPS[s]), calc: (_, deps) => add(...deps), table: () => add('items'), course: () => add('course'), people: () => add('names'),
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
