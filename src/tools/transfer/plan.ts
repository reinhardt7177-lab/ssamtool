import { fromIso, HOLIDAYS, iso } from '../fieldTrip/days'

// 담임이 챙길 일반적인 순서. [기준일에서 수업일 며칠, 이름, [할 일, 담당]…]. 학교마다 담당이 달라서 화면에서 고친다
export type Kind = 'in' | 'out'
type Leg = [number, string, [string, string][]]
export const LEGS: Record<Kind, Leg[]> = {
  in: [
    [-3, '오기 전', [['전입 서류가 교무실에 접수됐는지 확인', '교무실'], ['우리 반 번호와 자리 정하기', ''], ['책상, 사물함, 신발장 이름표 만들기', '라벨지 메이커']]],
    [0, '오는 날', [['보호자 연락처, 알레르기, 하교 방법 묻기', ''], ['교과서와 학급 안내문 주기', '교과서 담당'], ['반 친구 소개하고 도우미 정하기', '']]],
    [3, '첫 주', [['나이스 전입 처리와 번호 확인', '학적 담당'], ['학급 명단과 모둠 고치기', '회신서 취합'], ['급식, 우유, 방과후 신청 안내', '행정실'], ['학급 소통방에 초대', '']]],
    [10, '2주 뒤', [['이전 학교 생활기록부, 건강기록부 도착 확인', '학적 담당, 보건실'], ['적응 상담하기', '']]],
  ],
  out: [
    [-7, '일주일 전', [['보호자에게 전학 날짜와 새 학교 묻기', ''], ['학적 담당에게 알리기', '학적 담당'], ['급식비, 방과후비 정산 안내', '행정실']]],
    [-1, '전날까지', [['출결 입력 마감', '나이스'], ['평가와 누가 기록 마무리', '나이스'], ['건강기록부 확인', '보건실'], ['교과서, 도서관 책 돌려받기', '도서관']]],
    [0, '떠나는 날', [['사물함과 신발장 비우기', ''], ['작별 인사 나누기', '']]],
    [2, '떠난 뒤', [['학급 명단과 모둠에서 빼기', ''], ['나이스 전출 처리 확인', '학적 담당']]],
  ],
}

export interface Person { id: number; name: string; kind: Kind; date: string; done: Record<string, boolean> }
export interface Book { people: Person[]; who: Record<string, string>; memo: string } // who: 할 일 → 고친 담당

// d에서 수업일로 n일 앞(음수)이나 뒤
export function workday(d: string, n: number): string {
  const x = fromIso(d)
  for (let k = Math.abs(n); k > 0;) { x.setDate(x.getDate() + Math.sign(n)); if (x.getDay() % 6 && !HOLIDAYS[iso(x)]) k-- }
  return iso(x)
}
export const legsOf = (p: Person, who: Book['who']) => LEGS[p.kind].map(([n, label, tasks], i) => ({
  label, date: workday(p.date, n),
  tasks: tasks.map(([text, by], j) => ({ id: `${i}-${j}`, text, by: who[text] ?? by, ok: !!p.done[`${i}-${j}`] })),
}))

// 예전 체크리스트(한 줄 목록 8개)에서 체크한 것을 새 할 일로 옮긴다
const MOVED: Record<Kind, string[][]> = {
  in: [['0-0'], ['2-0'], ['3-0'], ['1-0'], ['1-1', '0-2'], ['2-1'], ['2-2', '2-3'], ['1-2', '3-1']],
  out: [['0-0'], ['0-1'], ['1-0'], ['1-1'], ['1-2'], ['0-2'], ['1-3', '2-0'], ['3-0', '2-1']],
}
export function fromOld(old: { kind?: Kind; name?: string; date?: string; done?: Record<string, boolean>; memo?: string } | null, today: string): Book {
  const blank = (id: number, kind: Kind): Person => ({ id, name: '', kind, date: workday(today, 5), done: {} })
  if (!old) return { people: [blank(1, 'in')], who: {}, memo: '' }
  const people = (['in', 'out'] as Kind[]).flatMap((kind, k) => {
    const done = Object.fromEntries(MOVED[kind].flatMap((ids, i) => (old.done?.[`${kind}${i}`] ? ids.map(x => [x, true]) : [])))
    const mine = kind === (old.kind ?? 'in')
    return Object.keys(done).length || mine ? [{ ...blank(k + 1, kind), name: mine ? old.name ?? '' : '', date: (mine && old.date) || workday(today, 5), done }] : []
  })
  return { people, who: {}, memo: old.memo ?? '' }
}
